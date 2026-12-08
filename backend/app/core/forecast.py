import os
import math
import datetime
import threading
from typing import Dict, Any, List
import numpy as np
import pandas as pd

# Intentar cargar joblib
try:
    import joblib
    HAS_JOBLIB = True
except ImportError:
    HAS_JOBLIB = False

# Caché del modelo en memoria (Warm Memory Cache) con lock anti-doble carga
_CACHED_MODEL_DATA = None
_ACTIVE_MODEL_VERSION = "v2.0-hierarchical"
_ACTIVE_ARTIFACT_NAME = "lgbm_hierarchical_bundle.joblib"
_MODEL_LOAD_LOCK = threading.Lock()


def get_active_model_info() -> Dict[str, Any]:
    """Devuelve información de la versión del algoritmo actualmente desplegada en RAM."""
    return {
        "version_tag": _ACTIVE_MODEL_VERSION,
        "artifact_filename": _ACTIVE_ARTIFACT_NAME,
        "loaded_in_ram": _CACHED_MODEL_DATA is not None,
        "is_hierarchical": bool(_CACHED_MODEL_DATA.get("is_hierarchical", False)) if _CACHED_MODEL_DATA else False,
    }


def set_active_ml_model(artifact_path: str, version_tag: str) -> Dict[str, Any]:
    """Hot-swap del artefacto de Machine Learning en memoria RAM sin reiniciar el servidor."""
    global _CACHED_MODEL_DATA, _ACTIVE_MODEL_VERSION, _ACTIVE_ARTIFACT_NAME
    if not HAS_JOBLIB:
        raise RuntimeError("joblib no está instalado en el entorno.")
    if not os.path.exists(artifact_path):
        raise FileNotFoundError(f"Artefacto no encontrado: {artifact_path}")

    with _MODEL_LOAD_LOCK:
        loaded = joblib.load(artifact_path)
        if "sku_models" in loaded or "category_models" in loaded:
            loaded["is_hierarchical"] = True
        else:
            loaded["is_hierarchical"] = False
        _CACHED_MODEL_DATA = loaded
        _ACTIVE_MODEL_VERSION = version_tag
        _ACTIVE_ARTIFACT_NAME = os.path.basename(artifact_path)
        print(f"🚀 Hot-Deploy MLOps completado: versión activa '{version_tag}' ({_ACTIVE_ARTIFACT_NAME}) en RAM.")
        return get_active_model_info()

def _get_ml_model():
    """
    Carga el artefacto serializado del modelo LightGBM una sola vez en memoria RAM.
    Prioriza el bundle jerárquico (Unitario por SKU + Bloque por Categoría + Global Fallback).
    Permite inferencia en tiempo real (<2ms) sin volver a entrenar el modelo.
    """
    global _CACHED_MODEL_DATA
    if _CACHED_MODEL_DATA is not None:
        return _CACHED_MODEL_DATA

    if not HAS_JOBLIB:
        return None

    with _MODEL_LOAD_LOCK:
        if _CACHED_MODEL_DATA is not None:
            return _CACHED_MODEL_DATA

        models_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "ml", "models")
        hierarchical_path = os.path.join(models_dir, "lgbm_hierarchical_bundle.joblib")
        standard_path = os.path.join(models_dir, "lgbm_demand_model.joblib")

        if os.path.exists(hierarchical_path):
            try:
                bundle = joblib.load(hierarchical_path)
                bundle["is_hierarchical"] = True
                _CACHED_MODEL_DATA = bundle
                print("⚡ Modelo Jerárquico cargado en memoria RAM (50 modelos unitarios + 6 bloques + 1 global). Inferencia instantánea activa.")
                return _CACHED_MODEL_DATA
            except Exception as e:
                print(f"Error cargando bundle jerárquico: {e}")

        if os.path.exists(standard_path):
            try:
                data = joblib.load(standard_path)
                data["is_hierarchical"] = False
                _CACHED_MODEL_DATA = data
                print("⚡ Modelo LightGBM Global cargado en memoria RAM. Inferencia instantánea activa.")
                return _CACHED_MODEL_DATA
            except Exception as e:
                print(f"Error cargando modelo LightGBM: {e}")
                return None
        return None

Z_VALUES = {
    0.90: 1.282,
    0.95: 1.645,
    0.98: 2.054,
    0.99: 2.326
}

def get_z_factor(service_level: float) -> float:
    for sl in sorted(Z_VALUES.keys(), reverse=True):
        if service_level >= sl:
            return Z_VALUES[sl]
    return 1.645

def calculate_demand_forecast(
    product: Dict[str, Any],
    recent_sales: List[int],
    review_period_days: int = 7,
    target_service_level: float = 0.95,
    start_date: datetime.date = None
) -> Dict[str, Any]:
    """
    Calcula la demanda esperada usando el modelo de Machine Learning (LightGBM)
    o el estimador baseline estadístico si el modelo aún no está disponible.
    Soporta fechas futuras específicas (ej. Campaña Diciembre 2026).
    """
    lead_time = int(product.get("lead_time_days", 3) or 3)
    lead_time_var = float(product.get("lead_time_variance", 0.5) or 0.5)
    horizon = lead_time + review_period_days

    ml_data = _get_ml_model()

    if ml_data is not None and recent_sales and len(recent_sales) >= 14:
        is_hierarchical = ml_data.get("is_hierarchical", False)
        pid = product["id"]
        category = product.get("category", "")

        # Estrategia Jerárquica en Cascada:
        # Nivel 1: Modelo Unitario por SKU (si está disponible y entrenado)
        # Nivel 2: Modelo por Bloque / Categoría (Lácteos, Bebidas, etc.)
        # Nivel 3: Modelo Global de Respaldo
        if is_hierarchical and pid in ml_data.get("sku_models", {}):
            model = ml_data["sku_models"][pid]
            feature_cols = ml_data["feature_cols_sku"]
            method = f"LightGBM Unitario (SKU-{pid:04d})"
            daily_std = ml_data.get("metrics", {}).get("rmse_unitary", 8.30)
        elif is_hierarchical and category in ml_data.get("category_models", {}):
            model = ml_data["category_models"][category]
            feature_cols = ml_data["feature_cols_global"]
            method = f"LightGBM Bloque ({category})"
            daily_std = ml_data.get("metrics", {}).get("rmse_category", 7.80)
        else:
            model = ml_data.get("global_model", ml_data.get("model"))
            feature_cols = ml_data.get("feature_cols_global", ml_data.get("feature_cols", []))
            method = "LightGBM Global Fallback"
            daily_std = ml_data.get("metrics", {}).get("rmse_global", 7.55)

        # Calcular estadísticas base a partir de las ventas recientes (ordenadas de más reciente a más antigua)
        sales_chron = list(reversed(recent_sales))
        n = len(sales_chron)

        lag_1 = sales_chron[-1]
        lag_7 = sales_chron[-7] if n >= 7 else lag_1
        lag_14 = sales_chron[-14] if n >= 14 else lag_7
        lag_28 = sales_chron[-28] if n >= 28 else lag_14

        roll_7 = float(np.mean(sales_chron[-7:]))
        std_7 = float(np.std(sales_chron[-7:])) or 1.0
        roll_30 = float(np.mean(sales_chron[-30:])) if n >= 30 else roll_7
        std_30 = float(np.std(sales_chron[-30:])) if n >= 30 else std_7

        base_date = start_date if start_date is not None else datetime.date.today()
        booster = model.booster_ if hasattr(model, "booster_") else model

        # Construir matriz NumPy vectorizada para todo el horizonte en 1 sola inferencia (<0.5ms por SKU)
        rows_matrix = []
        for d in range(1, horizon + 1):
            future_date = base_date + datetime.timedelta(days=d - 1)
            dow = future_date.weekday()
            dom = future_date.day
            month = future_date.month
            is_weekend = 1 if dow in (5, 6) else 0
            is_hol = 1 if (month, dom) in [(1,1), (5,1), (7,28), (7,29), (12,25)] else 0
            is_prom = 1 if dom in (15, 30, 31) else 0

            feat_dict = {
                "product_id": pid,
                "day_of_week": dow,
                "day_of_month": dom,
                "month": month,
                "is_weekend": is_weekend,
                "is_holiday": is_hol,
                "is_promotion": is_prom,
                "lag_1": lag_1,
                "lag_7": lag_7,
                "lag_14": lag_14,
                "lag_28": lag_28,
                "rolling_mean_7": roll_7,
                "rolling_std_7": std_7,
                "rolling_mean_30": roll_30,
                "rolling_std_30": std_30
            }
            rows_matrix.append([float(feat_dict[col]) for col in feature_cols])

        X_np = np.array(rows_matrix, dtype=np.float64)
        if hasattr(model, "booster_"):
            raw_preds = booster.predict(X_np, num_threads=1)
        else:
            raw_preds = model.predict(X_np)

        daily_preds = [max(0.0, float(v)) for v in raw_preds]
        expected_demand = sum(daily_preds)
        daily_mean = expected_demand / max(1, horizon)
    else:
        # PREDICCIÓN CON BASELINE ESTADÍSTICO
        if not recent_sales:
            daily_mean = 5.0
            daily_std = 2.0
        else:
            n = len(recent_sales)
            daily_mean = sum(recent_sales) / n
            variance = sum((x - daily_mean) ** 2 for x in recent_sales) / max(1, n - 1)
            daily_std = math.sqrt(variance)

        expected_demand = daily_mean * horizon
        method = "Baseline Moving Average"

    # Stock de Seguridad dinámico considerando variabilidad de la demanda y del proveedor
    z = get_z_factor(target_service_level)
    ss_variance = (lead_time * (daily_std ** 2)) + ((daily_mean ** 2) * (lead_time_var ** 2))
    safety_stock = z * math.sqrt(max(0.1, ss_variance))

    return {
        "product_id": product["id"],
        "sku": product["sku"],
        "method": method,
        "daily_mean": round(daily_mean, 2),
        "daily_std": round(daily_std, 2),
        "horizon_days": horizon,
        "predicted_demand": round(expected_demand, 2),
        "safety_stock": round(safety_stock, 2),
        "target_level": round(expected_demand + safety_stock, 2)
    }
