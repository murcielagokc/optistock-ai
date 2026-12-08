import os
import gzip
import shutil
import time
import sqlite3
from typing import Dict, Any, List, Optional
from decimal import Decimal
from datetime import date, datetime, timedelta

try:
    from dotenv import load_dotenv
    load_dotenv()
except ImportError:
    pass

try:
    import psycopg2
    from psycopg2.extras import RealDictCursor
    HAS_PSYCOPG2 = True
except ImportError:
    HAS_PSYCOPG2 = False

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DEFAULT_SQLITE_PATH = os.environ.get("SQLITE_PATH") or os.path.join(BASE_DIR, "database", "machnetesis.db")

if not os.path.exists(DEFAULT_SQLITE_PATH) and os.path.exists(DEFAULT_SQLITE_PATH + ".gz"):
    os.makedirs(os.path.dirname(DEFAULT_SQLITE_PATH), exist_ok=True)
    with gzip.open(DEFAULT_SQLITE_PATH + ".gz", "rb") as f_in, open(DEFAULT_SQLITE_PATH, "wb") as f_out:
        shutil.copyfileobj(f_in, f_out)

def serialize_row(row: Dict[str, Any]) -> Dict[str, Any]:
    """Convierte tipos no serializables de PostgreSQL (Decimal, date, datetime) a tipos nativos de Python/JSON."""
    clean = {}
    for k, v in row.items():
        if isinstance(v, Decimal):
            clean[k] = float(v)
        elif isinstance(v, (datetime, date)):
            clean[k] = v.isoformat()
        else:
            clean[k] = v
    return clean

_PG_OFFLINE_UNTIL = 0.0

def get_connection():
    global _PG_OFFLINE_UNTIL
    now = time.time()
    db_url = os.environ.get("DATABASE_URL")
    if db_url and db_url.startswith("postgres://"):
        db_url = db_url.replace("postgres://", "postgresql://", 1)
    if db_url and db_url.startswith("postgresql") and HAS_PSYCOPG2:
        if now > _PG_OFFLINE_UNTIL:
            try:
                conn = psycopg2.connect(db_url, cursor_factory=RealDictCursor, connect_timeout=4)
                return conn, "postgres"
            except Exception:
                # Marcar como offline por 45 segundos para que la app responda rápido usando SQLite
                _PG_OFFLINE_UNTIL = now + 45.0
    conn = sqlite3.connect(DEFAULT_SQLITE_PATH)
    conn.row_factory = sqlite3.Row
    return conn, "sqlite"

def get_all_tenants() -> List[Dict[str, Any]]:
    conn, engine = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM tenants ORDER BY id ASC")
    rows = cur.fetchall()
    conn.close()
    return [serialize_row(dict(r)) for r in rows]

def get_all_products(tenant_id: Optional[int] = None) -> List[Dict[str, Any]]:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    if tenant_id:
        cur.execute(f"""
            SELECT p.*, s.name as supplier_name, s.lead_time_days, s.lead_time_variance
            FROM products p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            WHERE p.tenant_id = {placeholder}
            ORDER BY p.id ASC
        """, (tenant_id,))
    else:
        cur.execute("""
            SELECT p.*, s.name as supplier_name, s.lead_time_days, s.lead_time_variance
            FROM products p
            LEFT JOIN suppliers s ON p.supplier_id = s.id
            ORDER BY p.id ASC
        """)
    rows = cur.fetchall()
    conn.close()
    return [serialize_row(dict(r)) for r in rows]

def get_all_suppliers(tenant_id: Optional[int] = None) -> List[Dict[str, Any]]:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    if tenant_id:
        cur.execute(f"SELECT * FROM suppliers WHERE tenant_id = {placeholder} ORDER BY id ASC", (tenant_id,))
    else:
        cur.execute("SELECT * FROM suppliers ORDER BY id ASC")
    rows = cur.fetchall()
    conn.close()
    return [serialize_row(dict(r)) for r in rows]

def get_recent_sales_for_product(product_id: int, limit: int = 90) -> List[int]:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    cur.execute(f"""
        SELECT quantity_sold FROM sales_history
        WHERE product_id = {placeholder}
        ORDER BY sale_date DESC
        LIMIT {placeholder}
    """, (product_id, limit))
    rows = cur.fetchall()
    conn.close()
    return [r["quantity_sold"] if engine == "postgres" else r[0] for r in rows]

def get_recent_sales_batch(product_ids: Optional[List[int]] = None, limit: int = 90) -> Dict[int, List[int]]:
    """Obtiene el historial reciente de ventas para múltiples productos en una sola consulta vectorizada."""
    conn, engine = get_connection()
    cur = conn.cursor()
    result: Dict[int, List[int]] = {}

    if engine == "postgres":
        if product_ids:
            query = """
                SELECT product_id, quantity_sold
                FROM (
                    SELECT product_id, quantity_sold,
                           ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sale_date DESC) as rn
                    FROM sales_history
                    WHERE product_id = ANY(%s)
                ) sub
                WHERE rn <= %s
                ORDER BY product_id, rn ASC;
            """
            cur.execute(query, (product_ids, limit))
        else:
            query = """
                SELECT product_id, quantity_sold
                FROM (
                    SELECT product_id, quantity_sold,
                           ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sale_date DESC) as rn
                    FROM sales_history
                ) sub
                WHERE rn <= %s
                ORDER BY product_id, rn ASC;
            """
            cur.execute(query, (limit,))
        rows = cur.fetchall()
        for r in rows:
            pid = r["product_id"]
            if pid not in result:
                result[pid] = []
            result[pid].append(r["quantity_sold"])
    else:
        if product_ids:
            placeholders = ",".join(["?"] * len(product_ids))
            query = f"""
                SELECT product_id, quantity_sold
                FROM (
                    SELECT product_id, quantity_sold,
                           ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sale_date DESC) as rn
                    FROM sales_history
                    WHERE product_id IN ({placeholders})
                )
                WHERE rn <= ?
                ORDER BY product_id, rn ASC;
            """
            cur.execute(query, (*product_ids, limit))
        else:
            query = """
                SELECT product_id, quantity_sold
                FROM (
                    SELECT product_id, quantity_sold,
                           ROW_NUMBER() OVER (PARTITION BY product_id ORDER BY sale_date DESC) as rn
                    FROM sales_history
                )
                WHERE rn <= ?
                ORDER BY product_id, rn ASC;
            """
            cur.execute(query, (limit,))
        rows = cur.fetchall()
        for r in rows:
            pid = r[0]
            if pid not in result:
                result[pid] = []
            result[pid].append(r[1])

    conn.close()
    return result

def get_active_budget(tenant_id: Optional[int] = None) -> Dict[str, Any]:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    if tenant_id:
        cur.execute(f"""
            SELECT * FROM budgets
            WHERE status = 'ACTIVE' AND tenant_id = {placeholder}
            ORDER BY id DESC
            LIMIT 1
        """, (tenant_id,))
    else:
        cur.execute("""
            SELECT * FROM budgets
            WHERE status = 'ACTIVE'
            ORDER BY id DESC
            LIMIT 1
        """)
    row = cur.fetchone()
    conn.close()
    if row:
        return serialize_row(dict(row))
    return {"id": 1, "total_budget": 50000.0, "committed_budget": 0.0, "status": "ACTIVE", "tenant_id": tenant_id or 1}

def get_all_purchase_orders(tenant_id: Optional[int] = None, limit: int = 50) -> List[Dict[str, Any]]:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    if tenant_id:
        cur.execute(f"""
            SELECT po.*, s.name as supplier_name, s.lead_time_days
            FROM purchase_orders po
            LEFT JOIN suppliers s ON po.supplier_id = s.id
            WHERE po.tenant_id = {placeholder}
            ORDER BY po.id DESC
            LIMIT {limit}
        """, (tenant_id,))
    else:
        cur.execute(f"""
            SELECT po.*, s.name as supplier_name, s.lead_time_days
            FROM purchase_orders po
            LEFT JOIN suppliers s ON po.supplier_id = s.id
            ORDER BY po.id DESC
            LIMIT {limit}
        """)
    orders = [serialize_row(dict(r)) for r in cur.fetchall()]
    for o in orders:
        cur.execute(f"""
            SELECT poi.*, p.name as product_name, p.sku, p.category
            FROM purchase_order_items poi
            LEFT JOIN products p ON poi.product_id = p.id
            WHERE poi.order_id = {placeholder}
        """, (o["id"],))
        o["items"] = [serialize_row(dict(r)) for r in cur.fetchall()]
    conn.close()
    return orders

def update_order_status(order_id: int, new_status: str) -> bool:
    conn, engine = get_connection()
    cur = conn.cursor()
    placeholder = "%s" if engine == "postgres" else "?"
    cur.execute(f"""
        UPDATE purchase_orders
        SET status = {placeholder}
        WHERE id = {placeholder}
    """, (new_status, order_id))
    conn.commit()
    conn.close()
    return True

def get_all_experiments() -> List[Dict[str, Any]]:
    conn, engine = get_connection()
    cur = conn.cursor()
    cur.execute("SELECT * FROM backtest_experiments ORDER BY id DESC")
    rows = cur.fetchall()
    conn.close()
    return [serialize_row(dict(r)) for r in rows]

def save_procurement_run(run_data: Dict[str, Any], orders_by_supplier: Dict[int, List[Dict[str, Any]]], start_date: str = None, tenant_id: int = 1) -> int:
    conn, engine = get_connection()
    cur = conn.cursor()

    # Fecha base para calcular fecha esperada de entrega
    base_date = datetime.strptime(start_date, "%Y-%m-%d").date() if start_date else date.today()

    # Guardar corrida
    if engine == "postgres":
        cur.execute("""
            INSERT INTO procurement_runs (budget_id, triggered_by, model_version, solver_status, total_recommended_cost, execution_time_ms, metrics_json, status, tenant_id)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            RETURNING id
        """, (run_data["budget_id"], run_data["triggered_by"], run_data["model_version"], run_data["solver_status"],
              run_data["total_recommended_cost"], run_data["execution_time_ms"], "{}", "COMPLETED", tenant_id))
        run_id = cur.fetchone()["id"]
    else:
        cur.execute("""
            INSERT INTO procurement_runs (budget_id, triggered_by, model_version, solver_status, total_recommended_cost, execution_time_ms, metrics_json, status, tenant_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (run_data["budget_id"], run_data["triggered_by"], run_data["model_version"], run_data["solver_status"],
              run_data["total_recommended_cost"], run_data["execution_time_ms"], "{}", "COMPLETED", tenant_id))
        run_id = cur.lastrowid

    # Guardar órdenes de compra agrupadas por proveedor
    for supplier_id, items in orders_by_supplier.items():
        total_order = sum(it["subtotal"] for it in items)
        if total_order <= 0:
            continue
        order_code = f"OC-{run_id:04d}-SUP{supplier_id:02d}"

        # Lead time estimado según proveedor
        lead_time = 3
        if supplier_id == 2:
            lead_time = 2
        elif supplier_id == 4:
            lead_time = 5
        elif supplier_id in (3, 5):
            lead_time = 4
        expected_delivery = (base_date + timedelta(days=lead_time)).isoformat()

        if engine == "postgres":
            cur.execute("""
                INSERT INTO purchase_orders (run_id, supplier_id, order_code, status, total_amount, expected_delivery_date, tenant_id)
                VALUES (%s, %s, %s, %s, %s, %s, %s)
                RETURNING id
            """, (run_id, supplier_id, order_code, "PENDIENTE_APROBACION", total_order, expected_delivery, tenant_id))
            order_id = cur.fetchone()["id"]
        else:
            cur.execute("""
                INSERT INTO purchase_orders (run_id, supplier_id, order_code, status, total_amount, expected_delivery_date, tenant_id)
                VALUES (?, ?, ?, ?, ?, ?, ?)
            """, (run_id, supplier_id, order_code, "PENDIENTE_APROBACION", total_order, expected_delivery, tenant_id))
            order_id = cur.lastrowid

        for it in items:
            if it["recommended_qty"] > 0:
                if engine == "postgres":
                    cur.execute("""
                        INSERT INTO purchase_order_items (order_id, product_id, predicted_demand, safety_stock, recommended_qty, approved_qty, unit_cost, subtotal, binding_constraint)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                    """, (order_id, it["product_id"], it["predicted_demand"], it["safety_stock"], it["recommended_qty"], it["recommended_qty"], it["unit_cost"], it["subtotal"], it["binding_constraint"]))
                else:
                    cur.execute("""
                        INSERT INTO purchase_order_items (order_id, product_id, predicted_demand, safety_stock, recommended_qty, approved_qty, unit_cost, subtotal, binding_constraint)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """, (order_id, it["product_id"], it["predicted_demand"], it["safety_stock"], it["recommended_qty"], it["recommended_qty"], it["unit_cost"], it["subtotal"], it["binding_constraint"]))

    conn.commit()
    conn.close()
    return run_id
