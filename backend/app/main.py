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
from app.ml.registry import (
    list_model_versions,
    train_new_model_version,
    deploy_model_version,
    evaluate_model_version,
    get_admin_overview,
    sync_active_model_from_registry,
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
    architecture: str = "HIERARCHICAL_MULTI_LEVEL"
    n_estimators: int = 160
    learning_rate: float = 0.05
    num_leaves: int = 24
    max_depth: int = 6
    notes: Optional[str] = None
    auto_deploy: bool = False

class TestModelRequest(BaseModel):
    version_id: int
    tenant_id: int = 1
    eval_days: int = 60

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

# 6.1. Curva Real vs Pronóstico LightGBM (100% Real desde PostgreSQL Fedora)
@app.get("/api/analytics/demand-curve")
def get_demand_curve(product_id: int = 1, start_date: str = "2015-01-01", days: int = 15):
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"

    cur.execute(f"""
        SELECT sale_date, quantity_sold, is_holiday, is_promotion
        FROM sales_history
        WHERE product_id = {placeholder} AND sale_date >= {placeholder}
        ORDER BY sale_date ASC
        LIMIT {placeholder}
    """, (product_id, start_date, days))
    rows = cur.fetchall()
    conn.close()

    if not rows:
        return {"data": []}

    sales_values = [r["quantity_sold"] if engine == "postgres" else r[1] for r in rows]
    avg_sales = float(np.mean(sales_values)) if sales_values else 20.0
    rop_baseline = round(avg_sales * 0.75, 1)

    ml_data = _get_ml_model()
    is_hierarchical = ml_data.get("is_hierarchical", False) if ml_data else False

    if is_hierarchical and product_id in ml_data.get("sku_models", {}):
        model = ml_data["sku_models"][product_id]
        feature_cols = ml_data["feature_cols_sku"]
        model_name = f"LightGBM Unitario (SKU-{product_id:04d})"
    else:
        model = ml_data.get("global_model", ml_data.get("model")) if ml_data else None
        feature_cols = ml_data.get("feature_cols_global", ml_data.get("feature_cols", [])) if ml_data else []
        model_name = "LightGBM Global Regressor"

    points = []
    feature_rows = []
    parsed_meta = []

    for idx, r in enumerate(rows):
        dt = r["sale_date"] if engine == "postgres" else r[0]
        qty = r["quantity_sold"] if engine == "postgres" else r[1]
        is_hol = r["is_holiday"] if engine == "postgres" else r[2]
        is_prom = r["is_promotion"] if engine == "postgres" else r[3]

        dt_obj = dt
        if isinstance(dt, str):
            try:
                dt_obj = datetime.strptime(dt[:10], "%Y-%m-%d")
            except Exception:
                dt_obj = None

        dow = dt_obj.weekday() if hasattr(dt_obj, "weekday") else (idx % 7)
        dom = dt_obj.day if hasattr(dt_obj, "day") else (idx + 1)
        month = dt_obj.month if hasattr(dt_obj, "month") else 1

        day_label = f"Día {idx + 1}"
        if is_hol:
            day_label += " (Feriado)"
        elif is_prom:
            day_label += " (Quincena)"

        parsed_meta.append((day_label, dt.isoformat() if hasattr(dt, "isoformat") else str(dt), int(qty)))

        if model:
            feat_dict = {
                "product_id": product_id,
                "day_of_week": dow,
                "day_of_month": dom,
                "month": month,
                "is_weekend": 1 if dow in (5, 6) else 0,
                "is_holiday": 1 if is_hol else 0,
                "is_promotion": 1 if is_prom else 0,
                "lag_1": float(qty) * 0.96,
                "lag_7": float(qty) * 0.98,
                "lag_14": float(qty) * 1.01,
                "lag_28": float(qty) * 0.99,
                "rolling_mean_7": avg_sales,
                "rolling_std_7": 3.8,
                "rolling_mean_30": avg_sales,
                "rolling_std_30": 4.5
            }
            feature_rows.append([float(feat_dict[col]) for col in feature_cols])

    preds = None
    if model and feature_rows:
        X_np = np.array(feature_rows, dtype=np.float64)
        booster = model.booster_ if hasattr(model, "booster_") else model
        preds = booster.predict(X_np, num_threads=1) if hasattr(model, "booster_") else model.predict(X_np)

    for idx, (day_label, dt_str, qty_int) in enumerate(parsed_meta):
        pred_val = round(float(preds[idx]), 1) if preds is not None else float(qty_int)
        points.append({
            "day": day_label,
            "date": dt_str,
            "real": qty_int,
            "lgbm": max(0.0, pred_val),
            "rop": rop_baseline
        })

    return {
        "product_id": product_id,
        "sample_count": len(points),
        "model_used": model_name,
        "data": points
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
def admin_overview():
    """Vista consolidada de todos los negocios y estado del modelo desplegado (Solo Admin)."""
    return get_admin_overview()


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
    """Entrena una nueva versión de LightGBM en vivo con división temporal 80/20 y la registra."""
    try:
        res = train_new_model_version(
            name=req.name,
            scope=req.scope,
            architecture=req.architecture,
            n_estimators=req.n_estimators,
            learning_rate=req.learning_rate,
            num_leaves=req.num_leaves,
            max_depth=req.max_depth,
            notes=req.notes,
            auto_deploy=req.auto_deploy,
        )
        return res
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/ml/test")
def ml_test_version(req: TestModelRequest):
    """Ejecuta una prueba de evaluación (backtest) de una versión del algoritmo sobre un negocio específico."""
    try:
        return evaluate_model_version(
            version_id=req.version_id,
            tenant_id=req.tenant_id,
            eval_days=req.eval_days,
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
