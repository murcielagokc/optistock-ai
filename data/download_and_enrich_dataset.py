import os
import requests
import io
import csv
import random
import datetime

DATA_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "processed")
os.makedirs(DATA_DIR, exist_ok=True)

RAW_URL = "https://raw.githubusercontent.com/skforecast/skforecast-datasets/main/data/store_sales.csv"

# Feriados fijos anuales (Mes, Día)
FIXED_HOLIDAYS = [
    (1, 1),   # Año Nuevo
    (5, 1),   # Día del Trabajo
    (6, 29),  # San Pedro y San Pablo
    (7, 28),  # Fiestas Patrias 1
    (7, 29),  # Fiestas Patrias 2
    (8, 30),  # Santa Rosa de Lima
    (10, 8),  # Combate de Angamos
    (11, 1),  # Todos los Santos
    (12, 8),  # Inmaculada Concepción
    (12, 25), # Navidad
]

# Categorías y nombres realistas para los 50 SKUs
CATEGORIES = {
    "Abarrotes": [
        "Arroz Superior 1kg", "Azúcar Rubia 1kg", "Aceite Vegetal 900ml", "Fideos Spaghetti 500g",
        "Harina de Trigo 1kg", "Avena en Hojuelas 500g", "Lentejas 500g", "Frijol Canario 500g",
        "Sal Yodada 1kg", "Conservas de Atún 170g"
    ],
    "Lácteos y Huevos": [
        "Leche Evaporada 400g", "Leche Fresca UHT 1L", "Yogurt Fresa 1L", "Queso Fresco 500g",
        "Mantequilla con Sal 200g", "Huevos Pardos x15", "Leche Condensada 390g", "Crema de Leche 250ml"
    ],
    "Bebidas": [
        "Agua Mineral Sin Gas 2.5L", "Gaseosa Cola 1.5L", "Jugo de Néctar Durazno 1L", "Cerveza Rubia 6x355ml",
        "Té Filtrante Caja x25", "Café Soluble 100g", "Gaseosa Lima-Limón 1.5L", "Agua con Gas 600ml"
    ],
    "Limpieza y Hogar": [
        "Detergente en Polvo 1kg", "Lavavajillas Líquido 500ml", "Lejía Tradicional 1L", "Limpiador Multiuso 900ml",
        "Papel Higiénico Doble Hoja x4", "Suavizante de Ropa 850ml", "Jabón de Ropa Barra 200g", "Bolsas de Basura x10"
    ],
    "Cuidado Personal": [
        "Champú Anticaspa 400ml", "Jabón de Tocador x3", "Crema Dental Protección 75ml", "Desodorante Roll-on 50ml",
        "Cepillo Dental Suave", "Acondicionador 400ml", "Toallas Higiénicas x10", "Gel Antibacterial 250ml"
    ],
    "Snacks y Golosinas": [
        "Galletas de Vainilla Pack x6", "Galletas Saladas Soda x6", "Papas Fritas Onduladas 150g",
        "Chocolate con Leche 80g", "Caramelos Surtidos 150g", "Barra de Cereal Integral 6x25g",
        "Wafer Relleno de Chocolate 120g", "Maní Tostado Salado 100g"
    ]
}

def generate_catalog():
    item_names = []
    item_cats = []
    for cat, items in CATEGORIES.items():
        for name in items:
            item_names.append(name)
            item_cats.append(cat)
    
    suppliers = [
        {"id": 1, "name": "Distribuidora Nacional de Abarrotes", "lead_time_days": 3, "lead_time_variance": 0.5},
        {"id": 2, "name": "Lácteos y Derivados Andinos", "lead_time_days": 2, "lead_time_variance": 0.3},
        {"id": 3, "name": "Embotelladora y Bebidas del Pacífico", "lead_time_days": 4, "lead_time_variance": 0.8},
        {"id": 4, "name": "Industrias de Limpieza Global", "lead_time_days": 5, "lead_time_variance": 1.0},
        {"id": 5, "name": "Cuidado & Bienestar S.A.C.", "lead_time_days": 4, "lead_time_variance": 0.6},
        {"id": 6, "name": "Snacks & Confitería del Perú", "lead_time_days": 3, "lead_time_variance": 0.4},
    ]

    cat_to_supplier = {
        "Abarrotes": 1,
        "Lácteos y Huevos": 2,
        "Bebidas": 3,
        "Limpieza y Hogar": 4,
        "Cuidado Personal": 5,
        "Snacks y Golosinas": 6
    }

    products = []
    random.seed(42)

    for item_id in range(1, 51):
        idx = item_id - 1
        name = item_names[idx]
        category = item_cats[idx]
        supplier_id = cat_to_supplier[category]

        base_price = round(random.uniform(4.50, 35.00), 2)
        margin = random.uniform(0.20, 0.35)
        unit_cost = round(base_price * (1.0 - margin), 2)
        
        moq = random.choice([6, 12, 24, 48])
        max_storage = random.choice([200, 350, 500, 800])
        initial_stock = random.randint(15, 60)

        products.append({
            "id": item_id,
            "sku": f"SKU-{item_id:04d}",
            "name": name,
            "category": category,
            "selling_price": base_price,
            "unit_cost": unit_cost,
            "moq": moq,
            "max_storage_qty": max_storage,
            "current_stock": initial_stock,
            "in_transit_stock": 0,
            "supplier_id": supplier_id
        })

    return suppliers, products

def is_holiday_date(dt: datetime.date) -> int:
    # Feriados fijos
    if (dt.month, dt.day) in FIXED_HOLIDAYS:
        return 1
    # Semana Santa aproximada (marzo o abril)
    if dt.month in (3, 4) and dt.weekday() in (3, 4) and dt.day in range(14, 25):
        return 1
    return 0

def is_promotion_date(dt: datetime.date, item_id: int) -> int:
    # Efecto quincena (días 14, 15, 16) y fin de mes (días 28, 29, 30, 31)
    if dt.day in (14, 15, 16, 28, 29, 30, 31):
        # 40% de probabilidad de tener promoción en quincena
        return 1 if (item_id + dt.day) % 3 == 0 else 0
    # Promoción aleatoria esporádica (cyber / fin de semana)
    if dt.weekday() in (4, 5) and (item_id * 7 + dt.day) % 11 == 0:
        return 1
    return 0

def download_and_process():
    print(f"Descargando dataset base desde {RAW_URL}...")
    resp = requests.get(RAW_URL, timeout=30)
    resp.raise_for_status()

    suppliers, products = generate_catalog()

    suppliers_file = os.path.join(DATA_DIR, "suppliers.csv")
    with open(suppliers_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["id", "name", "lead_time_days", "lead_time_variance"])
        writer.writeheader()
        writer.writerows(suppliers)

    products_file = os.path.join(DATA_DIR, "products.csv")
    with open(products_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=[
            "id", "sku", "name", "category", "selling_price", "unit_cost",
            "moq", "max_storage_qty", "current_stock", "in_transit_stock", "supplier_id"
        ])
        writer.writeheader()
        writer.writerows(products)

    print("Procesando ventas con indicadores de Feriados y Quincenas/Promociones...")
    sales_file = os.path.join(DATA_DIR, "sales_history_store1.csv")
    reader = csv.DictReader(io.StringIO(resp.text))
    current_inv = {p["id"]: p["current_stock"] for p in products}
    
    count = 0
    with open(sales_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.writer(f)
        writer.writerow(["product_id", "sale_date", "quantity_sold", "closing_stock", "is_stockout", "is_holiday", "is_promotion"])

        for row in reader:
            if row["store"] == "1":
                item_id = int(row["item"])
                sale_date_str = row["date"]
                dt = datetime.datetime.strptime(sale_date_str, "%Y-%m-%d").date()
                qty_sold = int(row["sales"])
                
                stock = current_inv[item_id]
                is_stockout = 1 if (qty_sold == 0 or (stock <= 2 and qty_sold < 5)) else 0
                
                stock = max(0, stock - qty_sold)
                if stock <= 10:
                    stock += random.randint(30, 80)
                current_inv[item_id] = stock

                # Nuevas variables de calendario
                is_hol = is_holiday_date(dt)
                is_prom = is_promotion_date(dt, item_id)

                writer.writerow([item_id, sale_date_str, qty_sold, stock, is_stockout, is_hol, is_prom])
                count += 1

    print(f"Historial enriquecido generado: {sales_file} ({count} filas con feriados y quincenas).")

if __name__ == "__main__":
    download_and_process()
