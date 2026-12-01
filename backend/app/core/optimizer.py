import math
from typing import List, Dict, Any

try:
    from ortools.linear_solver import pywraplp  # type: ignore[import-not-found]
    HAS_ORTOOLS = True
except ImportError:
    pywraplp = None  # type: ignore[assignment]
    HAS_ORTOOLS = False

def solve_procurement_milp(
    products: List[Dict[str, Any]],
    forecasts: Dict[int, Dict[str, Any]],
    budget: float
) -> Dict[str, Any]:
    """
    Resuelve el problema de optimización MILP para asignación de presupuesto (Sección 6 de la tesis)
    usando Google OR-Tools (o solver heurístico equivalente en caso de fallback).
    """
    if HAS_ORTOOLS and pywraplp is not None:
        return _solve_with_ortools(products, forecasts, budget)
    else:
        return _solve_with_heuristic(products, forecasts, budget)

def _solve_with_ortools(products: List[Dict[str, Any]], forecasts: Dict[int, Dict[str, Any]], budget: float) -> Dict[str, Any]:
    if pywraplp is None:
        return _solve_with_heuristic(products, forecasts, budget)
    solver = pywraplp.Solver.CreateSolver("SCIP")
    if not solver:
        # Fallback a GLOP/CBC
        solver = pywraplp.Solver.CreateSolver("CBC")
    if not solver:
        return _solve_with_heuristic(products, forecasts, budget)

    n = len(products)
    q_vars = {}
    y_vars = {}
    u_vars = {}

    # Presupuesto total
    budget_constraint = solver.RowConstraint(0, budget, "BudgetConstraint")

    for p in products:
        pid = p["id"]
        c_i = float(p["unit_cost"])
        price = float(p["selling_price"])
        moq = int(p.get("moq", 1))
        max_storage = int(p.get("max_storage_qty", 500))
        current_inv = int(p.get("current_stock", 0)) + int(p.get("in_transit_stock", 0))

        fc = forecasts.get(pid, {})
        target = float(fc.get("target_level", 0))
        
        # Penalización p_i: margen comercial protegido + factor de criticidad
        penalty = max(1.0, (price - c_i) * 1.5)

        # Variables:
        # q_i: unidades a ordenar (entero)
        q_vars[pid] = solver.IntVar(0, max_storage, f"q_{pid}")
        # y_i: binaria de activación de orden
        y_vars[pid] = solver.BoolVar(f"y_{pid}")
        # u_i: quiebre proyectado (unidades insatisfechas)
        u_vars[pid] = solver.NumVar(0, solver.infinity(), f"u_{pid}")

        # Restricción 1: Balance de inventario ( I_i + q_i + u_i >= target )
        # -> q_i + u_i >= target - I_i
        deficit = target - current_inv
        if deficit > 0:
            inv_constraint = solver.RowConstraint(deficit, solver.infinity(), f"Balance_{pid}")
            inv_constraint.SetCoefficient(q_vars[pid], 1.0)
            inv_constraint.SetCoefficient(u_vars[pid], 1.0)
        else:
            # No hay déficit proyectado
            pass

        # Restricción 2: MOQ y cota superior
        # q_i - moq * y_i >= 0
        moq_c = solver.RowConstraint(0, solver.infinity(), f"MOQ_min_{pid}")
        moq_c.SetCoefficient(q_vars[pid], 1.0)
        moq_c.SetCoefficient(y_vars[pid], -moq)

        # q_i - max_storage * y_i <= 0
        max_c = solver.RowConstraint(-solver.infinity(), 0, f"MOQ_max_{pid}")
        max_c.SetCoefficient(q_vars[pid], 1.0)
        max_c.SetCoefficient(y_vars[pid], -max_storage)

        # Coeficiente en la restricción presupuestal
        budget_constraint.SetCoefficient(q_vars[pid], c_i)

    # Función objetivo: Minimizar la suma de penalizaciones por quiebre (sum p_i * u_i)
    objective = solver.Objective()
    for p in products:
        pid = p["id"]
        c_i = float(p["unit_cost"])
        price = float(p["selling_price"])
        penalty = max(1.0, (price - c_i) * 1.5)
        objective.SetCoefficient(u_vars[pid], penalty)
    objective.SetMinimization()

    solver.SetTimeLimit(5000)
    status = solver.Solve()

    is_optimal = status in (pywraplp.Solver.OPTIMAL, pywraplp.Solver.FEASIBLE)
    solver_status_text = "OPTIMAL" if status == pywraplp.Solver.OPTIMAL else ("FEASIBLE" if status == pywraplp.Solver.FEASIBLE else "INFEASIBLE")

    results = []
    total_cost = 0.0

    for p in products:
        pid = p["id"]
        current_inv = int(p.get("current_stock", 0)) + int(p.get("in_transit_stock", 0))
        fc = forecasts.get(pid, {})
        target = float(fc.get("target_level", 0))
        c_i = float(p["unit_cost"])
        moq = int(p.get("moq", 1))

        recommended_qty = int(round(q_vars[pid].solution_value())) if is_optimal else 0
        subtotal = round(recommended_qty * c_i, 2)
        total_cost += subtotal

        # Explicabilidad de la restricción activa
        needed = max(0, int(math.ceil(target - current_inv)))
        if recommended_qty == 0:
            if needed == 0:
                binding = "NO_ORDER_NEEDED"
            else:
                binding = "BUDGET_CAPPED"
        elif recommended_qty == moq and needed < moq:
            binding = "MOQ_ADJUSTED"
        elif recommended_qty < needed:
            binding = "BUDGET_CAPPED"
        else:
            binding = "OPTIMAL"

        results.append({
            "product_id": pid,
            "sku": p["sku"],
            "name": p["name"],
            "supplier_id": p["supplier_id"],
            "unit_cost": c_i,
            "current_stock": current_inv,
            "predicted_demand": fc.get("predicted_demand", 0),
            "safety_stock": fc.get("safety_stock", 0),
            "target_level": target,
            "recommended_qty": recommended_qty,
            "subtotal": subtotal,
            "binding_constraint": binding
        })

    return {
        "status": solver_status_text,
        "solver": "Google OR-Tools (SCIP/CBC)",
        "total_budget": budget,
        "total_cost": round(total_cost, 2),
        "remaining_budget": round(budget - total_cost, 2),
        "items": results
    }

def _solve_with_heuristic(products: List[Dict[str, Any]], forecasts: Dict[int, Dict[str, Any]], budget: float) -> Dict[str, Any]:
    """
    Algoritmo voraz (Greedy heuristic) por ratio de eficiencia (Margen protegido / Costo unitario)
    utilizado como fallback cuando OR-Tools no está en el ambiente local.
    """
    candidates = []
    for p in products:
        pid = p["id"]
        c_i = float(p["unit_cost"])
        price = float(p["selling_price"])
        current_inv = int(p.get("current_stock", 0)) + int(p.get("in_transit_stock", 0))
        fc = forecasts.get(pid, {})
        target = float(fc.get("target_level", 0))
        moq = int(p.get("moq", 1))

        needed = max(0, int(math.ceil(target - current_inv)))
        if needed > 0:
            order_qty = max(moq, needed)
            roi = (price - c_i) / max(0.01, c_i)
            candidates.append({
                "product": p,
                "needed": needed,
                "order_qty": order_qty,
                "roi": roi,
                "c_i": c_i,
                "target": target,
                "current_inv": current_inv
            })

    # Ordenar por mayor rentabilidad/urgencia
    candidates.sort(key=lambda x: x["roi"], reverse=True)

    rem_budget = budget
    results = []
    total_cost = 0.0

    ordered_pids = set()
    for c in candidates:
        p = c["product"]
        pid = p["id"]
        cost = c["order_qty"] * c["c_i"]
        if cost <= rem_budget:
            qty = c["order_qty"]
            rem_budget -= cost
            total_cost += cost
            binding = "MOQ_ADJUSTED" if qty == p["moq"] and c["needed"] < p["moq"] else "OPTIMAL"
            ordered_pids.add(pid)
            results.append({
                "product_id": pid,
                "sku": p["sku"],
                "name": p["name"],
                "supplier_id": p["supplier_id"],
                "unit_cost": c["c_i"],
                "current_stock": c["current_inv"],
                "predicted_demand": forecasts.get(pid, {}).get("predicted_demand", 0),
                "safety_stock": forecasts.get(pid, {}).get("safety_stock", 0),
                "target_level": c["target"],
                "recommended_qty": qty,
                "subtotal": round(cost, 2),
                "binding_constraint": binding
            })

    # Agregar productos que no requirieron orden o quedaron sin presupuesto
    for p in products:
        pid = p["id"]
        if pid not in ordered_pids:
            current_inv = int(p.get("current_stock", 0)) + int(p.get("in_transit_stock", 0))
            fc = forecasts.get(pid, {})
            target = float(fc.get("target_level", 0))
            needed = max(0, int(math.ceil(target - current_inv)))
            binding = "NO_ORDER_NEEDED" if needed == 0 else "BUDGET_CAPPED"
            results.append({
                "product_id": pid,
                "sku": p["sku"],
                "name": p["name"],
                "supplier_id": p["supplier_id"],
                "unit_cost": float(p["unit_cost"]),
                "current_stock": current_inv,
                "predicted_demand": fc.get("predicted_demand", 0),
                "safety_stock": fc.get("safety_stock", 0),
                "target_level": target,
                "recommended_qty": 0,
                "subtotal": 0.0,
                "binding_constraint": binding
            })

    return {
        "status": "OPTIMAL_HEURISTIC",
        "solver": "Greedy ROI Priority (Fallback)",
        "total_budget": budget,
        "total_cost": round(total_cost, 2),
        "remaining_budget": round(rem_budget, 2),
        "items": results
    }
