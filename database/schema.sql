-- ==============================================================================
-- Schema SQL para Prototipo de Aprovisionamiento Autónomo (Proyecto de Tesis)
-- Institución: Universidad Nacional Mayor de San Marcos (UNMSM)
-- Versión: 1.1 (Con factores de calendario y bitácora de backtesting)
-- ==============================================================================

-- 1. Organizaciones / Tenants
CREATE TABLE IF NOT EXISTS organizations (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    target_service_level NUMERIC(4, 3) DEFAULT 0.950,
    autonomous_mode BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Perfiles de usuario (Desacoplado de Auth)
CREATE TABLE IF NOT EXISTS user_profiles (
    id SERIAL PRIMARY KEY,
    user_id VARCHAR(100) NOT NULL UNIQUE,
    organization_id INT REFERENCES organizations(id) ON DELETE CASCADE,
    role VARCHAR(20) CHECK (role IN ('ADMIN', 'PLANNER', 'AUDITOR')) DEFAULT 'PLANNER',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Proveedores
CREATE TABLE IF NOT EXISTS suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    lead_time_days INT NOT NULL DEFAULT 3,
    lead_time_variance NUMERIC(4, 2) DEFAULT 0.50,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 4. Catálogo de Productos (SKUs)
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    sku VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(200) NOT NULL,
    category VARCHAR(100) NOT NULL,
    unit_cost NUMERIC(10, 2) NOT NULL,
    selling_price NUMERIC(10, 2) NOT NULL,
    current_stock INT NOT NULL DEFAULT 0,
    in_transit_stock INT NOT NULL DEFAULT 0,
    moq INT NOT NULL DEFAULT 1,
    max_storage_qty INT NOT NULL DEFAULT 500,
    supplier_id INT REFERENCES suppliers(id) ON DELETE RESTRICT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Historial de Ventas (Serie Temporal con Calendario y Promociones)
CREATE TABLE IF NOT EXISTS sales_history (
    id BIGSERIAL PRIMARY KEY,
    product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    sale_date DATE NOT NULL,
    quantity_sold INT NOT NULL DEFAULT 0,
    closing_stock INT NOT NULL DEFAULT 0,
    is_stockout BOOLEAN NOT NULL DEFAULT FALSE,
    is_holiday BOOLEAN NOT NULL DEFAULT FALSE,       -- Factor calendario: Feriado nacional
    is_promotion BOOLEAN NOT NULL DEFAULT FALSE,     -- Factor comercial: Quincena / Promoción
    CONSTRAINT uq_product_sale_date UNIQUE (product_id, sale_date)
);

CREATE INDEX IF NOT EXISTS idx_sales_product_date ON sales_history(product_id, sale_date);
CREATE INDEX IF NOT EXISTS idx_sales_date ON sales_history(sale_date);

-- 6. Presupuestos por Periodo
CREATE TABLE IF NOT EXISTS budgets (
    id SERIAL PRIMARY KEY,
    organization_id INT REFERENCES organizations(id) ON DELETE CASCADE,
    period_start DATE NOT NULL,
    period_end DATE NOT NULL,
    total_budget NUMERIC(12, 2) NOT NULL,
    committed_budget NUMERIC(12, 2) DEFAULT 0.00,
    status VARCHAR(20) CHECK (status IN ('ACTIVE', 'CLOSED', 'EXHAUSTED')) DEFAULT 'ACTIVE',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Bitácora de Corridas Operativas (Procurement Runs)
CREATE TABLE IF NOT EXISTS procurement_runs (
    id SERIAL PRIMARY KEY,
    budget_id INT REFERENCES budgets(id) ON DELETE CASCADE,
    triggered_by VARCHAR(100) DEFAULT 'SYSTEM_TRIGGER',
    model_version VARCHAR(50) DEFAULT 'LightGBM-v1.0',
    solver_status VARCHAR(50) DEFAULT 'OPTIMAL',
    total_recommended_cost NUMERIC(12, 2) DEFAULT 0.00,
    execution_time_ms INT DEFAULT 0,
    metrics_json JSONB,
    status VARCHAR(20) CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED')) DEFAULT 'PROCESSING',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 8. Órdenes de Compra (Purchase Orders)
CREATE TABLE IF NOT EXISTS purchase_orders (
    id SERIAL PRIMARY KEY,
    run_id INT REFERENCES procurement_runs(id) ON DELETE CASCADE,
    supplier_id INT REFERENCES suppliers(id) ON DELETE RESTRICT,
    order_code VARCHAR(50) NOT NULL UNIQUE,
    status VARCHAR(30) CHECK (status IN ('PENDIENTE_APROBACION', 'EMITIDA', 'EN_TRANSITO', 'RECIBIDA', 'CANCELADA')) DEFAULT 'PENDIENTE_APROBACION',
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    expected_delivery_date DATE,                     -- Fecha prevista de entrega (Emisión + Lead Time)
    actual_delivery_date DATE,                       -- Fecha real en que ingresó al almacén
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 9. Detalle de Ítems de la Orden de Compra
CREATE TABLE IF NOT EXISTS purchase_order_items (
    id SERIAL PRIMARY KEY,
    order_id INT REFERENCES purchase_orders(id) ON DELETE CASCADE,
    product_id INT REFERENCES products(id) ON DELETE RESTRICT,
    predicted_demand NUMERIC(10, 2) NOT NULL,
    safety_stock NUMERIC(10, 2) NOT NULL,
    recommended_qty INT NOT NULL,
    approved_qty INT NOT NULL,
    unit_cost NUMERIC(10, 2) NOT NULL,
    subtotal NUMERIC(12, 2) NOT NULL,
    binding_constraint VARCHAR(50) DEFAULT 'OPTIMAL'
);

-- 10. Persistencia de Pruebas de Tesis: Bitácora Experimental de Backtesting
CREATE TABLE IF NOT EXISTS backtest_experiments (
    id SERIAL PRIMARY KEY,
    experiment_code VARCHAR(50) NOT NULL,            -- Ej. 'EXP-01', 'EXP-02'
    train_period_start DATE NOT NULL,
    train_period_end DATE NOT NULL,
    test_period_start DATE NOT NULL,
    test_period_end DATE NOT NULL,
    policy_type VARCHAR(50) CHECK (policy_type IN ('AUTONOMOUS_ML_MILP', 'TRADITIONAL_MIN_MAX', 'BASELINE_STATIC_ROP')),
    wmape_score NUMERIC(6, 4),                       -- Error de pronóstico (ej. 0.1850 = 18.5%)
    rmse_score NUMERIC(10, 2),                       -- Error cuadrático medio
    stockout_rate NUMERIC(6, 4),                     -- Tasa de quiebre (ej. 0.0380 = 3.8%)
    service_level_achieved NUMERIC(6, 4),            -- Nivel de servicio real (ej. 0.9650 = 96.5%)
    budget_assigned NUMERIC(12, 2),                  -- Presupuesto límite
    total_budget_spent NUMERIC(12, 2),               -- Presupuesto ejecutado
    parameters_json JSONB,                           -- Configuración y features usados
    notes TEXT,                                      -- Diagnóstico y hallazgos
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Datos iniciales base
INSERT INTO organizations (id, name, target_service_level, autonomous_mode)
VALUES (1, 'Supermercado Piloto UNMSM', 0.950, FALSE)
ON CONFLICT (id) DO NOTHING;

INSERT INTO budgets (id, organization_id, period_start, period_end, total_budget, committed_budget, status)
VALUES (1, 1, CURRENT_DATE, CURRENT_DATE + INTERVAL '30 days', 50000.00, 0.00, 'ACTIVE')
ON CONFLICT (id) DO NOTHING;
