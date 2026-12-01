"use client";

import React, { useState } from "react";
import {
  X,
  Sparkles,
  Calendar,
  DollarSign,
  ShieldCheck,
  TrendingUp,
  AlertCircle,
  Clock,
  Layers,
  CheckCircle2,
} from "lucide-react";

interface ProcurementPlannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onExecute: (params: {
    startDate: string;
    horizonDays: number;
    budget: number;
    serviceLevel: number;
    label: string;
  }) => Promise<void>;
  isProcessing: boolean;
}

type PeriodPreset = "week_dec" | "fortnight_dec" | "month_dec" | "custom";

export default function ProcurementPlannerModal({
  isOpen,
  onClose,
  onExecute,
  isProcessing,
}: ProcurementPlannerModalProps) {
  const [selectedPreset, setSelectedPreset] = useState<PeriodPreset>("month_dec");
  const [startDate, setStartDate] = useState("2026-12-01");
  const [horizonDays, setHorizonDays] = useState(31);
  const [budget, setBudget] = useState(85000);
  const [serviceLevel, setServiceLevel] = useState(0.98);
  const [periodLabel, setPeriodLabel] = useState("Campaña Diciembre 2026");

  if (!isOpen) return null;

  const handleSelectPreset = (preset: PeriodPreset) => {
    setSelectedPreset(preset);
    if (preset === "week_dec") {
      setStartDate("2026-12-01");
      setHorizonDays(7);
      setBudget(25000);
      setServiceLevel(0.95);
      setPeriodLabel("Semana 1 Diciembre (1 al 7 Dic 2026)");
    } else if (preset === "fortnight_dec") {
      setStartDate("2026-12-01");
      setHorizonDays(14);
      setBudget(48000);
      setServiceLevel(0.95);
      setPeriodLabel("Primera Quincena Diciembre (1 al 14 Dic 2026)");
    } else if (preset === "month_dec") {
      setStartDate("2026-12-01");
      setHorizonDays(31);
      setBudget(85000);
      setServiceLevel(0.98);
      setPeriodLabel("Campaña Diciembre 2026 (Mes Completo)");
    }
  };

  const handleSubmit = async () => {
    await onExecute({
      startDate,
      horizonDays,
      budget,
      serviceLevel,
      label: periodLabel,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[28px] max-w-xl w-full p-6 shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
          <div>
            <div className="flex items-center gap-2">
              <span className="p-1 rounded-lg bg-emerald-100 text-emerald-800">
                <Sparkles className="w-4 h-4" />
              </span>
              <h3 className="font-extrabold text-lg text-neutral-900">
                Planificador Operativo de Compras
              </h3>
            </div>
            <p className="text-xs text-neutral-500 mt-1">
              Selecciona el horizonte futuro. LightGBM proyectará la demanda y el solver MILP generará las órdenes en PostgreSQL.
            </p>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preset Horizon Cards */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-neutral-800 block">
            1. Selecciona el Periodo Operativo a Planificar:
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* Week Option */}
            <button
              type="button"
              onClick={() => handleSelectPreset("week_dec")}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedPreset === "week_dec"
                  ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                  : "bg-white text-neutral-700 border-neutral-200/70 hover:border-neutral-400"
              }`}
            >
              <div className="text-xs font-bold">Semanal</div>
              <div className={`text-[11px] mt-0.5 ${selectedPreset === "week_dec" ? "text-neutral-300" : "text-neutral-500"}`}>
                1 al 7 Dic (7 días)
              </div>
              <div className="mt-2 text-[10px] font-semibold opacity-80">
                S/. 25,000 sug.
              </div>
            </button>

            {/* Fortnight Option */}
            <button
              type="button"
              onClick={() => handleSelectPreset("fortnight_dec")}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                selectedPreset === "fortnight_dec"
                  ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                  : "bg-white text-neutral-700 border-neutral-200/70 hover:border-neutral-400"
              }`}
            >
              <div className="text-xs font-bold">Quincenal</div>
              <div className={`text-[11px] mt-0.5 ${selectedPreset === "fortnight_dec" ? "text-neutral-300" : "text-neutral-500"}`}>
                1 al 14 Dic (14 días)
              </div>
              <div className="mt-2 text-[10px] font-semibold opacity-80">
                S/. 48,000 sug.
              </div>
            </button>

            {/* Full Month December Option */}
            <button
              type="button"
              onClick={() => handleSelectPreset("month_dec")}
              className={`p-3 rounded-2xl border text-left transition-all cursor-pointer relative overflow-hidden ${
                selectedPreset === "month_dec"
                  ? "bg-neutral-900 text-white border-neutral-900 shadow-sm"
                  : "bg-white text-neutral-700 border-neutral-200/70 hover:border-neutral-400"
              }`}
            >
              <span className="absolute top-1 right-1 text-[9px] font-bold px-1.5 py-0.2 rounded-full bg-emerald-500 text-white">
                Navidad
              </span>
              <div className="text-xs font-bold">Mes Completo</div>
              <div className={`text-[11px] mt-0.5 ${selectedPreset === "month_dec" ? "text-neutral-300" : "text-neutral-500"}`}>
                Diciembre 2026 (31d)
              </div>
              <div className="mt-2 text-[10px] font-semibold opacity-80">
                S/. 85,000 sug.
              </div>
            </button>
          </div>
        </div>

        {/* Custom Range / Date Inputs */}
        <div className="grid grid-cols-2 gap-3 text-xs bg-neutral-50 p-3 rounded-2xl border border-neutral-100">
          <div>
            <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
              Fecha de Inicio:
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => {
                setStartDate(e.target.value);
                setSelectedPreset("custom");
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900 bg-white"
            />
          </div>
          <div>
            <label className="text-[11px] font-semibold text-neutral-600 block mb-1">
              Días de Cobertura:
            </label>
            <input
              type="number"
              min={1}
              max={60}
              value={horizonDays}
              onChange={(e) => {
                setHorizonDays(Number(e.target.value));
                setSelectedPreset("custom");
              }}
              className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900 bg-white"
            />
          </div>
        </div>

        {/* Budget and Service Level */}
        <div className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <label className="text-[11px] font-bold text-neutral-800 block mb-1">
              2. Presupuesto Asignado (PEN):
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 font-bold text-xs">
                S/.
              </span>
              <input
                type="number"
                step={500}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value))}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-neutral-200 text-xs font-extrabold text-neutral-900 bg-white focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>
            <div className="flex gap-1 mt-1.5">
              {[25000, 50000, 85000].map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBudget(b)}
                  className="px-2 py-0.5 rounded-md bg-neutral-100 hover:bg-neutral-200 text-[10px] font-bold text-neutral-600 cursor-pointer"
                >
                  S/. {b / 1000}K
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] font-bold text-neutral-800 block mb-1">
              3. Nivel de Servicio Meta (Zα):
            </label>
            <div className="grid grid-cols-3 gap-1">
              {[
                { val: 0.95, label: "95%" },
                { val: 0.98, label: "98% (Alta)" },
                { val: 0.99, label: "99%" },
              ].map((sl) => (
                <button
                  key={sl.val}
                  type="button"
                  onClick={() => setServiceLevel(sl.val)}
                  className={`py-2 text-[11px] font-bold rounded-xl border transition-all cursor-pointer ${
                    serviceLevel === sl.val
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-white text-neutral-600 border-neutral-200 hover:bg-neutral-50"
                  }`}
                >
                  {sl.label}
                </button>
              ))}
            </div>
            <span className="text-[10px] text-neutral-400 mt-1 block">
              {serviceLevel >= 0.98 ? "Buffer alto contra picos navideños" : "Buffer balanceado"}
            </span>
          </div>
        </div>

        {/* Seasonal Factors Notice */}
        <div className="p-3.5 rounded-2xl bg-amber-50/70 border border-amber-200/60 text-xs text-amber-900 flex items-start gap-2.5">
          <Calendar className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div className="leading-snug text-[11px]">
            <strong className="block font-bold text-amber-950">
              Detección Estacional Automática:
            </strong>
            El modelo LightGBM proyectará el incremento por feriado de Navidad (25 Dic) y quincenas (15 y 30 Dic), generando órdenes agrupadas con tiempo de anticipación según el Lead Time de cada proveedor.
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-neutral-100">
          <button
            type="button"
            onClick={onClose}
            disabled={isProcessing}
            className="px-4 py-2 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold hover:bg-neutral-200 cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>

          <button
            type="button"
            onClick={handleSubmit}
            disabled={isProcessing}
            className="px-5 py-2.5 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-md transition-all active:scale-98 disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            {isProcessing ? (
              <>
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>Optimizando en Fedora PostgreSQL...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ejecutar Planificación y Crear Órdenes</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
