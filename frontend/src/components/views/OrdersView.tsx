"use client";

import React, { useState } from "react";
import {
  Check,
  Clock,
  Truck,
  CheckCircle2,
  ChevronRight,
  FileText,
  Search,
  Download,
  Filter,
  X,
  Plus,
} from "lucide-react";
import { PurchaseOrder, PurchaseOrderItem } from "@/lib/api";

interface OrdersViewProps {
  orders: PurchaseOrder[];
  onApproveOrder: (id: number) => void;
  onEmitOrder: (id: number) => void;
  onReceiveOrder: (id: number) => void;
  onApproveAll: () => void;
  onOpenPlanner?: () => void;
  searchQuery?: string;
}

export default function OrdersView({
  orders,
  onApproveOrder,
  onEmitOrder,
  onReceiveOrder,
  onApproveAll,
  onOpenPlanner,
  searchQuery = "",
}: OrdersViewProps) {
  const [filterStatus, setFilterStatus] = useState<string>("TODAS");
  const [localSearch, setLocalSearch] = useState("");
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(orders[0] || null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);

  const query = searchQuery || localSearch;

  const filteredOrders = orders.filter((o) => {
    const matchesStatus = filterStatus === "TODAS" || o.status === filterStatus;
    const matchesSearch =
      o.supplier_name.toLowerCase().includes(query.toLowerCase()) ||
      o.order_code.toLowerCase().includes(query.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const pendingCount = orders.filter((o) => o.status === "PENDIENTE_APROBACION").length;

  const handleOpenDetail = (ord: PurchaseOrder) => {
    setSelectedOrder(ord);
    setIsDetailOpen(true);
  };

  const handleExportJSON = (ord: PurchaseOrder) => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(ord, null, 2));
    const downloadAnchor = document.createElement("a");
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `${ord.order_code}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg sm:text-xl font-bold tracking-tight text-neutral-900">
            Historial y Bandeja de Órdenes
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Revisa, aprueba y da seguimiento al estado de tus pedidos por proveedor
          </p>
        </div>

        {/* Global actions */}
        <div className="flex flex-wrap items-center gap-2">
          {onOpenPlanner && (
            <button
              onClick={onOpenPlanner}
              className="px-4 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-xs transition-all active:scale-95 flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Nueva orden</span>
            </button>
          )}

          {pendingCount > 0 && (
            <button
              onClick={onApproveAll}
              className="px-4 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-xs transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Aprobar Todas ({pendingCount})</span>
            </button>
          )}

          {/* Local search */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar por código o proveedor..."
              className="pl-9 pr-3 py-1.5 bg-white rounded-full text-xs font-medium text-neutral-800 placeholder-neutral-400 shadow-xs border border-neutral-200/60 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 w-52 transition-all"
            />
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
        {[
          { id: "TODAS", label: "Todas las Órdenes", count: orders.length },
          { id: "PENDIENTE_APROBACION", label: "Pendientes", count: pendingCount },
          { id: "APROBADA", label: "Aprobadas", count: orders.filter((o) => o.status === "APROBADA").length },
          { id: "EMITIDA", label: "Emitidas", count: orders.filter((o) => o.status === "EMITIDA").length },
          { id: "EN_TRANSITO", label: "En Tránsito", count: orders.filter((o) => o.status === "EN_TRANSITO").length },
          { id: "RECIBIDA", label: "Recibidas", count: orders.filter((o) => o.status === "RECIBIDA").length },
        ].map((f) => {
          const isActive = filterStatus === f.id;
          return (
            <button
              key={f.id}
              onClick={() => setFilterStatus(f.id)}
              className={`px-3.5 py-1.5 rounded-full transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                isActive
                  ? "bg-neutral-800 text-white shadow-xs"
                  : "bg-white text-neutral-600 hover:text-neutral-900 border border-neutral-200/50"
              }`}
            >
              <span>{f.label}</span>
              <span
                className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                  isActive ? "bg-neutral-700 text-neutral-200" : "bg-neutral-100 text-neutral-600"
                }`}
              >
                {f.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Stacked Order Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-neutral-400 border border-neutral-200/60">
            No se encontraron órdenes con los filtros seleccionados.
          </div>
        ) : (
          filteredOrders.map((ord) => {
            const isPending = ord.status === "PENDIENTE_APROBACION";
            const isApproved = ord.status === "APROBADA";
            const isEmitted = ord.status === "EMITIDA";
            return (
              <div
                key={ord.id}
                className="bg-white rounded-2xl p-4 border border-neutral-200/70 shadow-2xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-xs font-bold text-neutral-900 block">{ord.order_code}</span>
                    <span className="text-xs font-semibold text-neutral-700 block truncate">{ord.supplier_name}</span>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                      isPending
                        ? "bg-amber-50 text-amber-800 border-amber-200"
                        : isApproved
                        ? "bg-blue-50 text-blue-800 border-blue-200"
                        : isEmitted
                        ? "bg-purple-50 text-purple-800 border-purple-200"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200"
                    }`}
                  >
                    {isPending ? "Pendiente" : isApproved ? "Aprobada" : isEmitted ? "Emitida" : "Recibida"}
                  </span>
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-neutral-100">
                  <div>
                    <span className="text-[10px] text-neutral-400 block">Monto total</span>
                    <span className="text-sm font-extrabold text-neutral-900">
                      S/. {ord.total_amount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-neutral-400 block">Entrega estimada</span>
                    <span className="text-[11px] font-semibold text-neutral-700">
                      {ord.expected_delivery_date || "—"}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  {isPending && (
                    <button
                      type="button"
                      onClick={() => onApproveOrder(ord.id)}
                      className="px-3.5 py-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Aprobar
                    </button>
                  )}
                  {isApproved && (
                    <button
                      type="button"
                      onClick={() => onEmitOrder(ord.id)}
                      className="px-3.5 py-1.5 rounded-full bg-neutral-900 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Emitir
                    </button>
                  )}
                  {isEmitted && (
                    <button
                      type="button"
                      onClick={() => onReceiveOrder(ord.id)}
                      className="px-3.5 py-1.5 rounded-full bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Marcar recibida
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(ord)}
                    className="px-3.5 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-[11px] font-semibold cursor-pointer"
                  >
                    Ver detalle
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Orders List Table (md+) */}
      <div className="hidden md:block bg-white rounded-[24px] p-5 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de órdenes de compra"
          className="overflow-x-auto -mx-1 px-1"
        >
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400">
                <th className="pb-3 px-3">Código OC</th>
                <th className="pb-3 px-3">Proveedor Homologado</th>
                <th className="pb-3 px-3 text-center">SKUs</th>
                <th className="pb-3 px-3 text-right">Monto Total</th>
                <th className="pb-3 px-3">Fecha Estimada</th>
                <th className="pb-3 px-3 text-center">Estado</th>
                <th className="pb-3 px-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50">
              {filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-neutral-400">
                    No se encontraron órdenes con los filtros seleccionados.
                  </td>
                </tr>
              ) : (
                filteredOrders.map((ord) => {
                  const isPending = ord.status === "PENDIENTE_APROBACION";
                  const isApproved = ord.status === "APROBADA";
                  const isEmitted = ord.status === "EMITIDA";
                  const isEnRoute = ord.status === "EN_TRANSITO";
                  const isReceived = ord.status === "RECIBIDA";

                  return (
                    <tr key={ord.id} className="hover:bg-neutral-50/70 transition-colors">
                      {/* Order Code */}
                      <td className="py-3.5 px-3 font-mono font-bold text-neutral-900">
                        {ord.order_code}
                      </td>

                      {/* Supplier */}
                      <td className="py-3.5 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                            {ord.supplier_name.slice(0, 2).toUpperCase()}
                          </div>
                          <span className="font-semibold text-neutral-800">{ord.supplier_name}</span>
                        </div>
                      </td>

                      {/* SKUs count */}
                      <td className="py-3.5 px-3 text-center font-semibold text-neutral-700">
                        {ord.items?.length || 2} items
                      </td>

                      {/* Total Amount */}
                      <td className="py-3.5 px-3 text-right font-extrabold text-neutral-900 text-sm">
                        S/. {ord.total_amount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                      </td>

                      {/* Delivery Date */}
                      <td className="py-3.5 px-3 text-neutral-500 text-[11px]">
                        {ord.expected_delivery_date || "2026-12-05"}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${
                            isPending
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : isApproved
                              ? "bg-blue-50 text-blue-800 border border-blue-200"
                              : isEmitted
                              ? "bg-purple-50 text-purple-800 border border-purple-200"
                              : isEnRoute
                              ? "bg-indigo-50 text-indigo-800 border border-indigo-200"
                              : "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          }`}
                        >
                          {isPending && <Clock className="w-3 h-3 text-amber-600" />}
                          {isApproved && <Check className="w-3 h-3 text-blue-600" />}
                          {isEmitted && <FileText className="w-3 h-3 text-purple-600" />}
                          {isEnRoute && <Truck className="w-3 h-3 text-indigo-600" />}
                          {isReceived && <CheckCircle2 className="w-3 h-3 text-emerald-600" />}
                          <span>
                            {isPending
                              ? "Pendiente"
                              : isApproved
                              ? "Aprobada"
                              : isEmitted
                              ? "Emitida"
                              : isEnRoute
                              ? "En Tránsito"
                              : "Recibida"}
                          </span>
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isPending && (
                            <button
                              onClick={() => onApproveOrder(ord.id)}
                              className="px-3 py-1 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-[11px] shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                            >
                              <Check className="w-3 h-3" />
                              <span>Aprobar</span>
                            </button>
                          )}
                          {isApproved && (
                            <button
                              onClick={() => onEmitOrder(ord.id)}
                              className="px-3 py-1 rounded-full bg-purple-700 hover:bg-purple-800 text-white font-bold text-[11px] shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                            >
                              <FileText className="w-3 h-3" />
                              <span>Emitir</span>
                            </button>
                          )}
                          {isEmitted && (
                            <button
                              onClick={() => onReceiveOrder(ord.id)}
                              className="px-3 py-1 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-[11px] shadow-xs transition-all active:scale-95 cursor-pointer flex items-center gap-1"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Recibir</span>
                            </button>
                          )}
                          <button
                            onClick={() => handleOpenDetail(ord)}
                            className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold text-[11px] transition-colors cursor-pointer"
                          >
                            Detalle
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail Modal / Slide-over */}
      {isDetailOpen && selectedOrder && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] sm:rounded-[28px] max-w-2xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-lg text-neutral-900">
                    {selectedOrder.order_code}
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800">
                    Corrida #{selectedOrder.run_id}
                  </span>
                </div>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Proveedor: <strong className="text-neutral-900">{selectedOrder.supplier_name}</strong>
                </p>
              </div>
              <button
                onClick={() => setIsDetailOpen(false)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* SKUs Table in Order */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-800 block">
                SKUs Asignados por el Solver MILP:
              </span>
              <div className="overflow-x-auto border border-neutral-100 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-100 text-[10px] font-semibold text-neutral-500 uppercase">
                    <tr>
                      <th className="py-2 px-3">SKU / Producto</th>
                      <th className="py-2 px-3 text-right">Demanda IA</th>
                      <th className="py-2 px-3 text-right">Stock Seg.</th>
                      <th className="py-2 px-3 text-right">Cant. Compra</th>
                      <th className="py-2 px-3 text-right">Costo Unit.</th>
                      <th className="py-2 px-3 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {selectedOrder.items?.map((item) => (
                      <tr key={item.id} className="hover:bg-neutral-50/50">
                        <td className="py-2.5 px-3">
                          <span className="font-mono font-bold text-neutral-900 block text-[11px]">
                            {item.sku}
                          </span>
                          <span className="text-neutral-500 text-[11px] block">{item.product_name}</span>
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-600">
                          {item.predicted_demand} uds
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-600">
                          {item.safety_stock} uds
                        </td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-neutral-900">
                          {item.approved_qty || item.recommended_qty} uds
                        </td>
                        <td className="py-2.5 px-3 text-right text-neutral-600">
                          S/. {item.unit_cost.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-bold text-neutral-900">
                          S/. {item.subtotal.toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Total and Actions Footer */}
            <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
              <div>
                <span className="text-[11px] text-neutral-400 block">Monto Total de Orden</span>
                <span className="text-xl font-extrabold text-neutral-900">
                  S/. {selectedOrder.total_amount.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleExportJSON(selectedOrder)}
                  className="px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Descargar JSON</span>
                </button>
                {selectedOrder.status === "PENDIENTE_APROBACION" && (
                  <button
                    onClick={() => {
                      onApproveOrder(selectedOrder.id);
                      setIsDetailOpen(false);
                    }}
                    className="px-4 py-1.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Aprobar Orden</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
