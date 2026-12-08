"use client";

import React from "react";
import { X, ClipboardPlus, History, Boxes, ShieldCheck, BookOpen } from "lucide-react";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-[24px] sm:rounded-[28px] max-w-xl w-full p-5 sm:p-6 shadow-2xl border border-neutral-200/80 space-y-4 sm:space-y-5 max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-neutral-100 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-emerald-100 flex items-center justify-center text-emerald-800 shrink-0">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-sm sm:text-base text-neutral-900 leading-tight">
                Centro de Ayuda — OptiStock AI
              </h3>
              <p className="text-[11px] sm:text-xs text-neutral-500 mt-0.5">
                Guía rápida para gestionar tus pedidos e inventario
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar ayuda"
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-3 text-xs text-neutral-700 overflow-y-auto pr-1 flex-1">
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <ClipboardPlus className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>1. Cómo generar una orden de compra</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Desde <strong>Generar Orden</strong>, ingresa el presupuesto disponible para tu compra, elige el periodo que deseas cubrir (semanal, quincenal, mensual o días exactos) y selecciona el nivel de cobertura. La plataforma te propondrá las cantidades recomendadas agrupadas por proveedor para que las revises antes de confirmar.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <History className="w-4 h-4 text-indigo-600 shrink-0" />
              <span>2. Seguimiento en tu Historial de Órdenes</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Todas las órdenes que emitas quedan registradas en tu <strong>Historial de Órdenes</strong>. Puedes consultar el detalle de productos, aprobar pedidos individuales o en bloque, registrar el envío al proveedor y marcar la recepción cuando la mercadería llegue a tu almacén.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <Boxes className="w-4 h-4 text-amber-600 shrink-0" />
              <span>3. Control de Inventario y Alertas de Stock</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              En <strong>Mi Inventario</strong> puedes buscar cualquier producto por código SKU, nombre, categoría o proveedor. Los indicadores de color te muestran de un vistazo qué productos tienen stock crítico, bajo u óptimo para evitar quiebres en tu tienda.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>4. Privacidad y Control de tu Cuenta</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Tu catálogo, proveedores, presupuestos e historial de pedidos son completamente privados y exclusivos de tu negocio. Ninguna decisión se envía a tus proveedores sin tu confirmación previa.
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2.5 text-right border-t border-neutral-100 shrink-0">
          <button
            onClick={onClose}
            className="w-full sm:w-auto px-6 py-2.5 rounded-full bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
