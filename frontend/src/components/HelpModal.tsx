"use client";

import React from "react";
import { X, Sparkles, Sliders, ShieldCheck, Cpu, Database, BookOpen } from "lucide-react";

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function HelpModal({ isOpen, onClose }: HelpModalProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[28px] max-w-xl w-full p-6 shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-800">
              <BookOpen className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-neutral-900">
                Centro de Ayuda & Arquitectura OptiStock AI
              </h3>
              <p className="text-xs text-neutral-500">
                Plataforma de Aprovisionamiento Autónomo para Retail (UNMSM)
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-3.5 text-xs text-neutral-700 max-h-96 overflow-y-auto pr-1">
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <Cpu className="w-4 h-4 text-emerald-600" />
              <span>1. Inferencia de Demanda con LightGBM</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              El modelo evalúa 15 variables predictivas: rezagos temporales (lag 1, 7, 14, 28), estadísticas móviles (medias y desviaciones de 7 y 30 días) y factores de estacionalidad peruanos (quincenas los días 15 y 30, y feriados nacionales). Alcanza un <strong>WMAPE de 11.68%</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <Sliders className="w-4 h-4 text-indigo-600" />
              <span>2. Optimización Matemática MILP (Google OR-Tools)</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Formula un problema de programación lineal entera mixta para maximizar la satisfacción de demanda bajo restricción de presupuesto semanal (S/. 25,000) y respetando las cantidades mínimas de pedido (MOQ) y los tiempos de entrega (Lead Time) de cada proveedor.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <ShieldCheck className="w-4 h-4 text-amber-600" />
              <span>3. Flujo Human-in-the-Loop</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Las sugerencias del motor autónomo se consolidan en órdenes de compra agrupadas por proveedor homologado. El jefe de compras puede revisar, aprobar individual o masivamente, y emitir la orden formalmente.
            </p>
          </div>

          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-1">
            <div className="flex items-center gap-2 font-bold text-neutral-900">
              <Database className="w-4 h-4 text-blue-600" />
              <span>4. Persistencia en Servidor Linux Fedora</span>
            </div>
            <p className="text-neutral-600 leading-relaxed text-[11px]">
              Toda la reportería, historial de 91,300 ventas, bitácora de experimentos de backtesting y estado de órdenes reside en la base de datos PostgreSQL 16 alojada en la red local (<code className="font-mono bg-neutral-200 px-1 py-0.5 rounded">192.168.1.7:5432</code>).
            </p>
          </div>
        </div>

        {/* Footer */}
        <div className="pt-2 text-right border-t border-neutral-100">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
}
