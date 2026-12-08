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
FEATURE_COLS_SKU = [c for c in FEATURE_COLS_GLOBAL if c != "product_id"]


def predict_hierarchical_df(df_eval: pd.DataFrame, bundle: Dict[str, Any]) -> np.ndarray:
    """
    Ejecuta inferencia vectorizada (num_threads=1) respetando la cascada jerárquica real:
    1) Modelo Unitario por SKU -> 2) Modelo por Grupo/Categoría -> 3) Modelo Global.
    """
    if df_eval.empty:
        return np.array([], dtype=np.float64)

    n = len(df_eval)
    preds = np.zeros(n, dtype=np.float64)
    assigned = np.zeros(n, dtype=bool)

    sku_models = bundle.get("sku_models") or {}
    category_models = bundle.get("category_models") or {}
    global_model = bundle.get("global_model", bundle.get("model"))
    feat_cols_global = bundle.get("feature_cols_global", bundle.get("feature_cols", FEATURE_COLS_GLOBAL))
    feat_cols_sku = bundle.get("feature_cols_sku", FEATURE_COLS_SKU)

    # Nivel 1: Modelos individuales por SKU
    if sku_models and "product_id" in df_eval.columns:
        pids_arr = df_eval["product_id"].to_numpy()
        for pid in np.unique(pids_arr):
            pid_int = int(pid)
            model = sku_models.get(pid_int) or sku_models.get(str(pid_int))
            if model is None:
                continue
            mask = pids_arr == pid
            X_np = df_eval.loc[mask, feat_cols_sku].to_numpy(dtype=np.float64)
            booster = model.booster_ if hasattr(model, "booster_") else model
            p = booster.predict(X_np, num_threads=1) if hasattr(model, "booster_") else model.predict(X_np)
            preds[mask] = p
            assigned[mask] = True

    # Nivel 2: Modelos por categoría / grupo para filas no cubiertas en Nivel 1
    if category_models and "category" in df_eval.columns and not np.all(assigned):
        cats_series = df_eval["category"].astype(str).to_numpy()
        for cat in np.unique(cats_series[~assigned]):
            model = category_models.get(str(cat))
            if model is None:
                continue
            mask = (~assigned) & (cats_series == cat)
            if not np.any(mask):
                continue
            X_np = df_eval.loc[mask, feat_cols_global].to_numpy(dtype=np.float64)
            booster = model.booster_ if hasattr(model, "booster_") else model
            p = booster.predict(X_np, num_threads=1) if hasattr(model, "booster_") else model.predict(X_np)
            preds[mask] = p
            assigned[mask] = True

    # Nivel 3: Modelo global para cualquier fila restante
    if global_model is not None and not np.all(assigned):
        mask = ~assigned
        X_np = df_eval.loc[mask, feat_cols_global].to_numpy(dtype=np.float64)
        booster = global_model.booster_ if hasattr(global_model, "booster_") else global_model
        p = booster.predict(X_np, num_threads=1) if hasattr(global_model, "booster_") else global_model.predict(X_np)
        preds[mask] = p
        assigned[mask] = True

    return np.clip(preds, 0.0, None)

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
    architecture: str = "BATCH_50_HIERARCHICAL",
    batch_size: int = 50,
    split_mode: str = "PERIOD_DATES",
    train_start: Optional[str] = None,
    train_end: Optional[str] = None,
    test_start: Optional[str] = None,
    test_end: Optional[str] = None,
    train_window_days: Optional[int] = None,
    test_window_days: Optional[int] = None,
    train_ratio: float = 0.80,
    n_estimators: int = 300,
    learning_rate: float = 0.05,
    num_leaves: int = 48,
    max_depth: int = 8,
    min_child_samples: int = 25,
    notes: Optional[str] = None,
    auto_deploy: bool = False,
) -> Dict[str, Any]:
    """
    Entrena una nueva versión real de LightGBM respetando validación Walk-Forward temporal:
      - PERIOD_DATES: entrena con [train_start..train_end] y predice/compara contra el periodo subsiguiente [test_start..test_end].
      - RELATIVE_WINDOW: por cada SKU/negocio toma una ventana de entrenamiento de train_window_days y compara contra los test_window_days subsiguientes.
      - RATIO: partición cronológica porcentual (ej. 80/20) por SKU.
    En modo BATCH_50_HIERARCHICAL agrupa los SKUs del periodo en lotes dinámicos (50 por defecto) entrenando
    modelos individuales por SKU, grupales por categoría y un modelo global consolidado.
    """
    if not HAS_LGBM or not HAS_JOBLIB:
        raise RuntimeError("lightgbm y joblib son necesarios para entrenar modelos.")

    ensure_registry_table()
    t0 = time.time()

    batch_size_clean = max(5, min(500, int(batch_size or 50)))
    train_ratio_clean = max(0.60, min(0.95, float(train_ratio or 0.80)))
    n_est_clean = max(50, min(1000, int(n_estimators or 300)))
    lr_clean = max(0.005, min(0.30, float(learning_rate or 0.05)))
    leaves_clean = max(8, min(128, int(num_leaves or 48)))
    depth_clean = -1 if int(max_depth) <= 0 else max(3, min(16, int(max_depth)))
    min_child_clean = max(5, min(200, int(min_child_samples or 25)))
    mode_clean = (split_mode or "RATIO").strip().upper()

    # En Render Free Tier usar 1 hilo; en local usar hasta 4 núcleos para entrenar rápido
    is_render = bool(os.environ.get("RENDER") or os.environ.get("RENDER_EXTERNAL_URL"))
    train_jobs = 1 if is_render else min(4, max(1, (os.cpu_count() or 2)))

    tenant_filter: Optional[int] = None
    if scope.startswith("TENANT_"):
        try:
            tenant_filter = int(scope.replace("TENANT_", ""))
        except ValueError:
            tenant_filter = None

    # Si PERIOD_DATES trae fechas válidas, restringir la consulta SQL únicamente al rango necesario (+35d previos para lags reales)
    use_period_dates = bool(mode_clean == "PERIOD_DATES" and train_start and train_end and test_start and test_end)
    sql_min_date = None
    sql_max_date = None
    if use_period_dates:
        ts_start = pd.to_datetime(train_start)
        ts_end = pd.to_datetime(train_end)
        te_start = pd.to_datetime(test_start)
        te_end = pd.to_datetime(test_end)
        if ts_start >= ts_end:
            raise ValueError("La fecha de fin de entrenamiento debe ser posterior a la fecha de inicio.")
        if te_start <= ts_end:
            raise ValueError("El periodo subsiguiente de prueba debe comenzar después del fin de entrenamiento (sin fuga temporal).")
        if te_start > te_end:
            raise ValueError("La fecha fin del periodo subsiguiente debe ser mayor o igual a su fecha de inicio.")
        sql_min_date = (ts_start - pd.Timedelta(days=35)).strftime("%Y-%m-%d")
        sql_max_date = te_end.strftime("%Y-%m-%d")

    conn, engine = get_connection()
    ph = "%s" if engine == "postgres" else "?"

    where_clauses = []
    params: List[Any] = []
    if tenant_filter:
        where_clauses.append(f"tenant_id = {ph}")
        params.append(tenant_filter)
    if sql_min_date and sql_max_date:
        where_clauses.append(f"sale_date >= {ph} AND sale_date <= {ph}")
        params.extend([sql_min_date, sql_max_date])

    where_sql = f"WHERE {' AND '.join(where_clauses)}" if where_clauses else ""
    query = f"""
        SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
        FROM sales_history
        {where_sql}
        ORDER BY product_id, sale_date ASC
    """
    df_sales = pd.read_sql_query(query, conn, params=tuple(params) if params else None)
    conn.close()

    if df_sales.empty or len(df_sales) < 60:
        raise ValueError("Datos históricos insuficientes en el rango de fechas seleccionado para entrenar.")

    products = get_all_products(tenant_id=tenant_filter)
    df_products = pd.DataFrame(products) if products else None

    df_feat = build_features(df_sales, df_products)
    df_feat = df_feat.sort_values(["product_id", "sale_date"]).reset_index(drop=True)

    if use_period_dates:
        ts_start = pd.to_datetime(train_start)
        ts_end = pd.to_datetime(train_end)
        te_start = pd.to_datetime(test_start)
        te_end = pd.to_datetime(test_end)
        df_train = df_feat[(df_feat["sale_date"] >= ts_start) & (df_feat["sale_date"] <= ts_end)].reset_index(drop=True)
        df_test = df_feat[(df_feat["sale_date"] >= te_start) & (df_feat["sale_date"] <= te_end)].reset_index(drop=True)
        period_desc = f"{train_start}..{train_end} -> {test_start}..{test_end}"
        split_pct = f"{train_start[:7]}..{train_end[:7]} -> {test_start[:7]}..{test_end[:7]}"
    elif mode_clean == "RELATIVE_WINDOW" and train_window_days and test_window_days:
        tr_win = max(30, int(train_window_days))
        te_win = max(7, int(test_window_days))
        # Por cada SKU, tomar las últimas (tr_win + te_win) fechas disponibles: los últimos te_win días son el periodo subsiguiente de prueba
        max_date_per_sku = df_feat.groupby("product_id")["sale_date"].transform("max")
        test_cutoff = max_date_per_sku - pd.to_timedelta(te_win, unit="D")
        train_floor = test_cutoff - pd.to_timedelta(tr_win, unit="D")
        df_train = df_feat[(df_feat["sale_date"] > train_floor) & (df_feat["sale_date"] <= test_cutoff)].reset_index(drop=True)
        df_test = df_feat[df_feat["sale_date"] > test_cutoff].reset_index(drop=True)
        period_desc = f"Ventana {tr_win}d Train -> {te_win}d Subsiguiente"
        split_pct = f"{tr_win}d -> {te_win}d"
    else:
        sku_ranks = df_feat.groupby("product_id").cumcount()
        sku_counts = df_feat.groupby("product_id")["sale_date"].transform("count")
        is_train_mask = sku_ranks < np.maximum(1, (sku_counts * train_ratio_clean).astype(int))
        df_train = df_feat[is_train_mask].reset_index(drop=True)
        df_test = df_feat[~is_train_mask].reset_index(drop=True)
        split_pct = f"{int(round(train_ratio_clean * 100))}/{int(round((1 - train_ratio_clean) * 100))}"
        period_desc = f"Proporcional {split_pct}"

    total_raw_records = len(df_train) + len(df_test)
    if len(df_train) < 30 or len(df_test) < 10:
        raise ValueError(
            f"Muestras insuficientes en el periodo elegido (train={len(df_train)}, test={len(df_test)}). "
            "Ajusta las fechas dentro del rango histórico real del negocio."
        )

    actual_train_start = str(df_train["sale_date"].min().date())
    actual_train_end = str(df_train["sale_date"].max().date())
    actual_test_start = str(df_test["sale_date"].min().date())
    actual_test_end = str(df_test["sale_date"].max().date())

    X_tr = df_train[FEATURE_COLS_GLOBAL]
    y_tr = df_train["quantity_sold"]
    X_te = df_test[FEATURE_COLS_GLOBAL]
    y_te = df_test["quantity_sold"]

    # Nivel 3: Modelo Global consolidado sobre TODOS los registros
    model_global = lgb.LGBMRegressor(
        objective="regression",
        n_estimators=n_est_clean,
        learning_rate=lr_clean,
        num_leaves=leaves_clean,
        max_depth=depth_clean,
        min_child_samples=min_child_clean,
        subsample=0.85,
        colsample_bytree=0.85,
        random_state=42,
        n_jobs=train_jobs,
        verbose=-1,
    )
    model_global.fit(X_tr, y_tr)
    preds_global = np.clip(model_global.predict(X_te), 0.0, None)
    wmape_global = float(np.sum(np.abs(y_te.values - preds_global)) / max(1.0, float(np.sum(y_te.values)))) * 100.0
    rmse_global = float(np.sqrt(np.mean((y_te.values - preds_global) ** 2)))

    sku_models: Dict[int, Any] = {}
    category_models: Dict[str, Any] = {}
    batches_summary: List[Dict[str, Any]] = []

    if architecture == "BATCH_50_HIERARCHICAL":
        all_pids = sorted(int(pid) for pid in df_feat["product_id"].dropna().unique())
        sku_chunks = [all_pids[i:i + batch_size_clean] for i in range(0, len(all_pids), batch_size_clean)]

        sku_n_est = max(50, min(160, int(n_est_clean * 0.45)))
        sku_leaves = max(8, min(24, int(leaves_clean * 0.50)))
        sku_depth = -1 if depth_clean == -1 else max(3, min(7, depth_clean))

        cat_n_est = max(80, min(400, int(n_est_clean * 0.75)))
        cat_leaves = max(12, min(64, int(leaves_clean * 0.80)))

        # Pre-agrupar índices por product_id para evitar re-filtrados O(N) repetidos en 1M+ filas
        tr_by_pid = {int(pid): grp for pid, grp in df_train.groupby("product_id", sort=False)}
        tr_by_cat = (
            {str(cat): grp for cat, grp in df_train.groupby(df_train["category"].astype(str), sort=False)}
            if "category" in df_train.columns
            else {}
        )

        for batch_idx, chunk_pids in enumerate(sku_chunks, start=1):
            b_tr_frames = [tr_by_pid[p] for p in chunk_pids if p in tr_by_pid]
            b_tr_len = sum(len(fr) for fr in b_tr_frames)
            b_te = df_test[df_test["product_id"].isin(chunk_pids)]

            # 1) Modelos individuales por cada SKU dentro del lote
            batch_sku_trained = 0
            batch_cats_set = set()
            for pid in chunk_pids:
                p_tr = tr_by_pid.get(pid)
                if p_tr is None:
                    continue
                if "category" in p_tr.columns:
                    batch_cats_set.update(str(c) for c in p_tr["category"].dropna().unique())
                if len(p_tr) < 30:
                    continue
                m_sku = lgb.LGBMRegressor(
                    objective="regression",
                    n_estimators=sku_n_est,
                    learning_rate=lr_clean,
                    num_leaves=sku_leaves,
                    max_depth=sku_depth,
                    min_child_samples=max(10, min(30, min_child_clean)),
                    subsample=0.85,
                    colsample_bytree=0.85,
                    random_state=42,
                    n_jobs=1,
                    verbose=-1,
                )
                m_sku.fit(p_tr[FEATURE_COLS_SKU], p_tr["quantity_sold"])
                sku_models[pid] = m_sku
                batch_sku_trained += 1

            # 2) Modelos grupales (por categoría) presentes en este lote
            batch_cats = sorted(batch_cats_set)
            for cat in batch_cats:
                if cat in category_models:
                    continue
                c_tr = tr_by_cat.get(cat)
                if c_tr is None or len(c_tr) < 40:
                    continue
                m_cat = lgb.LGBMRegressor(
                    objective="regression",
                    n_estimators=cat_n_est,
                    learning_rate=lr_clean,
                    num_leaves=cat_leaves,
                    max_depth=depth_clean,
                    min_child_samples=min_child_clean,
                    subsample=0.85,
                    colsample_bytree=0.85,
                    random_state=42,
                    n_jobs=train_jobs,
                    verbose=-1,
                )
                m_cat.fit(c_tr[FEATURE_COLS_GLOBAL], c_tr["quantity_sold"])
                category_models[cat] = m_cat

            # Evaluar este lote con la cascada real (Unitario -> Grupo -> Global)
            temp_bundle = {
                "global_model": model_global,
                "category_models": category_models,
                "sku_models": sku_models,
                "feature_cols_global": FEATURE_COLS_GLOBAL,
                "feature_cols_sku": FEATURE_COLS_SKU,
            }
            if not b_te.empty:
                b_preds = predict_hierarchical_df(b_te, temp_bundle)
                b_true = b_te["quantity_sold"].to_numpy(dtype=np.float64)
                b_wmape = float(np.sum(np.abs(b_true - b_preds)) / max(1.0, float(np.sum(b_true)))) * 100.0
            else:
                b_wmape = wmape_global

            batches_summary.append({
                "batch_number": batch_idx,
                "sku_count": len(chunk_pids),
                "sku_models_trained": batch_sku_trained,
                "categories_count": len(batch_cats),
                "categories": batch_cats,
                "train_samples": int(b_tr_len),
                "test_samples": int(len(b_te)),
                "wmape": round(b_wmape, 2),
            })

        eval_bundle = {
            "global_model": model_global,
            "category_models": category_models,
            "sku_models": sku_models,
            "feature_cols_global": FEATURE_COLS_GLOBAL,
            "feature_cols_sku": FEATURE_COLS_SKU,
        }
        p_eval = predict_hierarchical_df(df_test, eval_bundle)
        y_eval = y_te.to_numpy(dtype=np.float64)

    elif architecture == "HIERARCHICAL_MULTI_LEVEL" and "category" in df_feat.columns:
        for cat, c_tr in df_train.groupby(df_train["category"].astype(str), sort=False):
            if len(c_tr) < 40:
                continue
            m_cat = lgb.LGBMRegressor(
                objective="regression",
                n_estimators=max(80, int(n_est_clean * 0.8)),
                learning_rate=lr_clean,
                num_leaves=max(12, int(leaves_clean * 0.85)),
                max_depth=depth_clean,
                min_child_samples=min_child_clean,
                subsample=0.85,
                colsample_bytree=0.85,
                random_state=42,
                n_jobs=train_jobs,
                verbose=-1,
            )
            m_cat.fit(c_tr[FEATURE_COLS_GLOBAL], c_tr["quantity_sold"])
            category_models[str(cat)] = m_cat

        eval_bundle = {
            "global_model": model_global,
            "category_models": category_models,
            "sku_models": {},
            "feature_cols_global": FEATURE_COLS_GLOBAL,
            "feature_cols_sku": FEATURE_COLS_SKU,
        }
        p_eval = predict_hierarchical_df(df_test, eval_bundle)
        y_eval = y_te.to_numpy(dtype=np.float64)
    else:
        y_eval = y_te.to_numpy(dtype=np.float64)
        p_eval = preds_global

    wmape = float(np.sum(np.abs(y_eval - p_eval)) / max(1.0, float(np.sum(y_eval)))) * 100.0
    rmse = float(np.sqrt(np.mean((y_eval - p_eval) ** 2)))
    mae = float(np.mean(np.abs(y_eval - p_eval)))

    # Comparativa directa contra ROP estático sobre el MISMO periodo subsiguiente
    rop_eval = df_test["rolling_mean_30"].to_numpy(dtype=np.float64)
    rop_wmape = float(np.sum(np.abs(y_eval - rop_eval)) / max(1.0, float(np.sum(y_eval)))) * 100.0
    improvement_vs_rop = round(max(0.0, ((rop_wmape - wmape) / max(0.01, rop_wmape)) * 100.0), 1)

    # Serie comparativa agregada por mes (o día si <= 35 días) del periodo subsiguiente (Real vs LightGBM vs ROP)
    df_comp = pd.DataFrame({
        "sale_date": df_test["sale_date"],
        "real": y_eval,
        "lgbm": p_eval,
        "rop": rop_eval,
    })
    unique_test_days = df_comp["sale_date"].nunique()
    if unique_test_days <= 35:
        df_comp["bucket"] = df_comp["sale_date"].dt.strftime("%Y-%m-%d")
    else:
        df_comp["bucket"] = df_comp["sale_date"].dt.strftime("%Y-%m")
    comp_grouped = df_comp.groupby("bucket", as_index=False)[["real", "lgbm", "rop"]].sum().sort_values("bucket")
    comparison_series = [
        {
            "period": str(r["bucket"]),
            "real": int(round(float(r["real"]))),
            "lgbm": int(round(float(r["lgbm"]))),
            "rop": int(round(float(r["rop"]))),
        }
        for _, r in comp_grouped.iterrows()
    ]

    # Crear tag de versión único
    existing = list_model_versions()
    next_minor = len(existing) + 1
    ts_short = datetime.datetime.now().strftime("%m%d%H%M")
    arch_prefix = f"b{batch_size_clean}" if architecture == "BATCH_50_HIERARCHICAL" else ("hier" if architecture == "HIERARCHICAL_MULTI_LEVEL" else "glob")
    version_tag = f"v2.{next_minor}-{arch_prefix}-{scope.lower()}-{ts_short}"
    artifact_filename = f"lgbm_{version_tag}.joblib"
    artifact_path = os.path.join(MODELS_DIR, artifact_filename)

    bundle_data = {
        "global_model": model_global,
        "model": model_global,
        "category_models": category_models,
        "sku_models": sku_models,
        "feature_cols_global": FEATURE_COLS_GLOBAL,
        "feature_cols_sku": FEATURE_COLS_SKU,
        "feature_cols": FEATURE_COLS_GLOBAL,
        "is_hierarchical": (len(category_models) > 0 or len(sku_models) > 0),
        "version_tag": version_tag,
        "batch_size": batch_size_clean if architecture == "BATCH_50_HIERARCHICAL" else None,
        "train_ratio": train_ratio_clean,
        "split_mode": mode_clean,
        "train_period": [actual_train_start, actual_train_end],
        "test_period": [actual_test_start, actual_test_end],
        "batches_summary": batches_summary,
        "metrics": {
            "wmape_global": wmape_global / 100.0,
            "wmape_category": wmape / 100.0,
            "wmape_unitary": wmape / 100.0,
            "rmse_global": rmse_global,
            "rmse_category": rmse,
            "rmse_unitary": rmse,
            "mae": mae,
            "baseline_rop_wmape": rop_wmape / 100.0,
        },
    }
    joblib.dump(bundle_data, artifact_path)

    elapsed_sec = round(time.time() - t0, 2)
    model_name = name or (
        f"LightGBM Lotes-{batch_size_clean} ({actual_train_start[:7]}..{actual_train_end[:7]} -> {actual_test_start[:7]}..{actual_test_end[:7]})"
        if architecture == "BATCH_50_HIERARCHICAL"
        else f"LightGBM {architecture.replace('_', ' ').title()} ({actual_train_start[:7]}..{actual_train_end[:7]})"
    )
    params_obj = {
        "n_estimators": n_est_clean,
        "learning_rate": lr_clean,
        "num_leaves": leaves_clean,
        "max_depth": depth_clean,
        "min_child_samples": min_child_clean,
        "split_mode": mode_clean,
        "train_ratio": train_ratio_clean,
        "split_label": split_pct,
        "train_start": actual_train_start,
        "train_end": actual_train_end,
        "test_start": actual_test_start,
        "test_end": actual_test_end,
        "baseline_rop_wmape": round(rop_wmape, 2),
        "improvement_vs_rop_pct": improvement_vs_rop,
        "batch_size": batch_size_clean if architecture == "BATCH_50_HIERARCHICAL" else None,
        "batches_count": len(batches_summary),
        "sku_models_count": len(sku_models),
        "category_models_count": len(category_models),
        "total_raw_records": total_raw_records,
        "training_seconds": elapsed_sec,
        "batches_summary": batches_summary,
    }
    final_notes = notes or (
        f"Corrida {period_desc}: {len(df_train):,} train -> {len(df_test):,} test subsiguiente "
        f"(WMAPE IA {wmape:.2f}% vs ROP {rop_wmape:.2f}%, -{improvement_vs_rop}% error) en {elapsed_sec}s."
    )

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
        "split_mode": mode_clean,
        "train_start": actual_train_start,
        "train_end": actual_train_end,
        "test_start": actual_test_start,
        "test_end": actual_test_end,
        "batch_size": batch_size_clean if architecture == "BATCH_50_HIERARCHICAL" else None,
        "batches_count": len(batches_summary),
        "sku_models_count": len(sku_models),
        "category_models_count": len(category_models),
        "batches_summary": batches_summary,
        "wmape": round(wmape, 2),
        "baseline_rop_wmape": round(rop_wmape, 2),
        "improvement_vs_rop_pct": improvement_vs_rop,
        "rmse": round(rmse, 2),
        "mae": round(mae, 2),
        "train_samples": len(df_train),
        "test_samples": len(df_test),
        "total_raw_records": total_raw_records,
        "training_seconds": elapsed_sec,
        "comparison_series": comparison_series,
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


def evaluate_model_version(
    version_id: int,
    tenant_id: int = 1,
    eval_days: int = 60,
    start_date: Optional[str] = None,
    end_date: Optional[str] = None,
) -> Dict[str, Any]:
    """Ejecuta una prueba rápida (backtest) sobre los últimos N días o un periodo subsiguiente exacto [start_date..end_date]."""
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

    use_explicit_dates = bool(start_date and end_date)
    if use_explicit_dates:
        s_dt = pd.to_datetime(start_date)
        e_dt = pd.to_datetime(end_date)
        if s_dt > e_dt:
            conn.close()
            raise ValueError("La fecha inicio del periodo de evaluación no puede ser posterior a la fecha fin.")
        sql_start = (s_dt - pd.Timedelta(days=35)).strftime("%Y-%m-%d")
        sql_end = e_dt.strftime("%Y-%m-%d")
        query = f"""
            SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
            FROM sales_history
            WHERE tenant_id = {ph} AND sale_date >= {ph} AND sale_date <= {ph}
            ORDER BY product_id, sale_date ASC
        """
        df_sales = pd.read_sql_query(query, conn, params=(tenant_id, sql_start, sql_end))
    else:
        query = f"""
            SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
            FROM sales_history
            WHERE tenant_id = {ph}
            ORDER BY product_id, sale_date ASC
        """
        df_sales = pd.read_sql_query(query, conn, params=(tenant_id,))
    conn.close()

    if df_sales.empty:
        raise ValueError(f"No hay historial de ventas para tenant_id={tenant_id} en el periodo indicado.")

    products = get_all_products(tenant_id=tenant_id)
    df_products = pd.DataFrame(products) if products else None
    df_feat = build_features(df_sales, df_products)

    if use_explicit_dates:
        s_dt = pd.to_datetime(start_date)
        e_dt = pd.to_datetime(end_date)
        df_eval = df_feat[(df_feat["sale_date"] >= s_dt) & (df_feat["sale_date"] <= e_dt)].copy()
        eval_dates = set(df_eval["sale_date"].unique())
    else:
        unique_dates = sorted(df_feat["sale_date"].unique())
        eval_dates = set(unique_dates[-min(eval_days, len(unique_dates)):])
        df_eval = df_feat[df_feat["sale_date"].isin(eval_dates)].copy()

    if df_eval.empty:
        raise ValueError("No se encontraron registros reales dentro del periodo de evaluación seleccionado.")

    bundle = joblib.load(artifact_path)
    t_inf = time.time()
    preds = predict_hierarchical_df(df_eval, bundle)
    inf_ms = round((time.time() - t_inf) * 1000, 1)

    y_true = df_eval["quantity_sold"].to_numpy(dtype=np.float64)

    wmape = float(np.sum(np.abs(y_true - preds)) / max(1.0, float(np.sum(y_true)))) * 100.0
    rmse = float(np.sqrt(np.mean((y_true - preds) ** 2)))
    mae = float(np.mean(np.abs(y_true - preds)))

    # Comparar contra ROP estático (promedio histórico de cada producto)
    rop_preds = df_eval["rolling_mean_30"].to_numpy(dtype=np.float64)
    rop_wmape = float(np.sum(np.abs(y_true - rop_preds)) / max(1.0, float(np.sum(y_true)))) * 100.0

    eval_start_str = str(df_eval["sale_date"].min().date())
    eval_end_str = str(df_eval["sale_date"].max().date())

    return {
        "version_id": version_id,
        "version_tag": ver["version_tag"],
        "tenant_id": tenant_id,
        "eval_days": len(eval_dates),
        "eval_start": eval_start_str,
        "eval_end": eval_end_str,
        "samples_evaluated": len(df_eval),
        "wmape": round(wmape, 2),
        "rmse": round(rmse, 2),
        "mae": round(mae, 2),
        "baseline_rop_wmape": round(rop_wmape, 2),
        "improvement_vs_rop_pct": round(max(0.0, ((rop_wmape - wmape) / max(0.01, rop_wmape)) * 100.0), 1),
        "inference_ms": inf_ms,
        "total_eval_ms": round((time.time() - t0) * 1000, 1),
    }


def get_admin_overview(period_days: Optional[int] = None) -> Dict[str, Any]:
    """Resumen multi-negocio para el Panel de Administrador + estado del modelo activo."""
    ensure_registry_table()
    tenants = get_all_tenants()
    conn, engine = get_connection()
    cur = conn.cursor()
    ph = "%s" if engine == "postgres" else "?"

    businesses = []
    period_sales_total = 0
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

        cur.execute(
            f"SELECT COUNT(*) as c, MIN(sale_date) as dmin, MAX(sale_date) as dmax, COUNT(DISTINCT sale_date) as ndays FROM sales_history WHERE tenant_id = {ph}",
            (tid,),
        )
        r_sh = cur.fetchone()
        sales_count = r_sh["c"] if isinstance(r_sh, dict) else r_sh[0]
        date_min = str(r_sh["dmin"] if isinstance(r_sh, dict) else r_sh[1] or "")[:10]
        date_max = str(r_sh["dmax"] if isinstance(r_sh, dict) else r_sh[2] or "")[:10]
        distinct_days = int(r_sh["ndays"] if isinstance(r_sh, dict) else r_sh[3] or 0)
        avail_years: List[int] = []
        if len(date_min) >= 4 and len(date_max) >= 4:
            try:
                avail_years = list(range(int(date_min[:4]), int(date_max[:4]) + 1))
            except ValueError:
                avail_years = []

        period_units = 0
        if period_days and period_days > 0:
            cur.execute(
                f"""
                SELECT COALESCE(SUM(quantity_sold), 0) as units
                FROM sales_history
                WHERE tenant_id = {ph}
                  AND sale_date IN (
                      SELECT DISTINCT sale_date
                      FROM sales_history
                      WHERE tenant_id = {ph}
                      ORDER BY sale_date DESC
                      LIMIT {ph}
                  )
                """,
                (tid, tid, int(period_days)),
            )
            r_pu = cur.fetchone()
            period_units = int(r_pu["units"] if isinstance(r_pu, dict) else r_pu[0])
            period_sales_total += period_units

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
            "date_min": date_min,
            "date_max": date_max,
            "distinct_days": distinct_days,
            "available_years": avail_years,
            "period_sales_units": period_units,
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
        "period_days": period_days,
        "period_sales_units": period_sales_total,
        "active_model": deployed or active_info,
        "ram_info": active_info,
        "total_model_versions": len(versions),
    }
