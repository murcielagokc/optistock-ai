import os
import sys
import psycopg2
from psycopg2.extras import RealDictCursor

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
sys.path.insert(0, os.path.join(BASE_DIR, "backend"))

from app.db import get_connection

def sync():
    conn, engine = get_connection()
    print(f"Connected engine: {engine}")
    if engine != "postgres":
        print("Not connected to postgres! Exiting.")
        return

    cur = conn.cursor()

    # 1. Create table tenants
    cur.execute("""
        CREATE TABLE IF NOT EXISTS tenants (
            id SERIAL PRIMARY KEY,
            name VARCHAR(150) NOT NULL,
            code VARCHAR(50) UNIQUE NOT NULL,
            industry VARCHAR(100) NOT NULL,
            currency VARCHAR(10) DEFAULT 'PEN',
            description TEXT,
            default_budget NUMERIC(14,2) DEFAULT 50000.0,
            icon VARCHAR(50) DEFAULT 'Store',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)
    conn.commit()
    print("Table 'tenants' created/verified in PostgreSQL.")

    # 2. Insert tenants
    tenants = [
        (1, "Supermercado San Marcos", "TENANT_SUPERMERCADO", "SUPERMERCADO_RETAIL", "PEN", "Cadena minorista de abarrotes, lácteos, bebidas y consumo masivo.", 50000.0, "ShoppingCart"),
        (2, "Boticas & Salud Vida", "TENANT_BOTICAS", "FARMACIA_BOTICA", "PEN", "Cadena farmacéutica de medicamentos, cuidado dérmico e insumos clínicos.", 35000.0, "Pill"),
        (3, "Ferretería & Materiales Andina", "TENANT_FERRETERIA", "FERRETERIA_CONSTRUCCION", "PEN", "Distribuidora mayorista y minorista de herramientas, pinturas y construcción.", 60000.0, "Hammer"),
    ]
    for t in tenants:
        cur.execute("""
            INSERT INTO tenants (id, name, code, industry, currency, description, default_budget, icon)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                name = EXCLUDED.name,
                code = EXCLUDED.code,
                industry = EXCLUDED.industry,
                description = EXCLUDED.description,
                default_budget = EXCLUDED.default_budget,
                icon = EXCLUDED.icon;
        """, t)
    conn.commit()
    print("3 Tenants upserted into PostgreSQL.")

    # 3. Add tenant_id to tables if not exist
    for tbl in ["products", "suppliers", "budgets", "sales_history", "purchase_orders", "procurement_runs"]:
        cur.execute(f"""
            DO $$
            BEGIN
                IF NOT EXISTS (
                    SELECT 1 FROM information_schema.columns 
                    WHERE table_name = '{tbl}' AND column_name = 'tenant_id'
                ) THEN
                    ALTER TABLE {tbl} ADD COLUMN tenant_id INTEGER DEFAULT 1;
                END IF;
            END $$;
        """)
        conn.commit()
        print(f"tenant_id verified on {tbl}.")

    # 4. Sync new suppliers, products, budgets and sales from SQLite to Postgres
    import sqlite3
    sqlite_path = os.path.join(BASE_DIR, "database", "machnetesis.db")
    sconn = sqlite3.connect(sqlite_path)
    sconn.row_factory = sqlite3.Row
    scur = sconn.cursor()

    # Sync Suppliers
    scur.execute("SELECT * FROM suppliers WHERE tenant_id IN (2, 3)")
    for sup in scur.fetchall():
        cur.execute("""
            INSERT INTO suppliers (id, name, lead_time_days, lead_time_variance, tenant_id)
            VALUES (%s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                name = EXCLUDED.name,
                lead_time_days = EXCLUDED.lead_time_days,
                lead_time_variance = EXCLUDED.lead_time_variance,
                tenant_id = EXCLUDED.tenant_id;
        """, (sup["id"], sup["name"], sup["lead_time_days"], sup["lead_time_variance"], sup["tenant_id"]))
    conn.commit()
    print("Suppliers synced.")

    # Sync Products
    scur.execute("SELECT * FROM products WHERE tenant_id IN (2, 3)")
    for p in scur.fetchall():
        cur.execute("""
            INSERT INTO products (id, sku, name, category, unit_cost, selling_price, current_stock, in_transit_stock, moq, max_storage_qty, supplier_id, tenant_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            ON CONFLICT (id) DO UPDATE SET
                sku = EXCLUDED.sku,
                name = EXCLUDED.name,
                category = EXCLUDED.category,
                unit_cost = EXCLUDED.unit_cost,
                selling_price = EXCLUDED.selling_price,
                current_stock = EXCLUDED.current_stock,
                supplier_id = EXCLUDED.supplier_id,
                tenant_id = EXCLUDED.tenant_id;
        """, (p["id"], p["sku"], p["name"], p["category"], p["unit_cost"], p["selling_price"], p["current_stock"], p["in_transit_stock"], p["moq"], p["max_storage_qty"], p["supplier_id"], p["tenant_id"]))
    conn.commit()
    print("Products synced.")

    # Sync Budgets
    cur.execute("SELECT setval(pg_get_serial_sequence('budgets', 'id'), COALESCE(max(id), 1)) FROM budgets;")
    conn.commit()

    for tid, b_val in [(2, 35000.0), (3, 60000.0)]:
        cur.execute("SELECT id FROM budgets WHERE tenant_id = %s", (tid,))
        if not cur.fetchone():
            cur.execute("""
                INSERT INTO budgets (organization_id, period_start, period_end, total_budget, committed_budget, status, tenant_id)
                VALUES (1, '2026-12-01', '2026-12-31', %s, 0.0, 'ACTIVE', %s)
            """, (b_val, tid))
    conn.commit()
    print("Budgets synced.")

    # Sync Sales History for tenant 2 and 3
    cur.execute("SELECT COUNT(*) as count FROM sales_history WHERE tenant_id IN (2, 3)")
    row = cur.fetchone()
    count = row["count"] if isinstance(row, dict) else row[0]
    print(f"Sales history existing count in PG for tenant 2 & 3: {count}")

    if count < 30000:
        print("Inserting sales history records into PostgreSQL...")
        scur.execute("SELECT product_id, sale_date, quantity_sold, is_holiday, is_promotion, tenant_id FROM sales_history WHERE tenant_id IN (2, 3)")
        sales_rows = scur.fetchall()
        print(f"Loaded {len(sales_rows)} sales records from SQLite.")

        psycopg2.extras.execute_batch(cur, """
            INSERT INTO sales_history (product_id, sale_date, quantity_sold, is_holiday, is_promotion, tenant_id)
            VALUES (%s, %s, %s, %s, %s, %s)
        """, [(r["product_id"], r["sale_date"], r["quantity_sold"], bool(r["is_holiday"]), bool(r["is_promotion"]), r["tenant_id"]) for r in sales_rows], page_size=2000)
        conn.commit()
        print("All sales history synced into PostgreSQL!")

    conn.close()
    sconn.close()
    print("SYNC COMPLETE!")

if __name__ == "__main__":
    sync()
