import os
import time
import asyncio
import urllib.request
from contextlib import asynccontextmanager
from datetime import datetime, timezone
import numpy as np
import pandas as pd
from typing import Dict, Any, List, Optional
from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from app.db import (
    get_all_tenants,
    get_all_products,
    get_all_suppliers,
    get_all_purchase_orders,
    update_order_status,
    get_all_experiments,
    get_recent_sales_for_product,
    get_recent_sales_batch,
    get_active_budget,
    save_procurement_run,
    get_connection
)
from app.core.forecast import calculate_demand_forecast, _get_ml_model, get_active_model_info
from app.core.optimizer import solve_procurement_milp
from app.ml.features import build_features
from app.ml.registry import (
    list_model_versions,
    train_new_model_version,
    deploy_model_version,
    evaluate_model_version,
    get_admin_overview,
    sync_active_model_from_registry,
    predict_hierarchical_df,
)

KEEP_ALIVE_INTERVAL = int(os.environ.get("KEEP_ALIVE_INTERVAL_SECONDS", "300"))
_LAST_PONG_AT: Optional[str] = None


def _send_keep_alive_ping(target_url: str) -> int:
    req = urllib.request.Request(
        target_url,
        headers={"User-Agent": "OptiStock-KeepAlive/1.0"},
        method="GET",
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return resp.status


async def _keep_alive_loop():
    """Realiza un ping automático cada 5 minutos (300s) a /ping para mantener despierto el servicio en Render."""
    global _LAST_PONG_AT
    base_url = (os.environ.get("KEEP_ALIVE_URL") or os.environ.get("RENDER_EXTERNAL_URL") or "").strip().rstrip("/")
    if not base_url:
        print("ℹ️ Keep-alive automático en espera (sin RENDER_EXTERNAL_URL o KEEP_ALIVE_URL en local).")
        return

    ping_url = f"{base_url}/ping"
    print(f"💓 Keep-alive activo: enviando ping a {ping_url} cada {KEEP_ALIVE_INTERVAL}s.")

    while True:
        await asyncio.sleep(KEEP_ALIVE_INTERVAL)
        try:
            status = await asyncio.to_thread(_send_keep_alive_ping, ping_url)
            _LAST_PONG_AT = datetime.now(timezone.utc).isoformat()
            print(f"💓 [KEEP-ALIVE] Pong recibido ({status}) desde {ping_url} a las {_LAST_PONG_AT}")
        except asyncio.CancelledError:
            break
        except Exception as exc:
            print(f"⚠️ [KEEP-ALIVE] Error en ping a {ping_url}: {exc}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    task = asyncio.create_task(_keep_alive_loop())
    warmup_task = asyncio.create_task(asyncio.to_thread(sync_active_model_from_registry))
    try:
        yield
    finally:
        task.cancel()
        warmup_task.cancel()
        for t in (task, warmup_task):
            try:
                await t
            except asyncio.CancelledError:
                pass


app = FastAPI(
    title="OptiStock AI - Motor de Aprovisionamiento Autónomo",
    description="Microservicio de Predicción con LightGBM y Optimización Presupuestal MILP (UNMSM)",
    version="1.0.0",
    lifespan=lifespan,
)

# Permitir CORS para desarrollo local y despliegues en Vercel / dominios propios
allowed_origins_env = os.environ.get("ALLOWED_ORIGINS", "").strip()
if allowed_origins_env:
    cors_origins = [o.strip() for o in allowed_origins_env.split(",") if o.strip()]
    app.add_middleware(
        CORSMiddleware,
        allow_origins=cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )
else:
    app.add_middleware(
        CORSMiddleware,
        allow_origin_regex=".*",
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

class ProcurementRunRequest(BaseModel):
    tenant_id: int = 1
    budget_id: int = 1
    target_service_level: float = 0.95
    review_period_days: int = 7
    custom_budget_amount: Optional[float] = None
    start_date: Optional[str] = None
    period_label: Optional[str] = None
    triggered_by: str = "MANUAL_WEB_TRIGGER"
    simulate_only: bool = False

class OrderStatusUpdate(BaseModel):
    status: str

class TrainModelRequest(BaseModel):
    name: Optional[str] = None
    scope: str = "ALL"
    architecture: str = "BATCH_50_HIERARCHICAL"
    batch_size: int = 50
    split_mode: str = "PERIOD_DATES"  # PERIOD_DATES | RELATIVE_WINDOW | RATIO
    train_start: Optional[str] = None
    train_end: Optional[str] = None
    test_start: Optional[str] = None
    test_end: Optional[str] = None
    train_window_days: Optional[int] = None
    test_window_days: Optional[int] = None
    train_ratio: float = 0.80
    n_estimators: int = 300
    learning_rate: float = 0.05
    num_leaves: int = 48
    max_depth: int = 8
    min_child_samples: int = 25
    notes: Optional[str] = None
    auto_deploy: bool = False

class TestModelRequest(BaseModel):
    version_id: int
    tenant_id: int = 1
    eval_days: int = 60
    start_date: Optional[str] = None
    end_date: Optional[str] = None

@app.api_route("/", methods=["GET", "HEAD"])
def root():
    conn, engine = get_connection()
    conn.close()
    return {
        "project": "OptiStock AI - Motor de Aprovisionamiento Autónomo",
        "institution": "Universidad Nacional Mayor de San Marcos (UNMSM)",
        "database_engine": engine,
        "database_target": "PostgreSQL Cloud/Remote" if engine == "postgres" else "Embedded SQLite (machnetesis.db)",
        "keep_alive_interval_seconds": KEEP_ALIVE_INTERVAL,
        "last_pong_at": _LAST_PONG_AT,
        "status": "Online",
        "docs_url": "/docs"
    }

@app.api_route("/ping", methods=["GET", "HEAD"])
def ping_pong():
    """Endpoint ligero de Keep-Alive (Ping/Pong) para Render y monitores externos."""
    return {
        "status": "pong",
        "service": "optistock-ai-backend",
        "interval_seconds": KEEP_ALIVE_INTERVAL,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    conn, engine = get_connection()
    conn.close()
    return {"status": "ok", "database": engine}

# 0. Rubros Comerciales y Cuentas Multi-Tenant
@app.get("/api/tenants")
def list_tenants():
    tenants = get_all_tenants()
    return {"total": len(tenants), "tenants": tenants}

# 1. Catálogo de SKUs desde BD (filtrado por tenant/rubro)
@app.get("/api/products")
def list_products(tenant_id: Optional[int] = Query(None)):
    products = get_all_products(tenant_id=tenant_id)
    return {"total": len(products), "tenant_id": tenant_id, "products": products}

# 2. Directorio de Proveedores desde BD (filtrado por tenant/rubro)
@app.get("/api/suppliers")
def list_suppliers(tenant_id: Optional[int] = Query(None)):
    suppliers = get_all_suppliers(tenant_id=tenant_id)
    return {"total": len(suppliers), "tenant_id": tenant_id, "suppliers": suppliers}

# 3. Órdenes de Compra desde BD (filtrado por tenant/rubro)
@app.get("/api/purchase-orders")
def list_purchase_orders(tenant_id: Optional[int] = Query(None), limit: int = 50):
    orders = get_all_purchase_orders(tenant_id=tenant_id, limit=limit)
    return {"total": len(orders), "tenant_id": tenant_id, "orders": orders}

# 4. Actualizar Estado de una Orden (Human-in-the-loop)
@app.put("/api/purchase-orders/{order_id}/status")
def change_order_status(order_id: int, body: OrderStatusUpdate):
    success = update_order_status(order_id, body.status)
    if not success:
        raise HTTPException(status_code=404, detail="Orden no encontrada")
    return {"order_id": order_id, "status": body.status, "message": "Estado actualizado exitosamente en BD"}

# 5. Presupuesto Activo por Tenant
@app.get("/api/budgets/active")
def active_budget(tenant_id: Optional[int] = Query(None)):
    budget = get_active_budget(tenant_id=tenant_id)
    return budget

# 6. Experimentos de Backtesting oficiales
@app.get("/api/experiments")
def list_experiments():
    experiments = get_all_experiments()
    return {"total": len(experiments), "experiments": experiments}

# 6.1. Curva Real vs Pronóstico LightGBM (soporta Por Unidad / Por Grupo / General)
@app.get("/api/analytics/demand-curve")
def get_demand_curve(
    mode: str = Query("unit"),
    product_id: Optional[int] = Query(None),
    category: Optional[str] = Query(None),
    tenant_id: int = Query(1),
    days: int = Query(15, ge=3, le=180),
):
    mode_clean = (mode or "unit").strip().lower()
    if mode_clean not in ("unit", "category", "general"):
        mode_clean = "unit"

    products = get_all_products(tenant_id=tenant_id)
    if not products:
        return {"mode": mode_clean, "data": [], "sample_count": 0}

    df_products = pd.DataFrame(products)
    target_pids: List[int] = []
    scope_label = ""
    resolved_pid: Optional[int] = None
    resolved_cat: Optional[str] = None

    if mode_clean == "unit":
        matched = next((p for p in products if p["id"] == product_id), None) if product_id else products[0]
        if matched is None:
            matched = products[0]
        resolved_pid = int(matched["id"])
        resolved_cat = str(matched.get("category") or "")
        target_pids = [resolved_pid]
        scope_label = f"{matched['sku']}: {matched['name']} ({resolved_cat})"
    elif mode_clean == "category":
        cats = sorted({str(p.get("category") or "") for p in products if p.get("category")})
        resolved_cat = category if (category and category in cats) else (cats[0] if cats else "")
        cat_prods = [p for p in products if str(p.get("category") or "") == resolved_cat]
        target_pids = [int(p["id"]) for p in cat_prods]
        scope_label = f"Grupo {resolved_cat} ({len(target_pids)} SKUs)"
    else:
        target_pids = [int(p["id"]) for p in products]
        scope_label = f"General del negocio ({len(target_pids)} SKUs)"

    if not target_pids:
        return {"mode": mode_clean, "scope_label": scope_label, "data": [], "sample_count": 0}

    conn, engine = get_connection()
    ph = "%s" if engine == "postgres" else "?"
    pids_placeholders = ", ".join([ph] * len(target_pids))

    # Traer las últimas (days + 35) fechas disponibles para calcular lags reales (lag_28, rolling_30)
    lookback_dates = min(365, int(days) + 35)
    cur = conn.cursor()
    cur.execute(
        f"""
        SELECT DISTINCT sale_date
        FROM sales_history
        WHERE product_id IN ({pids_placeholders})
        ORDER BY sale_date DESC
        LIMIT {ph}
        """,
        tuple(target_pids) + (lookback_dates,),
    )
    date_rows = cur.fetchall()
    if not date_rows:
        conn.close()
        return {"mode": mode_clean, "scope_label": scope_label, "data": [], "sample_count": 0}

    dates_asc = sorted(
        (r["sale_date"] if isinstance(r, dict) else r[0]) for r in date_rows
    )
    min_date = dates_asc[0]
    display_dates = set(dates_asc[-min(int(days), len(dates_asc)):])

    query = f"""
        SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion
        FROM sales_history
        WHERE product_id IN ({pids_placeholders}) AND sale_date >= {ph}
        ORDER BY product_id, sale_date ASC
    """
    df_sales = pd.read_sql_query(query, conn, params=tuple(target_pids) + (min_date,))
    conn.close()

    if df_sales.empty:
        return {"mode": mode_clean, "scope_label": scope_label, "data": [], "sample_count": 0}

    df_feat = build_features(df_sales, df_products)
    df_feat["sale_date_key"] = pd.to_datetime(df_feat["sale_date"]).dt.strftime("%Y-%m-%d")
    display_keys = {pd.to_datetime(d).strftime("%Y-%m-%d") for d in display_dates}
    df_window = df_feat[df_feat["sale_date_key"].isin(display_keys)].copy()

    if df_window.empty:
        return {"mode": mode_clean, "scope_label": scope_label, "data": [], "sample_count": 0}

    ml_data = _get_ml_model()
    active_info = get_active_model_info()
    active_ver = active_info.get("version_tag", "v2.0-hierarchical")

    if ml_data:
        df_window["pred_lgbm"] = predict_hierarchical_df(df_window, ml_data)
        has_sku = bool(ml_data.get("sku_models"))
        has_cat = bool(ml_data.get("category_models"))
        if mode_clean == "unit":
            if has_sku and resolved_pid in ml_data.get("sku_models", {}):
                model_name = f"LightGBM Unitario ({active_ver})"
            elif has_cat and resolved_cat in ml_data.get("category_models", {}):
                model_name = f"LightGBM Bloque {resolved_cat} ({active_ver})"
            else:
                model_name = f"LightGBM Global ({active_ver})"
        elif mode_clean == "category":
            model_name = f"Agregado Jerárquico por Grupo ({active_ver})"
        else:
            model_name = f"Agregado Jerárquico General ({active_ver})"
    else:
        df_window["pred_lgbm"] = df_window["rolling_mean_7"].to_numpy(dtype=np.float64)
        model_name = "Baseline Estadístico"

    # Baseline ROP estático (promedio histórico 30d por SKU, constante sobre la ventana)
    rop_per_sku = df_window.groupby("product_id")["rolling_mean_30"].mean().to_dict()
    df_window["pred_rop"] = df_window["product_id"].map(rop_per_sku).fillna(0.0)

    # Agregar por fecha para los 3 modos (1 SKU o suma del grupo / negocio)
    grouped = (
        df_window.groupby("sale_date_key", as_index=False)
        .agg(
            real=("quantity_sold", "sum"),
            lgbm=("pred_lgbm", "sum"),
            rop=("pred_rop", "sum"),
            is_holiday=("is_holiday", "max"),
            is_promotion=("is_promotion", "max"),
        )
        .sort_values("sale_date_key")
        .reset_index(drop=True)
    )

    y_real_arr = grouped["real"].to_numpy(dtype=np.float64)
    y_lgbm_arr = grouped["lgbm"].to_numpy(dtype=np.float64)
    y_rop_arr = grouped["rop"].to_numpy(dtype=np.float64)

    wmape_win = float(np.sum(np.abs(y_real_arr - y_lgbm_arr)) / max(1.0, float(np.sum(y_real_arr)))) * 100.0
    rop_wmape_win = float(np.sum(np.abs(y_real_arr - y_rop_arr)) / max(1.0, float(np.sum(y_real_arr)))) * 100.0

    points = []
    show_short_date = len(grouped) > 20
    for idx, row in grouped.iterrows():
        dt_str = str(row["sale_date_key"])
        mm_dd = dt_str[5:]
        if show_short_date:
            day_label = mm_dd
        else:
            day_label = f"Día {idx + 1}"
            if int(row["is_holiday"]) == 1:
                day_label += " (Fer.)"
            elif int(row["is_promotion"]) == 1:
                day_label += " (Quinc.)"

        points.append({
            "day": day_label,
            "date": dt_str,
            "real": int(round(float(row["real"]))),
            "lgbm": round(max(0.0, float(row["lgbm"])), 1),
            "rop": round(max(0.0, float(row["rop"])), 1),
        })

    return {
        "mode": mode_clean,
        "tenant_id": tenant_id,
        "product_id": resolved_pid,
        "category": resolved_cat,
        "scope_label": scope_label,
        "sku_count": len(target_pids),
        "sample_count": len(points),
        "days": len(points),
        "model_used": model_name,
        "version_tag": active_ver,
        "wmape_window": round(wmape_win, 2),
        "rop_wmape_window": round(rop_wmape_win, 2),
        "data": points,
    }

# 7. Ejecutar Corrida de Aprovisionamiento Autónomo (Inferencia IA + Solver MILP)
@app.post("/api/procurement/run")
def trigger_procurement_run(req: ProcurementRunRequest):
    start_time = time.time()
    tenant_id = req.tenant_id or 1

    # Obtener presupuesto
    budget_info = get_active_budget(tenant_id=tenant_id)
    budget_amount = req.custom_budget_amount if req.custom_budget_amount is not None else float(budget_info["total_budget"])

    # Obtener productos de BD
    products = get_all_products(tenant_id=tenant_id)
    if not products:
        raise HTTPException(status_code=400, detail="No se encontraron productos para este rubro/tenant.")

    target_date = None
    if req.start_date:
        try:
            target_date = datetime.strptime(req.start_date, "%Y-%m-%d").date()
        except Exception:
            target_date = None

    # Consulta Batch Optimizada: Extrae el histórico reciente de los SKUs en 1 sola consulta (<120ms)
    all_recent_sales = get_recent_sales_batch(product_ids=[p["id"] for p in products], limit=90)

    # Inferencia en Tiempo Real con Modelos Jerárquicos en RAM (<1ms por SKU)
    forecasts = {}
    for p in products:
        sales = all_recent_sales.get(p["id"], [])
        fc = calculate_demand_forecast(
            product=p,
            recent_sales=sales,
            review_period_days=req.review_period_days,
            target_service_level=req.target_service_level,
            start_date=target_date
        )
        forecasts[p["id"]] = fc

    # Optimización Matemática (MILP con OR-Tools)
    optimization_result = solve_procurement_milp(
        products=products,
        forecasts=forecasts,
        budget=budget_amount
    )

    elapsed_ms = int((time.time() - start_time) * 1000)

    # Agrupar recomendaciones por proveedor
    orders_by_supplier: Dict[int, List[Dict[str, Any]]] = {}
    for item in optimization_result["items"]:
        sup_id = item["supplier_id"]
        if sup_id not in orders_by_supplier:
            orders_by_supplier[sup_id] = []
        orders_by_supplier[sup_id].append(item)

    # Persistir corrida y órdenes en la base de datos solo si no es simulación pura
    active_model_ver = get_active_model_info().get("version_tag", "v2.0-hierarchical")
    run_id = None
    if not req.simulate_only:
        run_data = {
            "budget_id": req.budget_id,
            "triggered_by": req.triggered_by,
            "model_version": active_model_ver,
            "solver_status": optimization_result["status"],
            "total_recommended_cost": optimization_result["total_cost"],
            "execution_time_ms": elapsed_ms
        }
        run_id = save_procurement_run(run_data, orders_by_supplier, start_date=req.start_date, tenant_id=tenant_id)

    # Mapear nombres reales de proveedores
    suppliers_list = get_all_suppliers(tenant_id=tenant_id)
    suppliers_map = {s["id"]: s for s in suppliers_list}

    orders_summary = []
    for sup_id, items in orders_by_supplier.items():
        sup_info = suppliers_map.get(sup_id, {})
        ordered_items = [x for x in items if x["recommended_qty"] > 0]
        subtotal = round(sum(x["subtotal"] for x in ordered_items), 2)
        if subtotal > 0:
            orders_summary.append({
                "supplier_id": sup_id,
                "supplier_name": sup_info.get("name", f"Proveedor #{sup_id}"),
                "lead_time": sup_info.get("lead_time_days", 3),
                "skus_count": len(ordered_items),
                "subtotal": subtotal,
                "items": ordered_items
            })
    orders_summary.sort(key=lambda x: x["subtotal"], reverse=True)

    return {
        "run_id": run_id,
        "is_simulation": req.simulate_only,
        "model_version": active_model_ver,
        "execution_time_ms": elapsed_ms,
        "budget_assigned": budget_amount,
        "total_cost": optimization_result["total_cost"],
        "remaining_budget": optimization_result["remaining_budget"],
        "solver": optimization_result["solver"],
        "solver_status": optimization_result["status"],
        "total_skus_evaluated": len(products),
        "total_skus_ordered": sum(1 for it in optimization_result["items"] if it["recommended_qty"] > 0),
        "orders_summary": orders_summary,
        "detailed_recommendations": optimization_result["items"]
    }


# =====================================================================
# 8. ENDPOINTS DE ADMINISTRADOR & MLOPS (ENTRENAMIENTO, PRUEBA Y DEPLOY)
# =====================================================================

@app.get("/api/admin/overview")
def admin_overview(period_days: Optional[int] = Query(None)):
    """Vista consolidada de todos los negocios y estado del modelo desplegado (Solo Admin)."""
    return get_admin_overview(period_days=period_days)


@app.get("/api/ml/versions")
def ml_list_versions():
    """Lista todas las versiones entrenadas del algoritmo y cuál está activa en producción."""
    versions = list_model_versions()
    return {
        "total": len(versions),
        "active_ram": get_active_model_info(),
        "versions": versions,
    }


@app.post("/api/ml/train")
def ml_train_version(req: TrainModelRequest):
    """Entrena una nueva versión de LightGBM por periodo temporal o ventana móvil y compara contra el periodo subsiguiente."""
    try:
        res = train_new_model_version(
            name=req.name,
            scope=req.scope,
            architecture=req.architecture,
            batch_size=req.batch_size,
            split_mode=req.split_mode,
            train_start=req.train_start,
            train_end=req.train_end,
            test_start=req.test_start,
            test_end=req.test_end,
            train_window_days=req.train_window_days,
            test_window_days=req.test_window_days,
            train_ratio=req.train_ratio,
            n_estimators=req.n_estimators,
            learning_rate=req.learning_rate,
            num_leaves=req.num_leaves,
            max_depth=req.max_depth,
            min_child_samples=req.min_child_samples,
            notes=req.notes,
            auto_deploy=req.auto_deploy,
        )
        return res
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/ml/test")
def ml_test_version(req: TestModelRequest):
    """Ejecuta una prueba de evaluación (backtest) sobre los últimos N días o un periodo subsiguiente exacto."""
    try:
        return evaluate_model_version(
            version_id=req.version_id,
            tenant_id=req.tenant_id,
            eval_days=req.eval_days,
            start_date=req.start_date,
            end_date=req.end_date,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/ml/deploy/{version_id}")
def ml_deploy_version(version_id: int):
    """Despliega en caliente (hot-swap en RAM) una nueva versión del algoritmo para todas las predicciones."""
    try:
        return deploy_model_version(version_id)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))
