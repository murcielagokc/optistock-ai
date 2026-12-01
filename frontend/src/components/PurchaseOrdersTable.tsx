"use client";

import React, { useState } from "react";
import { RotateCw, ArrowUpRight, Check, Clock, CheckCircle2 } from "lucide-react";
import { PurchaseOrder } from "@/lib/api";

interface PurchaseOrdersTableProps {
  orders: PurchaseOrder[];
  onApproveOrder: (id: number) => void;
  onNavigateToOrders?: () => void;
  onRefresh?: () => void;
}

export default function PurchaseOrdersTable({
  orders,
  onApproveOrder,
  onNavigateToOrders,
  onRefresh,
}: PurchaseOrdersTableProps) {
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = () => {
    setIsRefreshing(true);
    if (onRefresh) onRefresh();
    setTimeout(() => setIsRefreshing(false), 600);
  };

  return (
    <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
      {/* Header matching Course Purchases from mockup */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-base font-bold text-neutral-900 tracking-tight">
            Órdenes de Compra Sugeridas
          </h2>
          <p className="text-[11px] text-neutral-400">
            Decisiones optimizadas por el solver MILP bajo restricción presupuestal
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRefresh}
            title="Refrescar órdenes"
            className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition-all cursor-pointer"
          >
            <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={onNavigateToOrders}
            title="Ver bandeja completa de compras"
            className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 transition-all cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Clean Table structure matching mockup */}
      <div className="overflow-x-auto">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400">
              <th className="pb-3 px-2">Proveedor / Categoría</th>
              <th className="pb-3 px-4">Código OC</th>
              <th className="pb-3 px-4">SKUs & Unidades</th>
              <th className="pb-3 px-4">Monto Total</th>
              <th className="pb-3 px-4 text-right">Estado / Acción</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-50 text-xs">
            {orders.slice(0, 4).map((ord) => {
              const isApproved = ord.status === "APROBADA" || ord.status === "EMITIDA" || ord.status === "RECIBIDA";
              const isPending = ord.status === "PENDIENTE_APROBACION";
              const totalUnits = ord.items?.reduce((acc, i) => acc + (i.approved_qty || i.recommended_qty), 0) || 0;

              return (
                <tr key={ord.id} className="hover:bg-neutral-50/60 transition-colors">
                  {/* Supplier Name with initial avatar matching mockup course thumbnail */}
                  <td className="py-3 px-2">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-8 rounded-xl bg-neutral-900 text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-xs">
                        {ord.supplier_name.slice(0, 2).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-neutral-900 block truncate">
                          {ord.supplier_name}
                        </span>
                        <span className="text-[10px] text-neutral-400 block truncate">
                          Entrega est.: {ord.expected_delivery_date || "En 3 días"}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* Order Code */}
                  <td className="py-3 px-4 font-mono font-medium text-neutral-700">
                    {ord.order_code}
                  </td>

                  {/* SKUs & Units */}
                  <td className="py-3 px-4 text-neutral-600">
                    <span className="font-semibold text-neutral-800">
                      {ord.items?.length || 2} SKUs
                    </span>{" "}
                    <span className="text-[10px] text-neutral-400">({totalUnits} uds)</span>
                  </td>

                  {/* Amount */}
                  <td className="py-3 px-4 font-bold text-neutral-900">
                    S/. {ord.total_amount.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>

                  {/* Status Capsule Button matching Paid button from mockup */}
                  <td className="py-3 px-4 text-right">
                    {isPending ? (
                      <button
                        onClick={() => onApproveOrder(ord.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-neutral-800 hover:bg-neutral-900 text-white text-[11px] font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                      >
                        <Check className="w-3 h-3" />
                        <span>Aprobar OC</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => onApproveOrder(ord.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold cursor-pointer hover:bg-emerald-100 transition-colors"
                      >
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>{ord.status === "RECIBIDA" ? "Recibida" : ord.status === "EMITIDA" ? "Emitida" : "Aprobada"}</span>
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
