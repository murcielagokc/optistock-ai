"use client";

import React from "react";
import { TrendingUp, TrendingDown } from "lucide-react";

interface KpiCardsProps {
  budgetSpent: number;
  totalBudget: number;
  stockoutRate: number;
  serviceLevel: number;
  orderedSkus: number;
  totalSkus: number;
  period?: "Día" | "Semana" | "Mes" | "Año";
}

export default function KpiCards({
  budgetSpent = 24674.07,
  totalBudget = 25000.0,
  stockoutRate = 3.8,
  serviceLevel = 96.8,
  orderedSkus = 8,
  totalSkus = 50,
  period = "Mes",
}: KpiCardsProps) {
  // Ajustes dinámicos según el periodo seleccionado en TopBar
  const multiplier = period === "Día" ? 0.14 : period === "Semana" ? 1 : period === "Mes" ? 4.1 : 48.5;
  const currentSpent = budgetSpent * (period === "Semana" ? 1 : multiplier * 0.25);
  const budgetRatio = Math.min(((currentSpent / (totalBudget * (period === "Semana" ? 1 : multiplier * 0.25))) * 100), 99.4).toFixed(1);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-7">
      {/* 1. Dark Card (Total Revenue equivalent from mockup) */}
      <div className="bg-[#18181B] text-white rounded-[24px] p-6 shadow-[0_4px_16px_rgba(0,0,0,0.12)] flex flex-col justify-between min-h-[145px] transition-transform hover:-translate-y-0.5">
        <div>
          <span className="text-neutral-400 text-xs font-semibold block leading-tight tracking-normal">
            Presupuesto Comprometido
          </span>
          <div className="text-2xl font-bold tracking-tight text-white mt-1.5">
            S/. {currentSpent.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-semibold">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>{budgetRatio}% del límite asignado</span>
        </div>
      </div>

      {/* 2. White Card (Active Users / Tasa de Quiebre) */}
      <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[145px] transition-transform hover:-translate-y-0.5">
        <div>
          <span className="text-neutral-500 text-xs font-semibold block leading-tight tracking-normal">
            Tasa de Quiebre de Stock
          </span>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 mt-1.5">
            {stockoutRate}%
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold">
          <TrendingDown className="w-3.5 h-3.5" />
          <span>-12.4% vs reposición manual</span>
        </div>
      </div>

      {/* 3. White Card (New Users / Nivel de Servicio) */}
      <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[145px] transition-transform hover:-translate-y-0.5">
        <div>
          <span className="text-neutral-500 text-xs font-semibold block leading-tight tracking-normal">
            Nivel de Servicio (Fill Rate)
          </span>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 mt-1.5">
            {serviceLevel}%
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>+2.5% sobre la meta (95%)</span>
        </div>
      </div>

      {/* 4. White Card (Total Mentors / SKUs a Reponer) */}
      <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between min-h-[145px] transition-transform hover:-translate-y-0.5">
        <div>
          <span className="text-neutral-500 text-xs font-semibold block leading-tight tracking-normal">
            SKUs Aprovisionados
          </span>
          <div className="text-2xl font-bold tracking-tight text-neutral-900 mt-1.5">
            {orderedSkus} <span className="text-sm font-semibold text-neutral-400">/ {totalSkus}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 text-xs font-semibold">
          <TrendingUp className="w-3.5 h-3.5" />
          <span>4 órdenes agrupadas</span>
        </div>
      </div>
    </div>
  );
}
