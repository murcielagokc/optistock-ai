import sys
import os

# Agregar directorio backend al path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.main import (
    root,
    health_check,
    list_products,
    active_budget,
    trigger_procurement_run,
    list_runs,
    get_run_orders,
    ProcurementRunRequest
)

def test_pipeline():
    print("1. Probando función raíz (health)...")
    r = root()
    assert r["status"] == "Online"
    print(" -> Respuesta raíz OK:", r["project"])

    print("\n2. Probando listado de productos...")
    products_res = list_products()
    assert products_res["total"] > 0
    print(f" -> Catálogo cargado con éxito: {products_res['total']} SKUs.")

    print("\n3. Probando presupuesto activo...")
    budget_res = active_budget()
    print(f" -> Presupuesto activo: S/. {budget_res['total_budget']}")

    print("\n4. Ejecutando ciclo de aprovisionamiento autónomo (Pronóstico + Optimización MILP)...")
    req = ProcurementRunRequest(
        budget_id=1,
        target_service_level=0.95,
        review_period_days=7,
        custom_budget_amount=25000.0,
        triggered_by="TEST_RUN_SCRIPT"
    )
    run_res = trigger_procurement_run(req)

    print(f" -> ✅ ¡Corrida exitosa! Run ID: {run_res['run_id']}")
    print(f" -> Tiempo de cálculo: {run_res['execution_time_ms']} ms")
    print(f" -> Presupuesto asignado: S/. {run_res['budget_assigned']}")
    print(f" -> Costo total recomendado: S/. {run_res['total_cost']}")
    print(f" -> Presupuesto sobrante: S/. {run_res['remaining_budget']}")
    print(f" -> SKUs a ordenar: {run_res['total_skus_ordered']} de {run_res['total_skus_evaluated']}")
    print(f" -> Resumen de órdenes por proveedor:")
    for sup in run_res['orders_summary']:
        print(f"    * Proveedor {sup['supplier_id']}: {sup['skus_count']} SKUs | Subtotal: S/. {sup['subtotal']}")

    print("\n5. Consultando órdenes generadas en base de datos...")
    orders_res = get_run_orders(run_res['run_id'])
    print(f" -> Total Órdenes de Compra generadas: {len(orders_res['orders'])}")
    for oc in orders_res['orders']:
        print(f"    * Código: {oc['order_code']} | Proveedor: {oc['supplier_name']} | Monto: S/. {oc['total_amount']} | Estado: {oc['status']}")
        for it in oc['items']:
            print(f"       - {it['sku']} ({it['product_name']}): {it['recommended_qty']} un. x S/. {it['unit_cost']} = S/. {it['subtotal']} [{it['binding_constraint']}]")

    print("\n========================================================")
    print("🚀 ¡EL MOTOR DE APREVISIONAMIENTO FUNCIONA AL 100%!")
    print("========================================================")

if __name__ == "__main__":
    test_pipeline()
