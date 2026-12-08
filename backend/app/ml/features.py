import pandas as pd
import numpy as np

def build_features(df_sales: pd.DataFrame, df_products: pd.DataFrame = None) -> pd.DataFrame:
    """
    Construye la matriz supervisada de Machine Learning con variables individuales y colectivas.
    """
    df = df_sales.copy()
    df["sale_date"] = pd.to_datetime(df["sale_date"])
    df = df.sort_values(by=["product_id", "sale_date"]).reset_index(drop=True)

    # 1. Variables de Calendario (Nivel Colectivo / Tienda)
    df["day_of_week"] = df["sale_date"].dt.dayofweek
    df["day_of_month"] = df["sale_date"].dt.day
    df["month"] = df["sale_date"].dt.month
    df["is_weekend"] = df["day_of_week"].isin([5, 6]).astype(int)

    # Asegurar booleanos como enteros
    if "is_holiday" in df.columns:
        df["is_holiday"] = df["is_holiday"].astype(int)
    else:
        df["is_holiday"] = 0

    if "is_promotion" in df.columns:
        df["is_promotion"] = df["is_promotion"].astype(int)
    else:
        df["is_promotion"] = 0

    # 2. Tratamiento de Demanda Censurada por Quiebre de Stock
    # Si hubo quiebre (is_stockout = 1) y ventas fueron 0, ajustamos temporalmente para el cálculo de lags
    sales_clean = df["quantity_sold"].copy()
    if "is_stockout" in df.columns:
        mask_stockout = (df["is_stockout"] == 1) & (df["quantity_sold"] == 0)
        # Imputar temporalmente con NaN para que las medias móviles no se contaminen con ceros artificiales
        sales_clean[mask_stockout] = np.nan
        sales_clean = sales_clean.ffill().bfill()
    df["sales_effective"] = sales_clean

    # 3. Variables de Rezagos Temporales (Lags por Producto)
    # Rezagos clave: 1 día antes, 7 días (semana anterior), 14 días (quincena), 28 días (mes)
    grouped = df.groupby("product_id")["sales_effective"]
    df["lag_1"] = grouped.shift(1)
    df["lag_7"] = grouped.shift(7)
    df["lag_14"] = grouped.shift(14)
    df["lag_28"] = grouped.shift(28)

    # 4. Variables de Tendencia y Volatilidad (Rolling Windows estrictas por producto)
    # Medias móviles excluyendo el día actual (usando lag_1) para evitar fuga de información y cruce entre SKUs
    grouped_lag1 = df.groupby("product_id")["lag_1"]
    df["rolling_mean_7"] = grouped_lag1.rolling(window=7, min_periods=3).mean().reset_index(level=0, drop=True)
    df["rolling_std_7"] = grouped_lag1.rolling(window=7, min_periods=3).std().reset_index(level=0, drop=True)
    df["rolling_mean_30"] = grouped_lag1.rolling(window=30, min_periods=7).mean().reset_index(level=0, drop=True)
    df["rolling_std_30"] = grouped_lag1.rolling(window=30, min_periods=7).std().reset_index(level=0, drop=True)

    # Rellenar NaNs iniciales por rezagos largos
    df["rolling_mean_7"] = df["rolling_mean_7"].fillna(df["lag_1"]).fillna(df["quantity_sold"])
    df["rolling_std_7"] = df["rolling_std_7"].fillna(1.0)
    df["rolling_mean_30"] = df["rolling_mean_30"].fillna(df["rolling_mean_7"])
    df["rolling_std_30"] = df["rolling_std_30"].fillna(df["rolling_std_7"])
    df["lag_1"] = df["lag_1"].fillna(df["quantity_sold"])
    df["lag_7"] = df["lag_7"].fillna(df["lag_1"])
    df["lag_14"] = df["lag_14"].fillna(df["lag_7"])
    df["lag_28"] = df["lag_28"].fillna(df["lag_14"])

    # 5. Metadata de Producto (si se provee)
    if df_products is not None:
        cat_map = {row["id"]: row["category"] for _, row in df_products.iterrows()}
        cost_map = {row["id"]: float(row["unit_cost"]) for _, row in df_products.iterrows()}
        price_map = {row["id"]: float(row["selling_price"]) for _, row in df_products.iterrows()}

        df["category"] = df["product_id"].map(cat_map).astype("category")
        df["unit_cost"] = df["product_id"].map(cost_map)
        df["selling_price"] = df["product_id"].map(price_map)

    # Eliminar columnas auxiliares
    df = df.drop(columns=["sales_effective"], errors="ignore")
    return df
