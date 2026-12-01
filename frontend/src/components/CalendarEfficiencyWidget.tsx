"use client";

import React, { useState } from "react";
import { ChevronLeft, ChevronRight, TrendingUp, Truck, CheckCircle2 } from "lucide-react";

interface CalendarEfficiencyWidgetProps {
  onDaySelect?: (day: number) => void;
}

export default function CalendarEfficiencyWidget({ onDaySelect }: CalendarEfficiencyWidgetProps) {
  const [selectedDay, setSelectedDay] = useState(19);

  const days = [
    { name: "Tue", day: 17, deliveries: 1, text: "Bebidas del Pacífico" },
    { name: "Wed", day: 18, deliveries: 0, text: "Sin recepciones programadas" },
    { name: "Thu", day: 19, deliveries: 2, text: "Limpieza Global & Lácteos Andinos" },
    { name: "Fri", day: 20, deliveries: 1, text: "Snacks & Confitería" },
    { name: "Sat", day: 21, deliveries: 1, text: "Distribuidora San Jorge" },
  ];

  const currentInfo = days.find((d) => d.day === selectedDay) || days[2];

  const handleSelect = (d: number) => {
    setSelectedDay(d);
    if (onDaySelect) onDaySelect(d);
  };

  return (
    <div className="bg-white rounded-[24px] p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between h-[340px]">
      {/* Top Calendar Section matching mockup */}
      <div>
        {/* Month Header with small chevrons */}
        <div className="flex items-center justify-between mb-4 px-1">
          <button className="text-neutral-400 hover:text-neutral-900 transition-colors cursor-pointer">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="text-center">
            <span className="text-xs font-bold text-neutral-800 tracking-tight block">
              Noviembre 2026
            </span>
            <span className="text-[10px] text-neutral-400 font-medium">
              Ventana de recepción logística
            </span>
          </div>
          <button className="text-neutral-400 hover:text-neutral-900 transition-colors cursor-pointer">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Days of week carousel matching mockup pill style */}
        <div className="grid grid-cols-5 gap-2 text-center items-center">
          {days.map((item) => {
            const isSelected = item.day === selectedDay;
            return (
              <button
                key={item.day}
                onClick={() => handleSelect(item.day)}
                className={`flex flex-col items-center justify-center transition-all cursor-pointer ${
                  isSelected
                    ? "bg-neutral-800 text-white rounded-[18px] py-3 shadow-md"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/60 py-2.5 rounded-[18px]"
                }`}
              >
                <span
                  className={`text-[11px] ${
                    isSelected ? "text-neutral-300 font-medium" : "text-neutral-400 font-normal"
                  }`}
                >
                  {item.name}
                </span>
                <span className="text-sm font-bold mt-1">{item.day}</span>
                {item.deliveries > 0 && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-1 ${
                      isSelected ? "bg-emerald-400" : "bg-neutral-400"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Dynamic Delivery pill based on selected day */}
        <div className="mt-3.5 p-2 rounded-xl bg-neutral-50 border border-neutral-100 flex items-center gap-2 text-[11px]">
          <Truck className="w-3.5 h-3.5 text-neutral-500 shrink-0" />
          <div className="truncate text-neutral-700">
            <strong className="text-neutral-900">{currentInfo.name} {currentInfo.day}:</strong>{" "}
            {currentInfo.text}
          </div>
        </div>
      </div>

      {/* Bottom Progress Row matching Community Growth from mockup */}
      <div className="pt-3 border-t border-neutral-100 flex items-center justify-between">
        <div>
          <span className="text-xs font-bold text-neutral-900 block tracking-tight">
            Cumplimiento del Plan (OTIF)
          </span>
          <div className="flex items-center gap-1.5 text-emerald-600 text-[11px] font-semibold mt-0.5">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>98.7% On-Time In-Full</span>
          </div>
        </div>

        {/* Circular Progress Ring matching mockup */}
        <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
            <path
              className="text-neutral-200"
              strokeWidth="3.5"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
            <path
              className="text-neutral-800"
              strokeDasharray="98, 100"
              strokeWidth="3.5"
              strokeLinecap="round"
              stroke="currentColor"
              fill="none"
              d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
            />
          </svg>
          <span className="absolute text-[11px] font-extrabold text-neutral-800">98%</span>
        </div>
      </div>
    </div>
  );
}
