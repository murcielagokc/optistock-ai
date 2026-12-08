import os
import json
import time
import datetime
from typing import Dict, Any, List, Optional
import numpy as np
import pandas as pd

try:
    import lightgbm as lgb
    HAS_LGBM = True
except ImportError:
    HAS_LGBM = False

try:
    import joblib
    HAS_JOBLIB = True
except ImportError:
    HAS_JOBLIB = False

from app.db import get_connection, get_all_products, get_all_tenants, serialize_row
from app.ml.features import build_features
from app.core.forecast import set_active_ml_model, get_active_model_info

MODELS_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "models")
os.makedirs(MODELS_DIR, exist_ok=True)

FEATURE_COLS_GLOBAL = [
    "product_id", "day_of_week", "day_of_month", "month", "is_weekend",
    "is_holiday", "is_promotion", "lag_1", "lag_7", "lag_14", "lag_28",
    "rolling_mean_7", "rolling_std_7", "rolling_mean_30", "rolling_std_30"
]

_REGISTRY_INITIALIZED = False


def ensure_registry_table():
    """Crea e inicializa la tabla ml_model_versions en PostgreSQL o SQLite con las versiones base."""
    global _REGISTRY_INITIALIZED
    conn, engine = get_connection()
    cur = conn.cursor()

    if engine == "postgres":
        cur.execute("""
            CREATE TABLE IF NOT EXISTS ml_model_versions (
                id SERIAL PRIMARY KEY,
                version_tag VARCHAR(80) UNIQUE NOT NULL,
                name VARCHAR(200) NOT NULL,
                architecture VARCHAR(80) NOT NULL,
                scope VARCHAR(60) DEFAULT 'ALL',
                artifact_filename VARCHAR(255) NOT NULL,
                wmape DOUBLE PRECISION,
                rmse DOUBLE PRECISION,
                mae DOUBLE PRECISION,
                train_samples INTEGER DEFAULT 0,
                test_samples INTEGER DEFAULT 0,
                params_json TEXT DEFAULT '{}',
                status VARCHAR(30) DEFAULT 'READY',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                deployed_at TIMESTAMP,
                notes TEXT
            );
        """)
    else:
        cur.execute("""
            CREATE TABLE IF NOT EXISTS ml_model_versions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                version_tag TEXT UNIQUE NOT NULL,
                name TEXT NOT NULL,
                architecture TEXT NOT NULL,
                scope TEXT DEFAULT 'ALL',
                artifact_filename TEXT NOT NULL,
                wmape REAL,
                rmse REAL,
                mae REAL,
                train_samples INTEGER DEFAULT 0,
                test_samples INTEGER DEFAULT 0,
                params_json TEXT DEFAULT '{}',
                status TEXT DEFAULT 'READY',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                deployed_at TIMESTAMP,
                notes TEXT
            );
        """)
    conn.commit()

    # Sembrar versiones oficiales si la tabla está vacía
    cur.execute("SELECT COUNT(*) as cnt FROM ml_model_versions")
    row = cur.fetchone()
    cnt = row["cnt"] if isinstance(row, dict) else row[0]

    if cnt == 0:
        ph = "%s" if engine == "postgres" else "?"
        now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
        seeds = [
            (
                "v1.0-global",
                "LightGBM Global Baseline (EXP-01 / EXP-02)",
                "GLOBAL_LGBM",
                "ALL",
                "lgbm_demand_model.joblib",
                11.43,
                7.55,
                5.38,
                54750,
                18250,
                json.dumps({"n_estimators": 300, "learning_rate": 0.05, "num_leaves": 31, "max_depth": 6}),
                "READY",
                None,
                "Modelo global entrenado con 3 años históricos (2013-2015) y test ciego 2016."
            ),
            (
                "v2.0-hierarchical",
                "LightGBM Jerárquico Multinivel (57 Modelos)",
                "HIERARCHICAL_MULTI_LEVEL",
                "ALL",
                "lgbm_hierarchical_bundle.joblib",
                11.73,
                7.80,
                5.72,
                54750,
                18250,
                json.dumps({"levels": "50 Unitarios + 6 Bloques + 1 Global", "n_estimators": 250, "learning_rate": 0.05, "num_leaves": 28}),
                "DEPLOYED",
                now_iso,
                "Versión jerárquica desplegada en producción con cascada Unitario -> Bloque -> Global."
            ),
        ]
        for s in seeds:
            cur.execute(f"""
                INSERT INTO ml_model_versions (
                    version_tag, name, architecture, scope, artifact_filename,
                    wmape, rmse, mae, train_samples, test_samples,
                    params_json, status, deployed_at, notes
                ) VALUES ({ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph})
            """, s)
        conn.commit()

    conn.close()
    _REGISTRY_INITIALIZED = True


def list_model_versions() -> List[Dict[str, Any]]:
    ensure_registry_table()
    conn, engine = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM ml_model_versions ORDER BY id DESC")
    rows = cur.fetchall()
    conn.close()

    versions = []
    for r in rows:
        item = serialize_row(dict(r))
        try:
            item["params"] = json.loads(item.get("params_json") or "{}")
        except Exception:
            item["params"] = {}
        artifact_path = os.path.join(MODELS_DIR, item["artifact_filename"])
        item["artifact_exists"] = os.path.exists(artifact_path)
        item["artifact_size_mb"] = round(os.path.getsize(artifact_path) / (1024 * 1024), 2) if item["artifact_exists"] else 0.0
        versions.append(item)
    return versions


def get_deployed_version() -> Optional[Dict[str, Any]]:
    versions = list_model_versions()
    for v in versions:
        if v.get("status") == "DEPLOYED":
            return v
    return versions[0] if versions else None


def sync_active_model_from_registry():
    """Sincroniza en RAM el modelo marcado como DEPLOYED en la BD al arrancar el backend."""
    try:
        dep = get_deployed_version()
        if dep and dep.get("artifact_exists"):
            artifact_path = os.path.join(MODELS_DIR, dep["artifact_filename"])
            set_active_ml_model(artifact_path, dep["version_tag"])
    except Exception as exc:
        print(f"⚠️ No se pudo sincronizar modelo desde registry: {exc}")


def train_new_model_version(
    name: Optional[str] = None,
    scope: str = "ALL",
    architecture: str = "HIERARCHICAL_MULTI_LEVEL",
    n_estimators: int = 160,
    learning_rate: float = 0.05,
    num_leaves: int = 24,
    max_depth: int = 6,
    notes: Optional[str] = None,
    auto_deploy: bool = False,
) -> Dict[str, Any]:
    """
    Entrena una nueva versión real de LightGBM sobre los datos históricos (global o de un rubro específico),
    evalúa con división temporal 80/20 (walk-forward), serializa el artefacto .joblib y lo registra en BD.
    """
    if not HAS_LGBM or not HAS_JOBLIB:
        raise RuntimeError("lightgbm y joblib son necesarios para entrenar modelos.")

    ensure_registry_table()
    t0 = time.time()

    tenant_filter: Optional[int] = None
    if scope.startswith("TENANT_"):
        try:
            tenant_filter = int(scope.replace("TENANT_", ""))
        except ValueError:
            tenant_filter = None

    conn, engine = get_connection()
    ph = "%s" if engine == "postgres" else "?"

    if tenant_filter:
        query = f"""
            SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
            FROM sales_history
            WHERE tenant_id = {ph}
            ORDER BY product_id, sale_date ASC
        """
        df_sales = pd.read_sql_query(query, conn, params=(tenant_filter,))
    else:
        query = """
            SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
            FROM sales_history
            ORDER BY product_id, sale_date ASC
        """
        df_sales = pd.read_sql_query(query, conn)
    conn.close()

    if df_sales.empty or len(df_sales) < 100:
        raise ValueError("Datos históricos insuficientes para ejecutar el entrenamiento.")

    products = get_all_products(tenant_id=tenant_filter)
    df_products = pd.DataFrame(products) if products else None

    df_feat = build_features(df_sales, df_products)
    df_feat = df_feat.sort_values("sale_date").reset_index(drop=True)

    # División temporal estricta Out-of-Time (80% train / 20% test ciego)
    unique_dates = sorted(df_feat["sale_date"].unique())
    split_idx = max(1, int(len(unique_dates) * 0.80))
    cutoff_date = unique_dates[split_idx]

    df_train = df_feat[df_feat["sale_date"] < cutoff_date]
    df_test = df_feat[df_feat["sale_date"] >= cutoff_date]

    if len(df_train) < 50 or len(df_test) < 20:
        raise ValueError("No hay suficientes fechas para división temporal 80/20.")

    X_tr = df_train[FEATURE_COLS_GLOBAL]
    y_tr = df_train["quantity_sold"]
    X_te = df_test[FEATURE_COLS_GLOBAL]
    y_te = df_test["quantity_sold"]

    # Modelo Global (base o fallback)
    model_global = lgb.LGBMRegressor(
        objective="regression",
        n_estimators=int(n_estimators),
        learning_rate=float(learning_rate),
        num_leaves=int(num_leaves),
        max_depth=int(max_depth),
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        n_jobs=1,
        verbose=-1,
    )
    model_global.fit(X_tr, y_tr)
    preds_global = np.clip(model_global.predict(X_te), 0, None)

    category_models = {}
    if architecture == "HIERARCHICAL_MULTI_LEVEL" and "category" in df_feat.columns:
        cat_y_all = []
        cat_p_all = []
        for cat in df_feat["category"].dropna().unique():
            c_tr = df_train[df_train["category"] == cat]
            c_te = df_test[df_test["category"] == cat]
            if len(c_tr) < 40 or len(c_te) < 10:
                continue
            m_cat = lgb.LGBMRegressor(
                objective="regression",
                n_estimators=max(80, int(n_estimators * 0.8)),
                learning_rate=float(learning_rate),
                num_leaves=max(12, int(num_leaves * 0.85)),
                max_depth=int(max_depth),
                subsample=0.85,
                colsample_bytree=0.85,
                random_state=42,
                n_jobs=1,
                verbose=-1,
            )
            m_cat.fit(c_tr[FEATURE_COLS_GLOBAL], c_tr["quantity_sold"])
            p_c = np.clip(m_cat.predict(c_te[FEATURE_COLS_GLOBAL]), 0, None)
            category_models[str(cat)] = m_cat
            cat_y_all.append(c_te["quantity_sold"].values)
            cat_p_all.append(p_c)

        if cat_y_all:
            y_eval = np.concatenate(cat_y_all)
            p_eval = np.concatenate(cat_p_all)
        else:
            y_eval = y_te.values
            p_eval = preds_global
    else:
        y_eval = y_te.values
        p_eval = preds_global

    wmape = float(np.sum(np.abs(y_eval - p_eval)) / max(1.0, float(np.sum(y_eval)))) * 100.0
    rmse = float(np.sqrt(np.mean((y_eval - p_eval) ** 2)))
    mae = float(np.mean(np.abs(y_eval - p_eval)))

    # Crear tag de versión único
    existing = list_model_versions()
    next_minor = len(existing) + 1
    ts_short = datetime.datetime.now().strftime("%m%d%H%M")
    version_tag = f"v2.{next_minor}-{scope.lower()}-{ts_short}"
    artifact_filename = f"lgbm_{version_tag}.joblib"
    artifact_path = os.path.join(MODELS_DIR, artifact_filename)

    bundle_data = {
        "global_model": model_global,
        "model": model_global,
        "category_models": category_models,
        "sku_models": {},
        "feature_cols_global": FEATURE_COLS_GLOBAL,
        "feature_cols_sku": [c for c in FEATURE_COLS_GLOBAL if c != "product_id"],
        "feature_cols": FEATURE_COLS_GLOBAL,
        "is_hierarchical": len(category_models) > 0,
        "version_tag": version_tag,
        "metrics": {
            "wmape_global": wmape / 100.0,
            "wmape_category": wmape / 100.0,
            "rmse_global": rmse,
            "rmse_category": rmse,
            "mae": mae,
        },
    }
    joblib.dump(bundle_data, artifact_path)

    elapsed_sec = round(time.time() - t0, 2)
    model_name = name or f"LightGBM {architecture.replace('_', ' ').title()} ({scope})"
    params_obj = {
        "n_estimators": n_estimators,
        "learning_rate": learning_rate,
        "num_leaves": num_leaves,
        "max_depth": max_depth,
        "category_models_count": len(category_models),
        "training_seconds": elapsed_sec,
    }
    final_notes = notes or f"Entrenamiento Out-of-Time (80/20) completado en {elapsed_sec}s sobre {len(df_train):,} muestras."

    conn, engine = get_connection()
    cur = conn.cursor()
    ph = "%s" if engine == "postgres" else "?"
    status_init = "READY"
    if engine == "postgres":
        cur.execute(f"""
            INSERT INTO ml_model_versions (
                version_tag, name, architecture, scope, artifact_filename,
                wmape, rmse, mae, train_samples, test_samples,
                params_json, status, notes
            ) VALUES ({ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph})
            RETURNING id
        """, (
            version_tag, model_name, architecture, scope, artifact_filename,
            round(wmape, 2), round(rmse, 2), round(mae, 2), len(df_train), len(df_test),
            json.dumps(params_obj), status_init, final_notes
        ))
        new_id = cur.fetchone()["id"]
    else:
        cur.execute(f"""
            INSERT INTO ml_model_versions (
                version_tag, name, architecture, scope, artifact_filename,
                wmape, rmse, mae, train_samples, test_samples,
                params_json, status, notes
            ) VALUES ({ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph}, {ph})
        """, (
            version_tag, model_name, architecture, scope, artifact_filename,
            round(wmape, 2), round(rmse, 2), round(mae, 2), len(df_train), len(df_test),
            json.dumps(params_obj), status_init, final_notes
        ))
        new_id = cur.lastrowid
    conn.commit()
    conn.close()

    deployed_info = None
    if auto_deploy:
        deployed_info = deploy_model_version(new_id)

    return {
        "id": new_id,
        "version_tag": version_tag,
        "name": model_name,
        "architecture": architecture,
        "scope": scope,
        "wmape": round(wmape, 2),
        "rmse": round(rmse, 2),
        "mae": round(mae, 2),
        "train_samples": len(df_train),
        "test_samples": len(df_test),
        "training_seconds": elapsed_sec,
        "status": "DEPLOYED" if auto_deploy else "READY",
        "deployed_info": deployed_info,
    }


def deploy_model_version(version_id: int) -> Dict[str, Any]:
    """Marca una versión del algoritmo como DEPLOYED y realiza el hot-swap inmediato en RAM."""
    ensure_registry_table()
    conn, engine = get_connection()
    cur = conn.cursor()
    ph = "%s" if engine == "postgres" else "?"

    cur.execute(f"SELECT * FROM ml_model_versions WHERE id = {ph}", (version_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Versión de modelo #{version_id} no encontrada.")

    ver = serialize_row(dict(row))
    artifact_path = os.path.join(MODELS_DIR, ver["artifact_filename"])
    if not os.path.exists(artifact_path):
        conn.close()
        raise FileNotFoundError(f"El archivo del modelo ({ver['artifact_filename']}) no existe en el servidor.")

    # Hot-swap en RAM
    ram_info = set_active_ml_model(artifact_path, ver["version_tag"])

    # Actualizar estado en BD
    now_iso = datetime.datetime.now(datetime.timezone.utc).isoformat()
    cur.execute("UPDATE ml_model_versions SET status = 'READY' WHERE status = 'DEPLOYED'")
    cur.execute(
        f"UPDATE ml_model_versions SET status = 'DEPLOYED', deployed_at = {ph} WHERE id = {ph}",
        (now_iso, version_id)
    )
    conn.commit()
    conn.close()

    return {
        "deployed_version_id": version_id,
        "version_tag": ver["version_tag"],
        "name": ver["name"],
        "deployed_at": now_iso,
        "ram_status": ram_info,
    }


def evaluate_model_version(version_id: int, tenant_id: int = 1, eval_days: int = 60) -> Dict[str, Any]:
    """Ejecuta una prueba rápida (backtest) de una versión específica del modelo sobre un negocio/rubro."""
    ensure_registry_table()
    t0 = time.time()

    conn, engine = get_connection()
    cur = conn.cursor()
    ph = "%s" if engine == "postgres" else "?"
    cur.execute(f"SELECT * FROM ml_model_versions WHERE id = {ph}", (version_id,))
    row = cur.fetchone()
    if not row:
        conn.close()
        raise ValueError(f"Versión #{version_id} no encontrada.")

    ver = serialize_row(dict(row))
    artifact_path = os.path.join(MODELS_DIR, ver["artifact_filename"])
    if not os.path.exists(artifact_path):
        conn.close()
        raise FileNotFoundError(f"Artefacto {ver['artifact_filename']} no encontrado.")

    query = f"""
        SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
        FROM sales_history
        WHERE tenant_id = {ph}
        ORDER BY product_id, sale_date ASC
    """
    df_sales = pd.read_sql_query(query, conn, params=(tenant_id,))
    conn.close()

    if df_sales.empty:
        raise ValueError(f"No hay historial de ventas para tenant_id={tenant_id}.")

    products = get_all_products(tenant_id=tenant_id)
    df_products = pd.DataFrame(products) if products else None
    df_feat = build_features(df_sales, df_products)

    unique_dates = sorted(df_feat["sale_date"].unique())
    eval_dates = set(unique_dates[-min(eval_days, len(unique_dates)):])
    df_eval = df_feat[df_feat["sale_date"].isin(eval_dates)].copy()

    bundle = joblib.load(artifact_path)
    global_model = bundle.get("global_model", bundle.get("model"))
    feat_cols = bundle.get("feature_cols_global", bundle.get("feature_cols", FEATURE_COLS_GLOBAL))

    X_np = df_eval[feat_cols].to_numpy(dtype=np.float64)
    booster = global_model.booster_ if hasattr(global_model, "booster_") else global_model
    t_inf = time.time()
    preds = booster.predict(X_np, num_threads=1) if hasattr(global_model, "booster_") else global_model.predict(X_np)
    inf_ms = round((time.time() - t_inf) * 1000, 1)

    preds = np.clip(preds, 0, None)
    y_true = df_eval["quantity_sold"].to_numpy(dtype=np.float64)

    wmape = float(np.sum(np.abs(y_true - preds)) / max(1.0, float(np.sum(y_true)))) * 100.0
    rmse = float(np.sqrt(np.mean((y_true - preds) ** 2)))
    mae = float(np.mean(np.abs(y_true - preds)))

    # Comparar contra ROP estático (promedio histórico de cada producto)
    rop_preds = df_eval["rolling_mean_30"].to_numpy(dtype=np.float64)
    rop_wmape = float(np.sum(np.abs(y_true - rop_preds)) / max(1.0, float(np.sum(y_true)))) * 100.0

    return {
        "version_id": version_id,
        "version_tag": ver["version_tag"],
        "tenant_id": tenant_id,
        "eval_days": len(eval_dates),
        "samples_evaluated": len(df_eval),
        "wmape": round(wmape, 2),
        "rmse": round(rmse, 2),
        "mae": round(mae, 2),
        "baseline_rop_wmape": round(rop_wmape, 2),
        "improvement_vs_rop_pct": round(max(0.0, ((rop_wmape - wmape) / max(0.01, rop_wmape)) * 100.0), 1),
        "inference_ms": inf_ms,
        "total_eval_ms": round((time.time() - t0) * 1000, 1),
    }


def get_admin_overview() -> Dict[str, Any]:
    """Resumen multi-negocio para el Panel de Administrador + estado del modelo activo."""
    ensure_registry_table()
    tenants = get_all_tenants()
    conn, engine = get_connection()
    cur = conn.cursor()
    ph = "%s" if engine == "postgres" else "?"

    businesses = []
    for t in tenants:
        tid = t["id"]
        cur.execute(f"SELECT COUNT(*) as c FROM products WHERE tenant_id = {ph}", (tid,))
        r_p = cur.fetchone()
        prod_count = r_p["c"] if isinstance(r_p, dict) else r_p[0]

        cur.execute(f"SELECT COUNT(*) as c FROM products WHERE tenant_id = {ph} AND current_stock < 15", (tid,))
        r_crit = cur.fetchone()
        crit_count = r_crit["c"] if isinstance(r_crit, dict) else r_crit[0]

        cur.execute(f"SELECT COUNT(*) as c FROM suppliers WHERE tenant_id = {ph}", (tid,))
        r_s = cur.fetchone()
        sup_count = r_s["c"] if isinstance(r_s, dict) else r_s[0]

        cur.execute(f"SELECT COUNT(*) as c FROM sales_history WHERE tenant_id = {ph}", (tid,))
        r_sh = cur.fetchone()
        sales_count = r_sh["c"] if isinstance(r_sh, dict) else r_sh[0]

        cur.execute(f"SELECT COUNT(*) as c, COALESCE(SUM(total_amount), 0) as total FROM purchase_orders WHERE tenant_id = {ph}", (tid,))
        r_o = cur.fetchone()
        orders_count = r_o["c"] if isinstance(r_o, dict) else r_o[0]
        orders_total = float(r_o["total"] if isinstance(r_o, dict) else r_o[1])

        businesses.append({
            **t,
            "products_count": prod_count,
            "critical_stock_count": crit_count,
            "suppliers_count": sup_count,
            "sales_records_count": sales_count,
            "orders_count": orders_count,
            "orders_total_amount": round(orders_total, 2),
        })

    conn.close()
    versions = list_model_versions()
    active_info = get_active_model_info()
    deployed = next((v for v in versions if v["status"] == "DEPLOYED"), None)

    return {
        "businesses": businesses,
        "total_businesses": len(businesses),
        "total_skus": sum(b["products_count"] for b in businesses),
        "total_sales_records": sum(b["sales_records_count"] for b in businesses),
        "active_model": deployed or active_info,
        "ram_info": active_info,
        "total_model_versions": len(versions),
    }
