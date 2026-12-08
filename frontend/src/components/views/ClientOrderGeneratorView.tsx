"use client";

import React, { useState, useEffect } from "react";
import {
  Calendar,
  DollarSign,
  Sparkles,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Send,
  Loader2,
  ShieldCheck,
  Clock,
  Package,
  ArrowRight,
  Cpu,
} from "lucide-react";
import { runProcurement, PurchaseOrder } from "@/lib/api";

interface ClientOrderGeneratorViewProps {
  tenantId: number;
  tenantName: string;
  defaultBudget: number;
  recentOrders: PurchaseOrder[];
  onOrderCreated: () => Promise<void>;
  onNavigateToHistory: () => void;
}

export default function ClientOrderGeneratorView({
  tenantId,
  tenantName,
  defaultBudget,
  recentOrders,
  onOrderCreated,
  onNavigateToHistory,
}: ClientOrderGeneratorViewProps) {
  const todayStr = new Date().toISOString().split("T")[0];

  const [budget, setBudget] = useState<number>(Math.round(defaultBudget * 0.6));
  const [startDate, setStartDate] = useState<string>(todayStr);
  const [horizonDays, setHorizonDays] = useState<number>(14);
  const [serviceLevel, setServiceLevel] = useState<number>(0.95);
  const [orderLabel, setOrderLabel] = useState<string>("Reposición Quincenal");

  const [isCalculating, setIsCalculating] = useState(false);
  const [isEmitting, setIsEmitting] = useState(false);
  const [proposal, setProposal] = useState<any | null>(null);
  const [expandedSupplierId, setExpandedSupplierId] = useState<number | null>(null);
  const [emittedNotice, setEmittedNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setBudget(Math.round(defaultBudget * 0.6));
    setProposal(null);
    setEmittedNotice(null);
  }, [tenantId, defaultBudget]);

  // Calcular propuesta (sin emitir aún a BD)
  const handleCalculateProposal = async () => {
    if (!budget || budget < 1000) {
      setErrorMsg("Ingresa un presupuesto válido (mínimo S/. 1,000).");
      return;
    }
    setIsCalculating(true);
    setErrorMsg(null);
    setEmittedNotice(null);

    try {
      const data = await runProcurement(
        budget,
        serviceLevel,
        horizonDays,
        startDate,
        orderLabel,
        true,
        tenantId
      );
      setProposal(data);
      if (data?.orders_summary?.length > 0) {
        setExpandedSupplierId(data.orders_summary[0].supplier_id);
      }
    } catch (e) {
      setErrorMsg("No se pudo conectar con el motor de optimización. Intenta nuevamente.");
    } finally {
      setIsCalculating(false);
    }
  };

  // Emitir orden oficial y guardar en historial del cliente
  const handleEmitOfficialOrder = async () => {
    setIsEmitting(true);
    setErrorMsg(null);
    try {
      const data = await runProcurement(
        budget,
        serviceLevel,
        horizonDays,
        startDate,
        orderLabel,
        false,
        tenantId
      );
      setProposal(data);
      await onOrderCreated();
      setEmittedNotice(
        `¡Orden "${orderLabel}" generada y guardada en tu historial! (Run #${data.run_id || "OK"} — S/. ${Number(data.total_cost || 0).toLocaleString("es-PE", { minimumFractionDigits: 2 })})`
      );
    } catch (e) {
      setErrorMsg("Error al registrar la orden oficial en base de datos.");
    } finally {
      setIsEmitting(false);
    }
  };

  const budgetPresets = [10000, 20000, 35000, 50000];
  const periodPresets = [
    { days: 7, label: "7 días", desc: "Semanal", name: "Reposición Semanal" },
    { days: 14, label: "14 días", desc: "Quincenal", name: "Reposición Quincenal" },
    { days: 30, label: "30 días", desc: "Mensual", name: "Reposición Mensual" },
  ];

  const totalCost = Number(proposal?.total_cost || 0);
  const remaining = Number(proposal?.remaining_budget ?? Math.max(0, budget - totalCost));
  const usagePct = budget > 0 ? Math.min(100, (totalCost / budget) * 100).toFixed(1) : "0.0";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Generar Orden de Compra Inteligente
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Define tu presupuesto disponible y el periodo de abastecimiento para <strong className="text-neutral-700">{tenantName}</strong>. El motor calculará las cantidades óptimas por proveedor.
          </p>
        </div>
        {proposal?.model_version && (
          <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200 self-start">
            <Cpu className="w-3.5 h-3.5" />
            <span>Algoritmo activo: {proposal.model_version}</span>
          </div>
        )}
      </div>

      {/* Notices */}
      {emittedNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{emittedNotice}</span>
          </div>
          <button
            onClick={onNavigateToHistory}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer self-start sm:self-auto"
          >
            <span>Ver en Historial</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* Main 2-column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* LEFT: Client Inputs (5 cols) */}
        <div className="lg:col-span-5 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-5">
          <div className="pb-3 border-b border-neutral-100">
            <h3 className="font-bold text-sm text-neutral-900">1. Datos de tu Compra de Hoy</h3>
            <p className="text-[11px] text-neutral-400">Ingresa el monto disponible y cuántos días deseas cubrir</p>
          </div>

          {/* Presupuesto Directo + Presets */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-neutral-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-neutral-500" />
                Presupuesto Disponible (S/.)
              </span>
              <span className="text-[11px] font-normal text-neutral-400">Tope máximo</span>
            </label>

            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm font-bold text-neutral-400">S/.</span>
              <input
                type="number"
                min={1000}
                max={200000}
                step={500}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full pl-11 pr-4 py-3 rounded-2xl border border-neutral-200 text-lg font-extrabold text-neutral-900 bg-neutral-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-neutral-900/15"
              />
            </div>

            <input
              type="range"
              min={5000}
              max={80000}
              step={1000}
              value={Math.min(80000, Math.max(5000, budget))}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-neutral-900 cursor-pointer h-2 bg-neutral-100 rounded-lg appearance-none"
            />

            <div className="grid grid-cols-4 gap-1.5">
              {budgetPresets.map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setBudget(val)}
                  className={`py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer ${
                    budget === val
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  S/. {val / 1000}k
                </button>
              ))}
            </div>
          </div>

          {/* Periodo de Compra */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-neutral-700 flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-neutral-500" />
              Periodo a Abastecer
            </label>

            <div className="grid grid-cols-3 gap-2">
              {periodPresets.map((p) => (
                <button
                  key={p.days}
                  type="button"
                  onClick={() => {
                    setHorizonDays(p.days);
                    setOrderLabel(p.name);
                  }}
                  className={`p-2.5 rounded-2xl border text-center transition-all cursor-pointer ${
                    horizonDays === p.days
                      ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                      : "bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  <span className="text-xs font-bold block">{p.label}</span>
                  <span className={`text-[10px] ${horizonDays === p.days ? "text-neutral-300" : "text-neutral-400"}`}>
                    {p.desc}
                  </span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-neutral-500 block">Fecha de inicio</span>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-800 bg-neutral-50/60"
                />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-semibold text-neutral-500 block">Días exactos</span>
                <input
                  type="number"
                  min={3}
                  max={60}
                  value={horizonDays}
                  onChange={(e) => setHorizonDays(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-800 bg-neutral-50/60"
                />
              </div>
            </div>

            <div className="space-y-1">
              <span className="text-[10px] font-semibold text-neutral-500 block">Referencia / Nombre del pedido</span>
              <input
                type="text"
                value={orderLabel}
                onChange={(e) => setOrderLabel(e.target.value)}
                placeholder="Ej. Reposición Quincena Diciembre"
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-800 bg-neutral-50/60 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          {/* Nivel de Cobertura */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-neutral-700 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-neutral-500" />
                Nivel de Cobertura (Protección de Stock)
              </span>
              <span className="text-[11px] font-bold text-emerald-700">{(serviceLevel * 100).toFixed(0)}%</span>
            </label>
            <div className="grid grid-cols-4 gap-1.5">
              {[0.9, 0.95, 0.98, 0.99].map((sl) => (
                <button
                  key={sl}
                  type="button"
                  onClick={() => setServiceLevel(sl)}
                  className={`py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                    serviceLevel === sl
                      ? "bg-neutral-800 text-white border-neutral-800"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {(sl * 100).toFixed(0)}%
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleCalculateProposal}
            disabled={isCalculating}
            className="w-full py-3.5 px-5 rounded-2xl bg-[#18181B] hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all active:scale-[0.99] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isCalculating ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Calculando pedido óptimo con IA...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-emerald-400" />
                <span>Calcular Propuesta de Orden</span>
              </>
            )}
          </button>
        </div>

        {/* RIGHT: AI Proposal & Confirm Emit (7 cols) */}
        <div className="lg:col-span-7 min-w-0 space-y-5">
          {!proposal ? (
            <div className="bg-white rounded-[24px] p-6 sm:p-10 border border-dashed border-neutral-300 flex flex-col items-center justify-center text-center min-h-[260px] lg:min-h-[420px] space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-neutral-100 flex items-center justify-center">
                <Package className="w-7 h-7 text-neutral-500" />
              </div>
              <h3 className="text-base font-bold text-neutral-900">Listo para calcular tu próxima compra</h3>
              <p className="text-xs text-neutral-500 max-w-md leading-relaxed">
                Ajusta a la izquierda tu <strong>presupuesto disponible</strong> y el <strong>periodo en días</strong>, luego haz clic en <strong>"Calcular Propuesta de Orden"</strong>. Verás el detalle exacto por proveedor antes de emitir la orden oficial.
              </p>
            </div>
          ) : (
            <>
              {/* Proposal KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-[#18181B] text-white rounded-[22px] p-5 shadow-md">
                  <span className="text-[11px] font-semibold text-neutral-400 block">Inversión Sugerida</span>
                  <div className="text-2xl font-extrabold mt-1">
                    S/. {totalCost.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-400">
                    {usagePct}% del presupuesto • Saldo: S/. {remaining.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="bg-white rounded-[22px] p-5 border border-neutral-200/60 shadow-xs">
                  <span className="text-[11px] font-semibold text-neutral-500 block">Productos a Pedir</span>
                  <div className="text-2xl font-extrabold text-neutral-900 mt-1">
                    {proposal.total_skus_ordered} / {proposal.total_skus_evaluated}
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    {proposal.orders_summary?.length || 0} proveedores agrupados
                  </span>
                </div>

                <div className="bg-white rounded-[22px] p-5 border border-neutral-200/60 shadow-xs">
                  <span className="text-[11px] font-semibold text-neutral-500 block">Estado del Cálculo</span>
                  <div className="text-lg font-extrabold text-emerald-700 mt-1.5 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{proposal.solver_status}</span>
                  </div>
                  <span className="text-[11px] text-neutral-400">
                    Cobertura {horizonDays} días • {proposal.execution_time_ms} ms
                  </span>
                </div>
              </div>

              {/* Orders by Supplier Accordion */}
              <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                  <div>
                    <h3 className="font-bold text-sm text-neutral-900">
                      2. Detalle de la Propuesta ({orderLabel})
                    </h3>
                    <p className="text-[11px] text-neutral-400">
                      Haz clic en cada proveedor para revisar las cantidades por SKU antes de emitir
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={handleEmitOfficialOrder}
                    disabled={isEmitting}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer disabled:opacity-60"
                  >
                    {isEmitting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Emitiendo orden...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5" />
                        <span>Confirmar y Emitir Orden</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2.5">
                  {(proposal.orders_summary || []).map((sup: any) => {
                    const isOpen = expandedSupplierId === sup.supplier_id;
                    return (
                      <div key={sup.supplier_id} className="rounded-2xl border border-neutral-200/80 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => setExpandedSupplierId(isOpen ? null : sup.supplier_id)}
                          className="w-full p-4 bg-neutral-50/70 hover:bg-neutral-100/70 flex items-center justify-between text-left transition-colors cursor-pointer"
                        >
                          <div className="space-y-0.5">
                            <span className="text-xs font-bold text-neutral-900 block">{sup.supplier_name}</span>
                            <span className="text-[11px] text-neutral-500 flex items-center gap-2">
                              <span>{sup.skus_count} SKUs</span>
                              <span>•</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> Entrega en {sup.lead_time} días
                              </span>
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-extrabold text-neutral-900">
                              S/. {Number(sup.subtotal).toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                            </span>
                            {isOpen ? (
                              <ChevronUp className="w-4 h-4 text-neutral-400" />
                            ) : (
                              <ChevronDown className="w-4 h-4 text-neutral-400" />
                            )}
                          </div>
                        </button>

                        {isOpen && sup.items && (
                          <div className="p-3 bg-white border-t border-neutral-100 overflow-x-auto">
                            <table className="w-full min-w-[540px] text-left text-[11px]">
                              <thead>
                                <tr className="text-neutral-400 uppercase text-[9px] border-b border-neutral-100">
                                  <th className="py-1.5 px-2">SKU / Producto</th>
                                  <th className="py-1.5 px-2 text-right">Stock Actual</th>
                                  <th className="py-1.5 px-2 text-right">Demanda Est.</th>
                                  <th className="py-1.5 px-2 text-right">Pedir</th>
                                  <th className="py-1.5 px-2 text-right">Costo Unit.</th>
                                  <th className="py-1.5 px-2 text-right">Subtotal</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-neutral-50">
                                {sup.items.map((it: any) => (
                                  <tr key={it.sku}>
                                    <td className="py-2 px-2">
                                      <span className="font-mono font-bold text-neutral-500 mr-1.5">{it.sku}</span>
                                      <span className="font-semibold text-neutral-900">{it.name}</span>
                                    </td>
                                    <td className="py-2 px-2 text-right text-neutral-600">{it.current_stock ?? "—"} u.</td>
                                    <td className="py-2 px-2 text-right text-neutral-600">{it.predicted_demand ?? "—"} u.</td>
                                    <td className="py-2 px-2 text-right font-extrabold text-emerald-700">{it.recommended_qty} u.</td>
                                    <td className="py-2 px-2 text-right text-neutral-600">
                                      S/. {Number(it.unit_cost).toFixed(2)}
                                    </td>
                                    <td className="py-2 px-2 text-right font-bold text-neutral-900">
                                      S/. {Number(it.subtotal).toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Recent History Mini Card */}
          <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-neutral-900">Últimas Órdenes de {tenantName}</span>
              <button
                onClick={onNavigateToHistory}
                className="text-[11px] font-bold text-neutral-600 hover:text-neutral-900 flex items-center gap-1 cursor-pointer"
              >
                <span>Ver historial completo ({recentOrders.length})</span>
                <ArrowRight className="w-3 h-3" />
              </button>
            </div>
            {recentOrders.length === 0 ? (
              <p className="text-xs text-neutral-400">
                Aún no tienes órdenes registradas. Calcula y emite tu primera orden arriba.
              </p>
            ) : (
              <div className="divide-y divide-neutral-100">
                {recentOrders.slice(0, 3).map((ord) => (
                  <div key={ord.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-mono font-bold text-neutral-900 mr-2">{ord.order_code}</span>
                      <span className="text-neutral-500">{ord.supplier_name}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {ord.status}
                      </span>
                      <span className="font-bold text-neutral-900">
                        S/. {Number(ord.total_amount).toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
