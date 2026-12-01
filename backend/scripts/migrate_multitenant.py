import os
import sys
import sqlite3
import random
import datetime
import math

BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SQLITE_PATH = os.path.join(BASE_DIR, "database", "machnetesis.db")

def migrate_database():
    print("=" * 65)
    print("🏢 INICIANDO MIGRACIÓN MULTI-TENANT (MULTI-RUBRO)")
    print("=" * 65)

    conn = sqlite3.connect(SQLITE_PATH)
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()

    # 1. Crear tabla tenants si no existe
    cur.execute("""
        CREATE TABLE IF NOT EXISTS tenants (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            code TEXT UNIQUE NOT NULL,
            industry TEXT NOT NULL,
            currency TEXT DEFAULT 'PEN',
            description TEXT,
            default_budget REAL DEFAULT 50000.0,
            icon TEXT DEFAULT 'Store',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
    """)

    # 2. Insertar los 3 tenants oficiales si no existen
    tenants_seed = [
        (1, "Supermercado San Marcos", "TENANT_SUPERMERCADO", "SUPERMERCADO_RETAIL", "PEN", "Cadena minorista de abarrotes, lácteos, bebidas y consumo masivo.", 50000.0, "ShoppingCart"),
        (2, "Boticas & Salud Vida", "TENANT_BOTICAS", "FARMACIA_BOTICA", "PEN", "Cadena farmacéutica de medicamentos, cuidado dérmico e insumos clínicos.", 35000.0, "Pill"),
        (3, "Ferretería & Materiales Andina", "TENANT_FERRETERIA", "FERRETERIA_CONSTRUCCION", "PEN", "Distribuidora mayorista y minorista de herramientas, pinturas y construcción.", 60000.0, "Hammer"),
    ]

    for t in tenants_seed:
        cur.execute("""
            INSERT OR IGNORE INTO tenants (id, name, code, industry, currency, description, default_budget, icon)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, t)
    conn.commit()
    print("✅ Tabla 'tenants' creada e inicializada con 3 rubros comerciales.")

    # 3. Asegurar columna tenant_id en todas las tablas
    tables_to_update = ["products", "suppliers", "budgets", "sales_history", "purchase_orders", "procurement_runs"]
    for tbl in tables_to_update:
        cur.execute(f"PRAGMA table_info({tbl})")
        cols = [c["name"] for c in cur.fetchall()]
        if "tenant_id" not in cols:
            print(f"   -> Agregando columna 'tenant_id' a tabla '{tbl}'...")
            cur.execute(f"ALTER TABLE {tbl} ADD COLUMN tenant_id INTEGER DEFAULT 1;")
            cur.execute(f"UPDATE {tbl} SET tenant_id = 1 WHERE tenant_id IS NULL;")
            conn.commit()

    # 4. Crear presupuestos activos para Tenant 2 y Tenant 3
    cur.execute("SELECT id FROM budgets WHERE tenant_id = 2")
    if not cur.fetchone():
        cur.execute("INSERT INTO budgets (organization_id, period_start, period_end, total_budget, committed_budget, status, tenant_id) VALUES (1, '2026-12-01', '2026-12-31', 35000.0, 0.0, 'ACTIVE', 2)")
    cur.execute("SELECT id FROM budgets WHERE tenant_id = 3")
    if not cur.fetchone():
        cur.execute("INSERT INTO budgets (organization_id, period_start, period_end, total_budget, committed_budget, status, tenant_id) VALUES (1, '2026-12-01', '2026-12-31', 60000.0, 0.0, 'ACTIVE', 3)")
    conn.commit()

    # 5. POBLAR DATOS PARA TENANT 2: BOTICAS & SALUD VIDA (FARMACIA)
    cur.execute("SELECT COUNT(*) as cnt FROM products WHERE tenant_id = 2")
    if cur.fetchone()["cnt"] == 0:
        print("\n💊 Poblando catálogo, proveedores e historial para 'Boticas & Salud Vida'...")
        # Proveedores de farmacia
        pharma_suppliers = [
            ("Droguería Continental S.A.C.", 2, 0.3, 2),
            ("Distribuidora Farmacéutica del Perú", 3, 0.5, 2),
            ("Laboratorios Farmindustria", 2, 0.2, 2),
            ("Medix Equipos & Botiquín S.A.", 4, 0.6, 2),
        ]
        sup_ids_t2 = []
        for s in pharma_suppliers:
            cur.execute("""
                INSERT INTO suppliers (name, lead_time_days, lead_time_variance, tenant_id)
                VALUES (?, ?, ?, ?)
            """, s)
            sup_ids_t2.append(cur.lastrowid)

        # 25 SKUs de Farmacia
        pharma_products = [
            # Antibióticos y Antivirales
            ("SKU-PH01", "Amoxicilina 500mg x100 Caps", "Antibióticos", 24.50, 38.00, 18, 0, 40, 500, sup_ids_t2[2]),
            ("SKU-PH02", "Azitromicina 500mg x3 Tab", "Antibióticos", 12.00, 22.50, 15, 0, 30, 400, sup_ids_t2[2]),
            ("SKU-PH03", "Ciprofloxacino 500mg x10 Tab", "Antibióticos", 14.80, 26.00, 20, 0, 35, 400, sup_ids_t2[0]),
            ("SKU-PH04", "Aciclovir 200mg x25 Tab", "Antibióticos", 18.20, 32.00, 12, 0, 25, 300, sup_ids_t2[0]),
            # Analgésicos y Antiinflamatorios
            ("SKU-PH05", "Paracetamol 500mg x100 Tab", "Analgésicos", 8.50, 16.00, 45, 0, 80, 800, sup_ids_t2[0]),
            ("SKU-PH06", "Ibuprofeno 400mg x100 Tab", "Analgésicos", 11.20, 21.00, 38, 0, 70, 700, sup_ids_t2[2]),
            ("SKU-PH07", "Naproxeno Sódico 550mg x20 Tab", "Analgésicos", 16.50, 29.90, 25, 0, 50, 500, sup_ids_t2[2]),
            ("SKU-PH08", "Ketorolaco 10mg Sublingual x10", "Analgésicos", 15.00, 27.50, 14, 0, 30, 400, sup_ids_t2[0]),
            ("SKU-PH09", "Diclofenaco Gel 1% 50g", "Analgésicos", 9.40, 18.00, 22, 0, 45, 450, sup_ids_t2[0]),
            # Vitaminas y Cuidado
            ("SKU-PH10", "Vitamina C 1g Efervescente x10", "Vitaminas", 14.20, 25.00, 30, 0, 60, 600, sup_ids_t2[1]),
            ("SKU-PH11", "Complejo B Fuerte x30 Caps", "Vitaminas", 22.00, 39.00, 18, 0, 40, 400, sup_ids_t2[1]),
            ("SKU-PH12", "Colágeno Hidrolizado 500g", "Vitaminas", 48.00, 79.90, 10, 0, 20, 200, sup_ids_t2[1]),
            ("SKU-PH13", "Zinc 20mg x30 Tab", "Vitaminas", 16.00, 28.50, 24, 0, 50, 500, sup_ids_t2[1]),
            ("SKU-PH14", "Suero Rehidratante Oral 500ml", "Vitaminas", 5.20, 9.90, 50, 0, 100, 1000, sup_ids_t2[1]),
            # Dermatológico
            ("SKU-PH15", "Bloqueador Solar SPF50+ 120ml", "Dermatología", 38.50, 64.90, 16, 0, 35, 350, sup_ids_t2[1]),
            ("SKU-PH16", "Crema Hidratante Piel Seca 400g", "Dermatología", 32.00, 54.00, 14, 0, 30, 300, sup_ids_t2[1]),
            ("SKU-PH17", "Gel Limpiador Facial 200ml", "Dermatología", 28.00, 48.50, 15, 0, 30, 300, sup_ids_t2[1]),
            ("SKU-PH18", "Cicaplast Bálsamo B5 40ml", "Dermatología", 42.00, 69.90, 12, 0, 25, 250, sup_ids_t2[1]),
            # Dispositivos e Higiene
            ("SKU-PH19", "Termómetro Digital Infrarrojo", "Dispositivos Médicos", 35.00, 59.90, 8, 0, 20, 200, sup_ids_t2[3]),
            ("SKU-PH20", "Tensiómetro Digital de Brazo", "Dispositivos Médicos", 85.00, 145.00, 5, 0, 15, 150, sup_ids_t2[3]),
            ("SKU-PH21", "Oxímetro de Pulso Portátil", "Dispositivos Médicos", 42.00, 75.00, 7, 0, 18, 180, sup_ids_t2[3]),
            ("SKU-PH22", "Alcohol Etílico 70% 1 Litro", "Dispositivos Médicos", 6.80, 12.00, 60, 0, 120, 1200, sup_ids_t2[1]),
            ("SKU-PH23", "Mascarillas Quirúrgicas x50", "Dispositivos Médicos", 9.50, 17.50, 40, 0, 80, 800, sup_ids_t2[3]),
            ("SKU-PH24", "Algodón Hidrófilo 500g", "Dispositivos Médicos", 8.20, 14.90, 25, 0, 50, 500, sup_ids_t2[1]),
            ("SKU-PH25", "Gasa Estéril 10x10cm x10", "Dispositivos Médicos", 4.50, 8.50, 50, 0, 100, 1000, sup_ids_t2[3]),
        ]

        p_ids_t2 = []
        for p in pharma_products:
            cur.execute("""
                INSERT INTO products (sku, name, category, unit_cost, selling_price, current_stock, in_transit_stock, moq, max_storage_qty, supplier_id, tenant_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 2)
            """, p)
            p_ids_t2.append(cur.lastrowid)

        # Generar historial de ventas de 2 años (2015 a 2016)
        print("   -> Generando 18,250 registros históricos para farmacia...")
        start_date = datetime.date(2015, 1, 1)
        random.seed(42)
        sales_pharma = []
        for day_offset in range(730):
            cur_date = start_date + datetime.timedelta(days=day_offset)
            dow = cur_date.weekday()
            dom = cur_date.day
            month = cur_date.month

            is_hol = 1 if (month, dom) in [(1,1), (5,1), (7,28), (7,29), (12,25)] else 0
            is_prom = 1 if dom in (15, 30, 31) else 0

            # Farmacias venden más lunes/viernes y quincenas, picos de resfríos en invierno (junio-agosto)
            winter_boost = 1.35 if month in (6, 7, 8) else 1.0

            for pid in p_ids_t2:
                base_demand = random.randint(12, 35)
                demand = int(base_demand * winter_boost * (1.25 if is_prom else 1.0) * (0.85 if dow == 6 else 1.05))
                sales_pharma.append((
                    pid, cur_date.isoformat(), demand, random.randint(15, 50), 0, is_hol, is_prom, 2
                ))

        cur.executemany("""
            INSERT INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion, tenant_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, sales_pharma)
        conn.commit()
        print("   ✅ Tenant 2 (Farmacia & Boticas) configurado exitosamente.")

    # 6. POBLAR DATOS PARA TENANT 3: FERRETERÍA & MATERIALES ANDINA
    cur.execute("SELECT COUNT(*) as cnt FROM products WHERE tenant_id = 3")
    if cur.fetchone()["cnt"] == 0:
        print("\n🔨 Poblando catálogo, proveedores e historial para 'Ferretería & Materiales Andina'...")
        # Proveedores de ferretería
        hardware_suppliers = [
            ("Distribuidora Metalúrgica del Sur", 7, 1.2, 3),
            ("Corporación de Herramientas Industriales", 5, 0.8, 3),
            ("Químicos & Pinturas del Pacífico", 4, 0.5, 3),
            ("Materiales de Construcción San Cristóbal", 10, 2.0, 3),
        ]
        sup_ids_t3 = []
        for s in hardware_suppliers:
            cur.execute("""
                INSERT INTO suppliers (name, lead_time_days, lead_time_variance, tenant_id)
                VALUES (?, ?, ?, ?)
            """, s)
            sup_ids_t3.append(cur.lastrowid)

        # 25 SKUs de Ferretería
        hardware_products = [
            # Herramientas Eléctricas
            ("SKU-FE01", "Taladro Percutor 650W Profesional", "Herramientas Eléctricas", 165.00, 260.00, 6, 0, 10, 100, sup_ids_t3[1]),
            ("SKU-FE02", "Amoladora Angular 4 1/2 850W", "Herramientas Eléctricas", 145.00, 229.00, 5, 0, 10, 100, sup_ids_t3[1]),
            ("SKU-FE03", "Sierra Circular 7 1/4 1400W", "Herramientas Eléctricas", 220.00, 349.00, 4, 0, 8, 80, sup_ids_t3[1]),
            ("SKU-FE04", "Rotomartillo SDS Plus 800W", "Herramientas Eléctricas", 320.00, 499.00, 3, 0, 6, 60, sup_ids_t3[1]),
            # Herramientas Manuales
            ("SKU-FE05", "Martillo Carpintero 16oz Mango Fibra", "Herramientas Manuales", 24.00, 42.00, 18, 0, 30, 300, sup_ids_t3[1]),
            ("SKU-FE06", "Juego de Llaves Mixtas x12 Piezas", "Herramientas Manuales", 45.00, 78.00, 12, 0, 20, 200, sup_ids_t3[1]),
            ("SKU-FE07", "Alicate Universal 8 Pulgadas", "Herramientas Manuales", 18.50, 32.00, 22, 0, 40, 400, sup_ids_t3[1]),
            ("SKU-FE08", "Huincha Métrica 5 Metros Resistente", "Herramientas Manuales", 12.00, 21.90, 35, 0, 60, 600, sup_ids_t3[1]),
            ("SKU-FE09", "Nivel Tubular de Mano 24 Pulgadas", "Herramientas Manuales", 28.00, 48.00, 10, 0, 20, 200, sup_ids_t3[1]),
            # Pinturas y Químicos
            ("SKU-FE10", "Pintura Látex Blanco 1 Galón", "Pinturas & Acabados", 38.00, 62.00, 25, 0, 50, 500, sup_ids_t3[2]),
            ("SKU-FE11", "Esmalte Sintético Negro 1 Galón", "Pinturas & Acabados", 42.00, 68.00, 18, 0, 35, 350, sup_ids_t3[2]),
            ("SKU-FE12", "Thinner Acrílico Limpieza 1 Galón", "Pinturas & Acabados", 22.00, 36.50, 30, 0, 50, 500, sup_ids_t3[2]),
            ("SKU-FE13", "Brocha Cerda Rubia 3 Pulgadas", "Pinturas & Acabados", 6.50, 12.00, 40, 0, 80, 800, sup_ids_t3[2]),
            ("SKU-FE14", "Lija de Agua Grano 120 x50", "Pinturas & Acabados", 18.00, 32.00, 20, 0, 40, 400, sup_ids_t3[2]),
            # Construcción y Tuberías
            ("SKU-FE15", "Cemento Portland Tipo I 42.5kg", "Materiales Construcción", 26.50, 33.00, 80, 0, 150, 1500, sup_ids_t3[3]),
            ("SKU-FE16", "Tubo PVC Desagüe 2 Pulgadas x 3m", "Materiales Construcción", 16.00, 26.50, 45, 0, 90, 900, sup_ids_t3[3]),
            ("SKU-FE17", "Tubo PVC Agua Fría 1/2 Pulgada x 5m", "Materiales Construcción", 11.50, 19.00, 50, 0, 100, 1000, sup_ids_t3[3]),
            ("SKU-FE18", "Pegamento PVC Tubos 1/4 Galón", "Materiales Construcción", 28.00, 46.00, 20, 0, 40, 400, sup_ids_t3[2]),
            ("SKU-FE19", "Válvula Esférica Bronce 1/2 Pulgada", "Materiales Construcción", 19.00, 32.00, 25, 0, 45, 450, sup_ids_t3[3]),
            # Fijación y Accesorios
            ("SKU-FE20", "Disco de Corte Metal 4 1/2 x25 Uds", "Fijaciones & Corte", 48.00, 79.00, 15, 0, 30, 300, sup_ids_t3[0]),
            ("SKU-FE21", "Tornillo Autoperforante 1 Pulg x100", "Fijaciones & Corte", 14.00, 24.50, 30, 0, 60, 600, sup_ids_t3[0]),
            ("SKU-FE22", "Tarugo de Plástico con Tornillo x100", "Fijaciones & Corte", 9.50, 17.00, 40, 0, 80, 800, sup_ids_t3[0]),
            ("SKU-FE23", "Candado de Seguridad Hierro 50mm", "Fijaciones & Corte", 22.00, 38.00, 20, 0, 35, 350, sup_ids_t3[0]),
            ("SKU-FE24", "Cinta Teflón Profesional 3/4 x20 Uds", "Fijaciones & Corte", 16.00, 28.00, 35, 0, 70, 700, sup_ids_t3[3]),
            ("SKU-FE25", "Extensión Eléctrica Uso Rudo 10m", "Fijaciones & Corte", 32.00, 55.00, 12, 0, 25, 250, sup_ids_t3[1]),
        ]

        p_ids_t3 = []
        for p in hardware_products:
            cur.execute("""
                INSERT INTO products (sku, name, category, unit_cost, selling_price, current_stock, in_transit_stock, moq, max_storage_qty, supplier_id, tenant_id)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 3)
            """, p)
            p_ids_t3.append(cur.lastrowid)

        # Generar historial de ventas de 2 años (2015 a 2016)
        print("   -> Generando 18,250 registros históricos para ferretería...")
        start_date = datetime.date(2015, 1, 1)
        random.seed(99)
        sales_hardware = []
        for day_offset in range(730):
            cur_date = start_date + datetime.timedelta(days=day_offset)
            dow = cur_date.weekday()
            dom = cur_date.day
            month = cur_date.month

            is_hol = 1 if (month, dom) in [(1,1), (5,1), (7,28), (7,29), (12,25)] else 0
            is_prom = 1 if dom in (15, 30, 31) else 0

            # Ferreterías tienen alta venta los sábados por refacciones hogareñas y obras
            sat_boost = 1.45 if dow == 5 else 1.0

            for pid in p_ids_t3:
                base_demand = random.randint(3, 16)
                demand = int(base_demand * sat_boost * (1.20 if is_prom else 1.0) * (0.2 if dow == 6 else 1.0))
                sales_hardware.append((
                    pid, cur_date.isoformat(), demand, random.randint(10, 40), 0, is_hol, is_prom, 3
                ))

        cur.executemany("""
            INSERT INTO sales_history (product_id, sale_date, quantity_sold, closing_stock, is_stockout, is_holiday, is_promotion, tenant_id)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, sales_hardware)
        conn.commit()
        print("   ✅ Tenant 3 (Ferretería & Materiales Andina) configurado exitosamente.")

    conn.close()
    print("\n🎉 MIGRACIÓN MULTI-TENANT COMPLETADA EXITOSAMENTE!")
    print("=" * 65)

if __name__ == "__main__":
    migrate_database()
