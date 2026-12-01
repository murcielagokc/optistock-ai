import os
import csv
import sys
import sqlite3

try:
    import psycopg2
    from psycopg2.extras import execute_batch
    HAS_PSYCOPG2 = True
except ImportError:
    HAS_PSYCOPG2 = False

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_DIR = os.path.join(BASE_DIR, "data", "processed")

def seed_sqlite(db_path=os.path.join(BASE_DIR, "database", "machnetesis.db")):
    print(f"Cargando datos en SQLite: {db_path}")
    conn = sqlite3.connect(db_path)
    cur = conn.cursor()

    # Cargar schema
    schema_path = os.path.join(BASE_DIR, "database", "schema_sqlite.sql")
    if os.path.exists(schema_path):
        with open(schema_path, "r", encoding="utf-8") as f:
            cur.executescript(f.read())

    # Cargar Proveedores
    suppliers_file = os.path.join(DATA_DIR, "suppliers.csv")
    with open(suppliers_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            cur.execute("""
                INSERT OR REPLACE INTO suppliers (id, name, lead_time_days, lead_time_variance)
                VALUES (?, ?, ?, ?)
            """, (int(r["id"]), r["name"], int(r["lead_time_days"]), float(r["lead_time_variance"])))

    # Cargar Productos
    products_file = os.path.join(DATA_DIR, "products.csv")
    with open(products_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            cur.execute("""
                INSERT OR REPLACE INTO products (id, sku, name, category, selling_price, unit_cost, moq, max_storage_qty, current_stock, in_transit_stock, supplier_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (int(r["id"]), r["sku"], r["name"], r["category"], float(r["selling_price"]), float(r["unit_cost"]),
                  int(r["moq"]), int(r["max_storage_qty"]), int(r["current_stock"]), int(r["in_transit_stock"]), int(r["supplier_id"])))

    # Cargar Ventas con feriados y promociones
    sales_file = os.path.join(DATA_DIR, "sales_history_store1.csv")
    batch = []
    print("Cargando histórico de ventas (con feriados y quincenas) en SQLite...")
    with open(sales_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            batch.append((
                int(r["product_id"]),
                r["sale_date"],
                int(r["quantity_sold"]),
                int(r["closing_stock"]),
                int(r["is_stockout"]),
                int(r.get("is_holiday", 0)),
                int(r.get("is_promotion", 0))
            ))
            if len(batch) >= 5000:
                cur.executemany("""
                    INSERT OR REPLACE INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion)
                    VALUES (?, ?, ?, ?, ?, ?, ?)
                """, batch)
                batch = []
        if batch:
            cur.executemany("""
                INSERT OR REPLACE INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, batch)

    conn.commit()
    conn.close()
    print("¡Datos cargados exitosamente en SQLite!")

def seed_postgres(database_url):
    if not HAS_PSYCOPG2:
        print("psycopg2 no está instalado para conectar a PostgreSQL.")
        return

    print(f"Conectando a PostgreSQL...")
    conn = psycopg2.connect(database_url)
    cur = conn.cursor()

    # Proveedores
    suppliers_file = os.path.join(DATA_DIR, "suppliers.csv")
    with open(suppliers_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            cur.execute("""
                INSERT INTO suppliers (id, name, lead_time_days, lead_time_variance)
                VALUES (%s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    name = EXCLUDED.name,
                    lead_time_days = EXCLUDED.lead_time_days,
                    lead_time_variance = EXCLUDED.lead_time_variance
            """, (int(r["id"]), r["name"], int(r["lead_time_days"]), float(r["lead_time_variance"])))

    # Productos
    products_file = os.path.join(DATA_DIR, "products.csv")
    with open(products_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            cur.execute("""
                INSERT INTO products (id, sku, name, category, selling_price, unit_cost, moq, max_storage_qty, current_stock, in_transit_stock, supplier_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (id) DO UPDATE SET
                    sku = EXCLUDED.sku,
                    name = EXCLUDED.name,
                    category = EXCLUDED.category,
                    selling_price = EXCLUDED.selling_price,
                    unit_cost = EXCLUDED.unit_cost,
                    moq = EXCLUDED.moq,
                    max_storage_qty = EXCLUDED.max_storage_qty,
                    current_stock = EXCLUDED.current_stock,
                    in_transit_stock = EXCLUDED.in_transit_stock,
                    supplier_id = EXCLUDED.supplier_id
            """, (int(r["id"]), r["sku"], r["name"], r["category"], float(r["selling_price"]), float(r["unit_cost"]),
                  int(r["moq"]), int(r["max_storage_qty"]), int(r["current_stock"]), int(r["in_transit_stock"]), int(r["supplier_id"])))

    # Ventas en batch
    sales_file = os.path.join(DATA_DIR, "sales_history_store1.csv")
    batch = []
    print("Cargando histórico de ventas (con feriados y quincenas) en PostgreSQL...")
    with open(sales_file, "r", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for r in reader:
            batch.append((
                int(r["product_id"]),
                r["sale_date"],
                int(r["quantity_sold"]),
                int(r["closing_stock"]),
                bool(int(r["is_stockout"])),
                bool(int(r.get("is_holiday", 0))),
                bool(int(r.get("is_promotion", 0)))
            ))
            if len(batch) >= 5000:
                execute_batch(cur, """
                    INSERT INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion)
                    VALUES (%s, %s, %s, %s, %s, %s, %s)
                    ON CONFLICT (product_id, sale_date) DO UPDATE SET
                        quantity_sold = EXCLUDED.quantity_sold,
                        closing_stock = EXCLUDED.closing_stock,
                        is_stockout = EXCLUDED.is_stockout,
                        is_holiday = EXCLUDED.is_holiday,
                        is_promotion = EXCLUDED.is_promotion
                """, batch)
                batch = []
        if batch:
            execute_batch(cur, """
                INSERT INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                ON CONFLICT (product_id, sale_date) DO UPDATE SET
                    quantity_sold = EXCLUDED.quantity_sold,
                    closing_stock = EXCLUDED.closing_stock,
                    is_stockout = EXCLUDED.is_stockout,
                    is_holiday = EXCLUDED.is_holiday,
                    is_promotion = EXCLUDED.is_promotion
            """, batch)

    conn.commit()
    conn.close()
    print("¡Datos cargados exitosamente en PostgreSQL!")

if __name__ == "__main__":
    db_url = os.environ.get("DATABASE_URL")
    if db_url and db_url.startswith("postgresql"):
        seed_postgres(db_url)
    else:
        seed_sqlite()
