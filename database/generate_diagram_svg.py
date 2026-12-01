import os

def generate_svg():
    svg_content = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1480 1120" width="100%" height="100%" style="background-color: #0f172a; font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;">
  <defs>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="8" stdDeviation="6" flood-color="#000000" flood-opacity="0.5"/>
    </filter>
    <marker id="arrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#38bdf8"/>
    </marker>
  </defs>

  <style>
    .tbl-bg { fill: #1e293b; stroke: #334155; stroke-width: 1.5; rx: 8; }
    .tbl-head { fill: #38bdf8; font-weight: bold; font-size: 14px; }
    .tbl-sub { fill: #94a3b8; font-size: 11px; }
    .col-pk { fill: #f59e0b; font-weight: bold; font-size: 12px; }
    .col-fk { fill: #38bdf8; font-size: 12px; }
    .col-norm { fill: #e2e8f0; font-size: 12px; }
    .col-new { fill: #10b981; font-weight: bold; font-size: 12px; }
    .col-type { fill: #64748b; font-size: 11px; text-anchor: end; }
    .line-rel { stroke: #38bdf8; stroke-width: 2; fill: none; stroke-dasharray: 4,4; marker-end: url(#arrow); opacity: 0.8; }
  </style>

  <!-- Title -->
  <text x="740" y="42" text-anchor="middle" fill="#f8fafc" font-size="22" font-weight="bold" font-family="sans-serif">DIAGRAMA DEL MODELO FÍSICO DE BASE DE DATOS (POSTGRESQL)</text>
  <text x="740" y="65" text-anchor="middle" fill="#38bdf8" font-size="13" font-family="sans-serif">Proyecto de Tesis UNMSM — Modelo Predictivo y Optimizador Presupuestal de Aprovisionamiento (v1.1)</text>

  <!-- 1. ORGANIZATIONS (x=50, y=90, w=280, h=150) -->
  <g transform="translate(50, 90)" filter="url(#shadow)">
    <rect class="tbl-bg" width="280" height="150"/>
    <rect width="280" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">organizations</text>
    <text class="tbl-sub" x="268" y="21" text-anchor="end">[Tenant/Empresa]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="268" y="55">SERIAL</text>
    <text class="col-norm" x="12" y="77">    name</text><text class="col-type" x="268" y="77">VARCHAR(150)</text>
    <text class="col-norm" x="12" y="99">    target_service_level</text><text class="col-type" x="268" y="99">NUMERIC(4,3)</text>
    <text class="col-norm" x="12" y="121">    autonomous_mode</text><text class="col-type" x="268" y="121">BOOLEAN</text>
    <text class="col-norm" x="12" y="141">    created_at</text><text class="col-type" x="268" y="141">TIMESTAMP</text>
  </g>

  <!-- 2. USER_PROFILES (x=50, y=280, w=280, h=135) -->
  <g transform="translate(50, 280)" filter="url(#shadow)">
    <rect class="tbl-bg" width="280" height="135"/>
    <rect width="280" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">user_profiles</text>
    <text class="tbl-sub" x="268" y="21" text-anchor="end">[Usuarios/Roles]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="268" y="55">SERIAL</text>
    <text class="col-norm" x="12" y="77">    user_id</text><text class="col-type" x="268" y="77">VARCHAR(100)</text>
    <text class="col-fk" x="12" y="99">FK  organization_id</text><text class="col-type" x="268" y="99">INT</text>
    <text class="col-norm" x="12" y="121">    role (ADMIN/PLANNER)</text><text class="col-type" x="268" y="121">VARCHAR(20)</text>
  </g>

  <!-- 3. BUDGETS (x=50, y=455, w=280, h=180) -->
  <g transform="translate(50, 455)" filter="url(#shadow)">
    <rect class="tbl-bg" width="280" height="180"/>
    <rect width="280" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">budgets</text>
    <text class="tbl-sub" x="268" y="21" text-anchor="end">[Restricción B]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="268" y="55">SERIAL</text>
    <text class="col-fk" x="12" y="77">FK  organization_id</text><text class="col-type" x="268" y="77">INT</text>
    <text class="col-norm" x="12" y="99">    period_start</text><text class="col-type" x="268" y="99">DATE</text>
    <text class="col-norm" x="12" y="121">    period_end</text><text class="col-type" x="268" y="121">DATE</text>
    <text class="col-norm" x="12" y="143">    total_budget (B)</text><text class="col-type" x="268" y="143">NUMERIC(12,2)</text>
    <text class="col-norm" x="12" y="165">    committed_budget</text><text class="col-type" x="268" y="165">NUMERIC(12,2)</text>
  </g>

  <!-- 4. PROCUREMENT_RUNS (x=380, y=455, w=300, h=210) -->
  <g transform="translate(380, 455)" filter="url(#shadow)">
    <rect class="tbl-bg" width="300" height="210"/>
    <rect width="300" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">procurement_runs</text>
    <text class="tbl-sub" x="288" y="21" text-anchor="end">[Bitácora Solver]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="288" y="55">SERIAL</text>
    <text class="col-fk" x="12" y="77">FK  budget_id</text><text class="col-type" x="288" y="77">INT</text>
    <text class="col-norm" x="12" y="99">    triggered_by</text><text class="col-type" x="288" y="99">VARCHAR(100)</text>
    <text class="col-norm" x="12" y="121">    model_version</text><text class="col-type" x="288" y="121">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="143">    solver_status</text><text class="col-type" x="288" y="143">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="165">    total_recommended_cost</text><text class="col-type" x="288" y="165">NUMERIC(12,2)</text>
    <text class="col-norm" x="12" y="187">    execution_time_ms</text><text class="col-type" x="288" y="187">INT</text>
  </g>

  <!-- 5. SUPPLIERS (x=730, y=90, w=280, h=145) -->
  <g transform="translate(730, 90)" filter="url(#shadow)">
    <rect class="tbl-bg" width="280" height="145"/>
    <rect width="280" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">suppliers</text>
    <text class="tbl-sub" x="268" y="21" text-anchor="end">[Proveedores]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="268" y="55">SERIAL</text>
    <text class="col-norm" x="12" y="77">    name</text><text class="col-type" x="268" y="77">VARCHAR(150)</text>
    <text class="col-norm" x="12" y="99">    lead_time_days (L)</text><text class="col-type" x="268" y="99">INT</text>
    <text class="col-norm" x="12" y="121">    lead_time_variance (s_L)</text><text class="col-type" x="268" y="121">NUMERIC(4,2)</text>
  </g>

  <!-- 6. PRODUCTS (x=380, y=90, w=300, h=310) -->
  <g transform="translate(380, 90)" filter="url(#shadow)">
    <rect class="tbl-bg" width="300" height="310"/>
    <rect width="300" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">products</text>
    <text class="tbl-sub" x="288" y="21" text-anchor="end">[Catálogo SKUs]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="288" y="55">SERIAL</text>
    <text class="col-norm" x="12" y="77">UQ  sku</text><text class="col-type" x="288" y="77">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="99">    name</text><text class="col-type" x="288" y="99">VARCHAR(200)</text>
    <text class="col-norm" x="12" y="121">    category</text><text class="col-type" x="288" y="121">VARCHAR(100)</text>
    <text class="col-norm" x="12" y="143">    unit_cost (c_i)</text><text class="col-type" x="288" y="143">NUMERIC(10,2)</text>
    <text class="col-norm" x="12" y="165">    selling_price (p_i)</text><text class="col-type" x="288" y="165">NUMERIC(10,2)</text>
    <text class="col-norm" x="12" y="187">    current_stock (I_i)</text><text class="col-type" x="288" y="187">INT</text>
    <text class="col-norm" x="12" y="209">    in_transit_stock</text><text class="col-type" x="288" y="209">INT</text>
    <text class="col-norm" x="12" y="231">    moq (MOQ_i)</text><text class="col-type" x="288" y="231">INT</text>
    <text class="col-norm" x="12" y="253">    max_storage_qty (M_i)</text><text class="col-type" x="288" y="253">INT</text>
    <text class="col-fk" x="12" y="275">FK  supplier_id</text><text class="col-type" x="288" y="275">INT</text>
  </g>

  <!-- 7. SALES_HISTORY (x=50, y=700, w=300, h=215) -->
  <g transform="translate(50, 700)" filter="url(#shadow)">
    <rect class="tbl-bg" width="300" height="215"/>
    <rect width="300" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">sales_history</text>
    <text class="tbl-sub" x="288" y="21" text-anchor="end">[Serie Temporal]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="288" y="55">BIGSERIAL</text>
    <text class="col-fk" x="12" y="77">FK  product_id</text><text class="col-type" x="288" y="77">INT</text>
    <text class="col-norm" x="12" y="99">    sale_date</text><text class="col-type" x="288" y="99">DATE</text>
    <text class="col-norm" x="12" y="121">    quantity_sold</text><text class="col-type" x="288" y="121">INT</text>
    <text class="col-norm" x="12" y="143">    closing_stock</text><text class="col-type" x="288" y="143">INT</text>
    <text class="col-norm" x="12" y="165">    is_stockout</text><text class="col-type" x="288" y="165">BOOLEAN</text>
    <text class="col-new" x="12" y="187">+   is_holiday (Feriados)</text><text class="col-type" x="288" y="187">BOOLEAN</text>
    <text class="col-new" x="12" y="205">+   is_promotion (Quincenas)</text><text class="col-type" x="288" y="205">BOOLEAN</text>
  </g>

  <!-- 8. PURCHASE_ORDERS (x=730, y=455, w=320, h=215) -->
  <g transform="translate(730, 455)" filter="url(#shadow)">
    <rect class="tbl-bg" width="320" height="215"/>
    <rect width="320" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">purchase_orders</text>
    <text class="tbl-sub" x="308" y="21" text-anchor="end">[Cabecera OC]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="308" y="55">SERIAL</text>
    <text class="col-fk" x="12" y="77">FK  run_id</text><text class="col-type" x="308" y="77">INT</text>
    <text class="col-fk" x="12" y="99">FK  supplier_id</text><text class="col-type" x="308" y="99">INT</text>
    <text class="col-norm" x="12" y="121">UQ  order_code</text><text class="col-type" x="308" y="121">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="143">    status (TRANSITO/RECIB)</text><text class="col-type" x="308" y="143">VARCHAR(30)</text>
    <text class="col-norm" x="12" y="165">    total_amount</text><text class="col-type" x="308" y="165">NUMERIC(12,2)</text>
    <text class="col-new" x="12" y="187">+   expected_delivery_date</text><text class="col-type" x="308" y="187">DATE</text>
    <text class="col-new" x="12" y="205">+   actual_delivery_date</text><text class="col-type" x="308" y="205">DATE</text>
  </g>

  <!-- 9. PURCHASE_ORDER_ITEMS (x=1110, y=430, w=310, h=250) -->
  <g transform="translate(1110, 430)" filter="url(#shadow)">
    <rect class="tbl-bg" width="310" height="250"/>
    <rect width="310" height="32" fill="#0f172a" rx="8"/>
    <text class="tbl-head" x="12" y="21">purchase_order_items</text>
    <text class="tbl-sub" x="298" y="21" text-anchor="end">[Detalle / Restricción]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="298" y="55">SERIAL</text>
    <text class="col-fk" x="12" y="77">FK  order_id</text><text class="col-type" x="298" y="77">INT</text>
    <text class="col-fk" x="12" y="99">FK  product_id</text><text class="col-type" x="298" y="99">INT</text>
    <text class="col-norm" x="12" y="121">    predicted_demand (D)</text><text class="col-type" x="298" y="121">NUMERIC(10,2)</text>
    <text class="col-norm" x="12" y="143">    safety_stock (SS)</text><text class="col-type" x="298" y="143">NUMERIC(10,2)</text>
    <text class="col-norm" x="12" y="165">    recommended_qty (q_i)</text><text class="col-type" x="298" y="165">INT</text>
    <text class="col-norm" x="12" y="187">    approved_qty</text><text class="col-type" x="298" y="187">INT</text>
    <text class="col-norm" x="12" y="209">    unit_cost</text><text class="col-type" x="298" y="209">NUMERIC(10,2)</text>
    <text class="col-norm" x="12" y="231">    binding_constraint</text><text class="col-type" x="298" y="231">VARCHAR(50)</text>
  </g>

  <!-- 10. BACKTEST_EXPERIMENTS (x=450, y=750, w=600, h=250) -->
  <g transform="translate(450, 750)" filter="url(#shadow)">
    <rect class="tbl-bg" width="600" height="250" stroke="#10b981" stroke-width="2"/>
    <rect width="600" height="32" fill="#064e3b" rx="8"/>
    <text class="tbl-head" x="12" y="21" fill="#34d399">backtest_experiments</text>
    <text class="tbl-sub" x="588" y="21" text-anchor="end" fill="#a7f3d0">[Persistencia de Resultados de Tesis]</text>
    <text class="col-pk" x="12" y="55">PK  id</text><text class="col-type" x="588" y="55">SERIAL</text>
    <text class="col-norm" x="12" y="77">    experiment_code (ej. 'EXP-01')</text><text class="col-type" x="588" y="77">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="99">    train_period_start / train_period_end</text><text class="col-type" x="588" y="99">DATE</text>
    <text class="col-norm" x="12" y="121">    test_period_start / test_period_end</text><text class="col-type" x="588" y="121">DATE</text>
    <text class="col-norm" x="12" y="143">    policy_type ('AUTONOMOUS_ML_MILP' vs 'TRADITIONAL_MIN_MAX')</text><text class="col-type" x="588" y="143">VARCHAR(50)</text>
    <text class="col-norm" x="12" y="165">    wmape_score / rmse_score</text><text class="col-type" x="588" y="165">NUMERIC(6,4)</text>
    <text class="col-norm" x="12" y="187">    stockout_rate / service_level_achieved</text><text class="col-type" x="588" y="187">NUMERIC(6,4)</text>
    <text class="col-norm" x="12" y="209">    budget_assigned / total_budget_spent</text><text class="col-type" x="588" y="209">NUMERIC(12,2)</text>
    <text class="col-norm" x="12" y="231">    parameters_json / notes</text><text class="col-type" x="588" y="231">JSONB / TEXT</text>
  </g>

  <!-- Relationships Lines -->
  <path class="line-rel" d="M 190 240 L 190 280"/>
  <path class="line-rel" d="M 190 415 L 190 455"/>
  <path class="line-rel" d="M 330 550 L 380 550"/>
  <path class="line-rel" d="M 680 550 L 730 550"/>
  <path class="line-rel" d="M 1050 550 L 1110 550"/>
  <path class="line-rel" d="M 730 150 L 680 150"/>
  <path class="line-rel" d="M 870 235 L 870 455"/>
  <path class="line-rel" d="M 380 320 L 300 320 L 300 700"/>
  <path class="line-rel" d="M 680 230 L 1260 230 L 1260 430"/>

</svg>"""
    svg_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "modelo_fisico_bd.svg")
    with open(svg_path, "w", encoding="utf-8") as f:
        f.write(svg_content)
    print(f"SVG v1.1 generado: {svg_path}")

if __name__ == "__main__":
    generate_svg()
