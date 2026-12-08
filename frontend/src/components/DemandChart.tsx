"use client";

import React, { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

interface DemandChartProps {
  onNavigateToAnalytics?: () => void;
  tenantId?: number;
  period?: "Día" | "Semana" | "Mes" | "Año";
}

const supermarketCategories = [
  { label: "Abarrotes", demanda: 4800, fill: "#27272A" },
  { label: "Lácteos", demanda: 7500, fill: "#27272A" },
  { label: "Bebidas", demanda: 9800, fill: "#71717A" },
  { label: "Limpieza", demanda: 5200, fill: "#27272A" },
  { label: "Cuidado", demanda: 8600, fill: "#27272A" },
  { label: "Snacks", demanda: 3100, fill: "#27272A" },
];

const pharmacyCategories = [
  { label: "Analgésicos", demanda: 6200, fill: "#27272A" },
  { label: "Antibióticos", demanda: 4300, fill: "#27272A" },
  { label: "Dermatología", demanda: 7800, fill: "#71717A" },
  { label: "Vitaminas", demanda: 5100, fill: "#27272A" },
  { label: "Higiene / Auxilios", demanda: 3900, fill: "#27272A" },
];

const hardwareCategories = [
  { label: "Materiales", demanda: 8400, fill: "#71717A" },
  { label: "H. Eléctricas", demanda: 5900, fill: "#27272A" },
  { label: "H. Manuales", demanda: 4200, fill: "#27272A" },
  { label: "Pinturas", demanda: 7100, fill: "#27272A" },
  { label: "Fontanería", demanda: 3800, fill: "#27272A" },
];

const monthlyData = [
  { label: "Jan", demanda: 5800, fill: "#27272A" },
  { label: "Feb", demanda: 4900, fill: "#27272A" },
  { label: "Mar", demanda: 8200, fill: "#71717A" },
  { label: "Apr", demanda: 5100, fill: "#27272A" },
  { label: "May", demanda: 8000, fill: "#27272A" },
  { label: "Jun", demanda: 3200, fill: "#27272A" },
];

export default function DemandChart({ onNavigateToAnalytics, tenantId = 1, period = "Mes" }: DemandChartProps) {
  const [viewMode, setViewMode] = useState<"category" | "monthly">("category");

  const periodScale = period === "Día" ? 0.14 : period === "Semana" ? 1 : period === "Mes" ? 4.2 : 50;
  const periodDesc =
    period === "Día"
      ? "ciclo diario"
      : period === "Semana"
        ? "ciclo semanal"
        : period === "Mes"
          ? "ciclo mensual"
          : "proyección anual";

  const getCategoryData = () => {
    const base =
      tenantId === 2 ? pharmacyCategories : tenantId === 3 ? hardwareCategories : supermarketCategories;
    return base.map((item) => ({
      ...item,
      demanda: Math.round(item.demanda * periodScale),
    }));
  };

  const activeData =
    viewMode === "category"
      ? getCategoryData()
      : monthlyData.map((item) => ({
        ...item,
        demanda: Math.round(item.demanda * (period === "Año" ? 12 : period === "Mes" ? 1 : period === "Semana" ? 0.25 : 0.04)),
      }));

  return (
    <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between h-[340px]">
      {/* Header matching mockup */}
      <div className="flex items-center justify-between mb-2">
        <div>
          <h2 className="text-base font-bold text-neutral-900 tracking-tight">
            {viewMode === "category"
              ? `Demanda Proyectada por Categoría (${period})`
              : `Demanda Histórica & Proyectada (${period})`}
          </h2>
          <p className="text-[11px] text-neutral-400">
            {viewMode === "category"
              ? `Inferencia LightGBM sobre ${periodDesc} (unidades)`
              : `Comportamiento estacional escalado a ${periodDesc}`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Small mode toggle */}
          <div className="flex items-center bg-neutral-100 p-0.5 rounded-full text-[10px] font-semibold text-neutral-600">
            <button
              onClick={() => setViewMode("category")}
              className={`px-2.5 py-1 rounded-full transition-all ${viewMode === "category" ? "bg-white text-neutral-900 shadow-xs" : "hover:text-neutral-900"
                }`}
            >
              Categorías
            </button>
            <button
              onClick={() => setViewMode("monthly")}
              className={`px-2.5 py-1 rounded-full transition-all ${viewMode === "monthly" ? "bg-white text-neutral-900 shadow-xs" : "hover:text-neutral-900"
                }`}
            >
              Mensual
            </button>
          </div>

          {/* Jump to Analytics View */}
          <button
            onClick={onNavigateToAnalytics}
            title="Ir a Analítica & Pronóstico"
            className="w-7 h-7 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-900 transition-all cursor-pointer"
          >
            <ArrowUpRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Recharts Bar Chart matching thick vertical capsule bars from mockup */}
      <div className="w-full h-52">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={activeData} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#9CA3AF", fontSize: 11, fontWeight: 600 }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              tick={{ fill: "#9CA3AF", fontSize: 11 }}
              tickFormatter={(v) => (v === 0 ? "0" : `${v / 1000}K`)}
            />
            <Tooltip
              cursor={{ fill: "rgba(0,0,0,0.03)" }}
              contentStyle={{
                backgroundColor: "#18181B",
                borderRadius: "14px",
                border: "none",
                color: "#FFFFFF",
                fontSize: "12px",
                boxShadow: "0 8px 24px rgba(0,0,0,0.18)",
                padding: "8px 12px",
              }}
              formatter={(value: any) => [`${Number(value).toLocaleString()} unidades`, "Demanda Proyectada"]}
            />
            <Bar
              dataKey="demanda"
              radius={[14, 14, 14, 14]}
              barSize={38}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-neutral-100 text-[11px] text-neutral-400">
        <span>Ajustado por estacionalidad de feriados y quincenas</span>
        <button
          onClick={onNavigateToAnalytics}
          className="font-semibold text-neutral-800 hover:text-black underline underline-offset-2 flex items-center gap-1 cursor-pointer"
        >
          Ver matriz de features IA ↗
        </button>
      </div>
    </div>
  );
}
