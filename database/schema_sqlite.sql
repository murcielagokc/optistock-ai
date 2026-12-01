-- Esquema SQLite compatible para desarrollo local rápido
-- Versión: 1.1 (Con factores de calendario y bitácora de backtesting)

CREATE TABLE IF NOT EXISTS organizations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    target_service_level REAL DEFAULT 0.950,
    autonomous_mode INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS user_profiles (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id TEXT NOT NULL UNIQUE,
    organization_id INTEGER REFERENCES organizations(id),
    role TEXT CHECK (role IN ('ADMIN', 'PLANNER', 'AUDITOR')) DEFAULT 'PLANNER',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS suppliers (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    lead_time_days INTEGER NOT NULL DEFAULT 3,
    lead_time_variance REAL DEFAULT 0.50,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    unit_cost REAL NOT NULL,
    selling_price REAL NOT NULL,
    current_stock INTEGER NOT NULL DEFAULT 0,
    in_transit_stock INTEGER NOT NULL DEFAULT 0,
    moq INTEGER NOT NULL DEFAULT 1,
    max_storage_qty INTEGER NOT NULL DEFAULT 500,
    supplier_id INTEGER REFERENCES suppliers(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sales_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id),
    sale_date TEXT NOT NULL,
    quantity_sold INTEGER NOT NULL DEFAULT 0,
    closing_stock INTEGER NOT NULL DEFAULT 0,
    is_stockout INTEGER NOT NULL DEFAULT 0,
    is_holiday INTEGER NOT NULL DEFAULT 0,
    is_promotion INTEGER NOT NULL DEFAULT 0,
    UNIQUE (product_id, sale_date)
);

CREATE INDEX IF NOT EXISTS idx_sales_product_date ON sales_history(product_id, sale_date);

CREATE TABLE IF NOT EXISTS budgets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    organization_id INTEGER REFERENCES organizations(id),
    period_start TEXT NOT NULL,
    period_end TEXT NOT NULL,
    total_budget REAL NOT NULL,
    committed_budget REAL DEFAULT 0.00,
    status TEXT CHECK (status IN ('ACTIVE', 'CLOSED', 'EXHAUSTED')) DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS procurement_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    budget_id INTEGER REFERENCES budgets(id),
    triggered_by TEXT DEFAULT 'SYSTEM_TRIGGER',
    model_version TEXT DEFAULT 'LightGBM-v1.0',
    solver_status TEXT DEFAULT 'OPTIMAL',
    total_recommended_cost REAL DEFAULT 0.00,
    execution_time_ms INTEGER DEFAULT 0,
    metrics_json TEXT,
    status TEXT CHECK (status IN ('PROCESSING', 'COMPLETED', 'FAILED')) DEFAULT 'PROCESSING',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER REFERENCES procurement_runs(id),
    supplier_id INTEGER REFERENCES suppliers(id),
    order_code TEXT NOT NULL UNIQUE,
    status TEXT CHECK (status IN ('PENDIENTE_APROBACION', 'EMITIDA', 'EN_TRANSITO', 'RECIBIDA', 'CANCELADA')) DEFAULT 'PENDIENTE_APROBACION',
    total_amount REAL NOT NULL DEFAULT 0.00,
    expected_delivery_date TEXT,
    actual_delivery_date TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER REFERENCES purchase_orders(id),
    product_id INTEGER REFERENCES products(id),
    predicted_demand REAL NOT NULL,
    safety_stock REAL NOT NULL,
    recommended_qty INTEGER NOT NULL,
    approved_qty INTEGER NOT NULL,
    unit_cost REAL NOT NULL,
    subtotal REAL NOT NULL,
    binding_constraint TEXT DEFAULT 'OPTIMAL'
);

CREATE TABLE IF NOT EXISTS backtest_experiments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    experiment_code TEXT NOT NULL,
    train_period_start TEXT NOT NULL,
    train_period_end TEXT NOT NULL,
    test_period_start TEXT NOT NULL,
    test_period_end TEXT NOT NULL,
    policy_type TEXT CHECK (policy_type IN ('AUTONOMOUS_ML_MILP', 'TRADITIONAL_MIN_MAX', 'BASELINE_STATIC_ROP')),
    wmape_score REAL,
    rmse_score REAL,
    stockout_rate REAL,
    service_level_achieved REAL,
    budget_assigned REAL,
    total_budget_spent REAL,
    parameters_json TEXT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO organizations (id, name, target_service_level, autonomous_mode)
VALUES (1, 'Supermercado Piloto UNMSM', 0.950, 0);

INSERT OR IGNORE INTO budgets (id, organization_id, period_start, period_end, total_budget, committed_budget, status)
VALUES (1, 1, date('now'), date('now', '+30 days'), 50000.00, 0.00, 'ACTIVE');
