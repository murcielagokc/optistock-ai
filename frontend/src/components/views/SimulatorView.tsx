"use client";

import React, { useState, useEffect } from "react";
import {
  Sliders,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Package,
  Layers,
  Database,
  Send,
  Loader2,
  TrendingUp,
} from "lucide-react";
import { runProcurement } from "@/lib/api";

interface SimulatorViewProps {
  tenantId?: number;
  tenantName?: string;
}

export default function SimulatorView({ tenantId = 1, tenantName }: SimulatorViewProps) {
  const getDefaultBudget = (id: number) => {
    if (id === 2) return 20000;
    if (id === 3) return 35000;
    return 25000;
  };

  const [budget, setBudget] = useState(getDefaultBudget(tenantId));
  const [serviceLevel, setServiceLevel] = useState(0.99);
  const [reviewPeriod, setReviewPeriod] = useState(14);
  const [isSimulating, setIsSimulating] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);
  const [commitSuccess, setCommitSuccess] = useState<string | null>(null);
  const [expandedSupplierId, setExpandedSupplierId] = useState<number | null>(null);

  // Al cambiar de tenant/rubro, reajustar presupuesto inicial
  useEffect(() => {
    setBudget(getDefaultBudget(tenantId));
  }, [tenantId]);

  const [result, setResult] = useState<any>({
    run_id: null,
    is_simulation: true,
    execution_time_ms: 120,
    budget_assigned: 25000.0,
    total_cost: 24839.07,
    remaining_budget: 160.93,
    solver_status: "OPTIMAL",
    total_skus_ordered: 7,
    total_skus_evaluated: 50,
    orders_summary: [
      {
        supplier_id: 5,
        supplier_name: "Cuidado & Bienestar S.A.C.",
        lead_time: 4,
        skus_count: 1,
        subtotal: 8937.98,
        items: [
          { sku: "SKU-0039", name: "Cepillo Dental Suave", category: "Cuidado Personal", recommended_qty: 547, unit_cost: 16.34, subtotal: 8937.98 },
        ],
      },
      {
        supplier_id: 2,
        supplier_name: "Lácteos y Derivados Andinos",
        lead_time: 2,
        skus_count: 2,
        subtotal: 7637.37,
        items: [
          { sku: "SKU-0014", name: "Queso Fresco 500g", category: "Lácteos y Huevos", recommended_qty: 623, unit_cost: 10.47, subtotal: 6522.81 },
          { sku: "SKU-0016", name: "Huevos Pardos x15", category: "Lácteos y Huevos", recommended_qty: 258, unit_cost: 4.32, subtotal: 1114.56 },
        ],
      },
      {
        supplier_id: 6,
        supplier_name: "Snacks & Confitería del Perú",
        lead_time: 3,
        skus_count: 2,
        subtotal: 5691.17,
        items: [
          { sku: "SKU-0050", name: "Maní Tostado Salado 100g", category: "Snacks y Golosinas", recommended_qty: 663, unit_cost: 5.44, subtotal: 3606.72 },
          { sku: "SKU-0047", name: "Caramelos Surtidos 150g", category: "Snacks y Golosinas", recommended_qty: 235, unit_cost: 8.87, subtotal: 2084.45 },
        ],
      },
      {
        supplier_id: 1,
        supplier_name: "Distribuidora Nacional de Abarrotes",
        lead_time: 3,
        skus_count: 1,
        subtotal: 1625.03,
        items: [
          { sku: "SKU-0005", name: "Harina de Trigo 1kg", category: "Abarrotes", recommended_qty: 187, unit_cost: 8.69, subtotal: 1625.03 },
        ],
      },
      {
        supplier_id: 4,
        supplier_name: "Industrias de Limpieza Global",
        lead_time: 5,
        skus_count: 1,
        subtotal: 947.52,
        items: [
          { sku: "SKU-0027", name: "Detergente en Polvo 1kg", category: "Limpieza y Hogar", recommended_qty: 282, unit_cost: 3.36, subtotal: 947.52 },
        ],
      },
    ],
  });

  const handleSimulate = async (commit: boolean = false, targetBudget: number = budget, targetSL: number = serviceLevel, targetRP: number = reviewPeriod) => {
    if (commit) {
      setIsCommitting(true);
    } else {
      setIsSimulating(true);
    }
    setCommitSuccess(null);

    try {
      const data = await runProcurement(targetBudget, targetSL, targetRP, undefined, undefined, !commit, tenantId);
      if (data && data.orders_summary) {
        setResult(data);
        if (commit && data.run_id) {
          setCommitSuccess(`¡Órdenes emitidas con éxito! Registradas con Run ID #${data.run_id} en PostgreSQL Fedora.`);
        }
      }
    } catch (e) {
      console.error("Error en optimización:", e);
    } finally {
      setIsSimulating(false);
      setIsCommitting(false);
    }
  };

  // Recálculo automático y reactivo con debounce de 350ms al mover slider o cambiar opciones/tenant
  useEffect(() => {
    const timer = setTimeout(() => {
      handleSimulate(false, budget, serviceLevel, reviewPeriod);
    }, 350);
    return () => clearTimeout(timer);
  }, [budget, serviceLevel, reviewPeriod, tenantId]);

  const totalCost = Number(result?.total_cost || 0);
  const budgetAssigned = budget;
  const budgetUsagePercent = budgetAssigned > 0 ? Math.min(100, (totalCost / budgetAssigned) * 100).toFixed(1) : "0.0";
  const remainingBudget = Number(result?.remaining_budget ?? Math.max(0, budgetAssigned - totalCost));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Simulador Presupuestal & Motor MILP
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Ajusta restricciones financieras y operativas para observar cómo el solver matemático (Google OR-Tools) asigna el capital minimizando el quiebre de stock
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>Motor Activo: OR-Tools MILP + LightGBM Jerárquico</span>
        </div>
      </div>

      {commitSuccess && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{commitSuccess}</span>
          </div>
          <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-full">
            Persistido en BD
          </span>
        </div>
      )}

      {/* Simulator Control Card + Live Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Controls (5 cols) */}
        <div className="lg:col-span-5 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-neutral-900" />
              <h3 className="font-bold text-sm text-neutral-900">Parámetros del Ciclo de Compra</h3>
            </div>
            <span className="text-[11px] font-semibold text-neutral-400">Sandbox Interactivo</span>
          </div>

          {/* Budget Slider */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-neutral-500">Presupuesto Asignado (B):</span>
              <span className="text-neutral-900 font-extrabold text-sm">
                S/. {budget.toLocaleString("es-PE")}
              </span>
            </div>
            <input
              type="range"
              min={5000}
              max={80000}
              step={1000}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-neutral-900 cursor-pointer h-2 bg-neutral-100 rounded-lg appearance-none"
            />
            <div className="flex justify-between text-[10px] text-neutral-400">
              <span>S/. 5,000</span>
              <span>S/. 40,000</span>
              <span>S/. 80,000</span>
            </div>
          </div>

          {/* Service Level Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-500 block">
                Nivel de Servicio Objetivo (Zα):
              </label>
              <span className="text-[11px] font-bold text-neutral-700">Fill Rate {(serviceLevel * 100).toFixed(0)}%</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[
                { val: 0.90, label: "90%" },
                { val: 0.95, label: "95%" },
                { val: 0.98, label: "98%" },
                { val: 0.99, label: "99%" },
              ].map((sl) => (
                <button
                  key={sl.val}
                  type="button"
                  onClick={() => setServiceLevel(sl.val)}
                  className={`py-2 text-xs font-bold rounded-2xl border transition-all cursor-pointer ${
                    serviceLevel === sl.val
                      ? "bg-neutral-800 text-white border-neutral-800 shadow-sm"
                      : "bg-white text-neutral-600 border-neutral-200/60 hover:bg-neutral-50"
                  }`}
                >
                  {sl.label}
                </button>
              ))}
            </div>
          </div>

          {/* Review Period Selector */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-neutral-500 block">
                Periodo de Revisión (Horizonte R):
              </label>
              <span className="text-[11px] font-bold text-neutral-700">{reviewPeriod} días</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { val: 7, label: "7 días" },
                { val: 14, label: "14 días" },
                { val: 28, label: "28 días" },
              ].map((rp) => (
                <button
                  key={rp.val}
                  type="button"
                  onClick={() => setReviewPeriod(rp.val)}
                  className={`py-2 text-xs font-bold rounded-2xl border transition-all cursor-pointer ${
                    reviewPeriod === rp.val
                      ? "bg-neutral-800 text-white border-neutral-800 shadow-sm"
                      : "bg-white text-neutral-600 border-neutral-200/60 hover:bg-neutral-50"
                  }`}
                >
                  {rp.label}
                </button>
              ))}
            </div>
          </div>

          {/* Trigger buttons */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={() => handleSimulate(false)}
              disabled={isSimulating || isCommitting}
              className="w-full py-3 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isSimulating ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Calculando con OR-Tools (MILP)...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>Ejecutar Optimización MILP (Simulación)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSimulate(true)}
              disabled={isSimulating || isCommitting}
              className="w-full py-2.5 rounded-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs border border-emerald-200 transition-all active:scale-98 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isCommitting ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
                  <span>Emitiendo órdenes a PostgreSQL...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Emitir Órdenes Oficiales a Base de Datos</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Diagnostic Results (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Quick Metrics of solver run */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-neutral-400 block">Estado del Solver</span>
                {isSimulating && <Loader2 className="w-3 h-3 animate-spin text-neutral-500" />}
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                <span className="text-base font-bold text-neutral-900">{isSimulating ? "CALCULANDO..." : (result?.solver_status || "OPTIMAL")}</span>
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 block font-mono">
                Latencia: {result?.execution_time_ms || 120} ms
              </span>
            </div>

            <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <span className="text-[11px] font-semibold text-neutral-400 block">Eficiencia Presupuestal</span>
              <div className="text-base font-bold text-neutral-900 mt-1">
                {budgetUsagePercent}%
              </div>
              <span className="text-[10px] text-emerald-600 font-semibold mt-1 block">
                Saldo: S/. {remainingBudget.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </div>

            <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
              <span className="text-[11px] font-semibold text-neutral-400 block">SKUs Seleccionados</span>
              <div className="text-base font-bold text-neutral-900 mt-1">
                {result?.total_skus_ordered || 0} / {result?.total_skus_evaluated || 50}
              </div>
              <span className="text-[10px] text-neutral-400 mt-1 block">
                {result?.orders_summary?.length || 0} proveedores asignados
              </span>
            </div>
          </div>

          {/* Orders Generated Table with Interactive Accordion */}
          <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4 relative overflow-x-auto">
            {isSimulating && (
              <div className="absolute inset-0 bg-white/70 backdrop-blur-[1px] flex items-center justify-center z-10 rounded-[24px] transition-all">
                <div className="flex items-center gap-2 bg-neutral-900 text-white text-xs px-4 py-2 rounded-full shadow-lg font-semibold">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
                  <span>Optimizando con Google OR-Tools (MILP)...</span>
                </div>
              </div>
            )}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-neutral-100">
              <div>
                <h3 className="font-bold text-sm text-neutral-900">
                  Plan de Órdenes Resultante del Solver
                </h3>
                <p className="text-[11px] text-neutral-400">
                  Haz clic en cualquier fila para inspeccionar los SKUs específicos asignados
                </p>
              </div>
              <span className="text-xs text-neutral-500">
                Gasto Total: <strong className="text-neutral-900 font-extrabold text-sm">S/. {totalCost.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-100 text-[10px] font-semibold text-neutral-400 uppercase">
                    <th className="pb-2.5 px-3">Proveedor</th>
                    <th className="pb-2.5 px-3 text-center">SKUs Asignados</th>
                    <th className="pb-2.5 px-3 text-center">Lead Time</th>
                    <th className="pb-2.5 px-3 text-right">Inversión Comprometida</th>
                    <th className="pb-2.5 px-3 text-right">% Presupuesto</th>
                    <th className="pb-2.5 px-3 text-center">Detalle</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-50">
                  {result?.orders_summary?.map((os: any) => {
                    const ratio = totalCost > 0 ? ((os.subtotal / totalCost) * 100).toFixed(1) : "0.0";
                    const isExpanded = expandedSupplierId === os.supplier_id;

                    return (
                      <React.Fragment key={os.supplier_id}>
                        <tr
                          onClick={() => setExpandedSupplierId(isExpanded ? null : os.supplier_id)}
                          className="hover:bg-neutral-50/80 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-3 font-semibold text-neutral-900">
                            <div className="flex items-center gap-2">
                              <span>{os.supplier_name}</span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-neutral-700">
                            {os.skus_count} SKUs
                          </td>
                          <td className="py-3 px-3 text-center text-neutral-500">
                            {os.lead_time} días
                          </td>
                          <td className="py-3 px-3 text-right font-extrabold text-neutral-900">
                            S/. {Number(os.subtotal).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                          </td>
                          <td className="py-3 px-3 text-right font-semibold text-neutral-600">
                            {ratio}%
                          </td>
                          <td className="py-3 px-3 text-center text-neutral-400">
                            {isExpanded ? <ChevronUp className="w-3.5 h-3.5 inline" /> : <ChevronDown className="w-3.5 h-3.5 inline" />}
                          </td>
                        </tr>

                        {/* Accordion with exact SKU items */}
                        {isExpanded && os.items && (
                          <tr className="bg-neutral-50/50">
                            <td colSpan={6} className="p-3">
                              <div className="bg-white rounded-xl p-3 border border-neutral-200/70 shadow-xs space-y-2">
                                <div className="text-[11px] font-bold text-neutral-700 flex items-center gap-1.5 pb-1 border-b border-neutral-100">
                                  <Package className="w-3.5 h-3.5 text-neutral-500" />
                                  <span>SKUs recomendados por OR-Tools para {os.supplier_name}:</span>
                                </div>
                                <div className="divide-y divide-neutral-100">
                                  {os.items.map((item: any) => (
                                    <div key={item.sku} className="py-2 flex items-center justify-between text-[11px]">
                                      <div className="flex items-center gap-2">
                                        <span className="font-mono font-bold text-neutral-800">{item.sku}</span>
                                        <span className="text-neutral-600">{item.name}</span>
                                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-neutral-100 text-neutral-500 font-medium">
                                          {item.category}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-4">
                                        <span className="text-neutral-500">
                                          Cant: <strong className="text-neutral-900">{item.recommended_qty} uds</strong>
                                        </span>
                                        <span className="text-neutral-500">
                                          C/U: S/. {Number(item.unit_cost).toFixed(2)}
                                        </span>
                                        <span className="font-bold text-neutral-900">
                                          Subtotal: S/. {Number(item.subtotal).toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                                        </span>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
