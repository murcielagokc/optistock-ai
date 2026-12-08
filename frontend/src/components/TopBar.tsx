"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Calendar,
  Bell,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Store,
  Pill,
  Hammer,
  ChevronDown,
  Check,
  Menu,
} from "lucide-react";
import { Tenant } from "@/lib/api";

interface TopBarProps {
  title?: string;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  period: "Día" | "Semana" | "Mes" | "Año";
  onPeriodChange: (p: "Día" | "Semana" | "Mes" | "Año") => void;
  pendingOrdersCount?: number;
  tenants?: Tenant[];
  currentTenantId?: number;
  onTenantChange?: (tenantId: number) => void;
  currentUser?: { name: string; email: string; role: string; roleType?: "ADMIN" | "CLIENT" } | null;
  onLogout?: () => void;
  isAdmin?: boolean;
  onToggleMenu?: () => void;
}

export default function TopBar({
  title = "Dashboard",
  period,
  onPeriodChange,
  pendingOrdersCount = 0,
  tenants = [],
  currentTenantId = 1,
  onTenantChange,
  isAdmin = false,
  onToggleMenu,
}: TopBarProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showTenantDropdown, setShowTenantDropdown] = useState(false);
  const tenantRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: "warning",
      title: "Stock Crítico Detectado",
      desc: "Hay productos por debajo del mínimo recomendado en tu inventario.",
      time: "Hace 10 min",
      read: false,
    },
    {
      id: 2,
      type: "info",
      title: "Órdenes Pendientes",
      desc: `${pendingOrdersCount} órdenes en tu bandeja esperan revisión o aprobación.`,
      time: "Hace 25 min",
      read: false,
    },
    {
      id: 3,
      type: "success",
      title: "Catálogo Sincronizado",
      desc: "Tus precios, stock y tiempos de entrega están actualizados.",
      time: "Hace 1 hora",
      read: true,
    },
  ]);

  const fallbackTenants: Tenant[] = [
    { id: 1, name: "Supermercado San Marcos", code: "SUPER_SAN_MARCOS", industry: "SUPERMERCADO_RETAIL", currency: "PEN", description: "Cadena retail con 50 SKUs de abarrotes y perecibles", default_budget: 50000.0, icon: "store" },
    { id: 2, name: "Boticas & Salud Vida", code: "BOTICA_SALUD_VIDA", industry: "FARMACIA_BOTICA", currency: "PEN", description: "Cadena farmacéutica con 25 SKUs de medicamentos", default_budget: 35000.0, icon: "pill" },
    { id: 3, name: "Ferretería & Materiales Andina", code: "FERRETERIA_ANDINA", industry: "FERRETERIA_CONSTRUCCION", currency: "PEN", description: "Materiales y herramientas de construcción con 25 SKUs", default_budget: 60000.0, icon: "hammer" },
  ];

  const activeTenantsList = tenants && tenants.length > 0 ? tenants : fallbackTenants;
  const currentTenant = activeTenantsList.find((t) => t.id === currentTenantId) || activeTenantsList[0];

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setShowNotifications(false);
      }
      if (tenantRef.current && !tenantRef.current.contains(event.target as Node)) {
        setShowTenantDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const periodDates: Record<string, string> = {
    Día: "Hoy",
    Semana: "Esta semana",
    Mes: "Este mes",
    Año: "Año actual",
  };

  const getTenantIcon = (industry: string) => {
    if (industry.includes("FARMACIA")) return <Pill className="w-4 h-4 text-indigo-600" />;
    if (industry.includes("FERRETERIA")) return <Hammer className="w-4 h-4 text-amber-600" />;
    return <Store className="w-4 h-4 text-emerald-600" />;
  };

  const getIndustryBadge = (industry: string) => {
    if (industry.includes("FARMACIA")) return "FARMACIA / BOTICA";
    if (industry.includes("FERRETERIA")) return "FERRETERÍA & CONSTR.";
    return "SUPERMERCADO RETAIL";
  };

  return (
    <header className="flex flex-col gap-3 sm:gap-4 mb-5 sm:mb-7 select-none relative z-30">
      <div className="flex items-center justify-between gap-2 sm:gap-4 flex-wrap">
        {/* Left: Hamburger + Title + Business Pill */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-wrap">
          {onToggleMenu && (
            <button
              type="button"
              onClick={onToggleMenu}
              aria-label="Mostrar u ocultar menú"
              title="Mostrar u ocultar menú"
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white hover:bg-neutral-50 border border-neutral-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.06)] flex items-center justify-center text-neutral-800 cursor-pointer shrink-0 transition-all active:scale-95"
            >
              <Menu className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          )}

          <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-neutral-900 truncate">
            {title}
          </h1>

          {/* Multi-Tenant Switcher (Solo ADMIN) o Identidad Fija del Negocio (CLIENTE) */}
          {isAdmin ? (
            <div className="relative" ref={tenantRef}>
              <button
                onClick={() => setShowTenantDropdown(!showTenantDropdown)}
                className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 bg-white hover:bg-neutral-50 rounded-full border border-neutral-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.06)] text-xs font-semibold text-neutral-800 transition-all cursor-pointer group max-w-[240px] sm:max-w-none"
                title="Cambiar negocio inspeccionado (Modo Administrador)"
              >
                <div className="w-6 h-6 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
                  {getTenantIcon(currentTenant.industry)}
                </div>
                <div className="flex flex-col items-start text-left min-w-0">
                  <span className="font-bold text-neutral-900 leading-tight truncate max-w-[150px] sm:max-w-none">
                    {currentTenant.name}
                  </span>
                  <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-wider hidden sm:block">
                    {getIndustryBadge(currentTenant.industry)}
                  </span>
                </div>
                <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-700 transition-transform shrink-0 ${showTenantDropdown ? "rotate-180" : ""}`} />
              </button>

              {showTenantDropdown && (
                <div className="fixed sm:absolute left-4 right-4 sm:left-0 sm:right-auto top-16 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-2xl shadow-2xl border border-neutral-200/90 p-3.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-neutral-100">
                    <div>
                      <span className="text-xs font-bold text-neutral-900 block">Negocios Registrados (Vista Admin)</span>
                      <span className="text-[10px] text-neutral-500">Selecciona qué empresa inspeccionar</span>
                    </div>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100">
                      {activeTenantsList.length} Negocios
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {activeTenantsList.map((t) => {
                      const isSelected = t.id === currentTenant.id;
                      return (
                        <button
                          key={t.id}
                          onClick={() => {
                            if (onTenantChange) onTenantChange(t.id);
                            setShowTenantDropdown(false);
                          }}
                          className={`w-full text-left p-3 rounded-xl transition-all flex items-center justify-between cursor-pointer ${
                            isSelected
                              ? "bg-neutral-900 text-white shadow-sm"
                              : "hover:bg-neutral-100/80 text-neutral-800"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                isSelected ? "bg-white/10" : "bg-neutral-100"
                              }`}
                            >
                              {getTenantIcon(t.industry)}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold leading-snug">{t.name}</span>
                                <span
                                  className={`text-[9px] font-semibold px-2 py-0.5 rounded-full ${
                                    isSelected
                                      ? "bg-white/20 text-white"
                                      : "bg-neutral-200/70 text-neutral-600"
                                  }`}
                                >
                                  {getIndustryBadge(t.industry)}
                                </span>
                              </div>
                              <p
                                className={`text-[11px] mt-0.5 leading-tight line-clamp-1 ${
                                  isSelected ? "text-neutral-300" : "text-neutral-500"
                                }`}
                              >
                                {t.description}
                              </p>
                            </div>
                          </div>
                          {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1.5 bg-white rounded-full border border-neutral-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] text-xs font-semibold text-neutral-800 max-w-full">
              <div className="w-6 h-6 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
                {getTenantIcon(currentTenant.industry)}
              </div>
              <div className="flex flex-col items-start text-left min-w-0">
                <span className="font-bold text-neutral-900 leading-tight truncate max-w-[170px] sm:max-w-none">
                  {currentTenant.name}
                </span>
                <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-wider hidden sm:block">
                  {getIndustryBadge(currentTenant.industry)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {/* Time Selector Pills (visible on md+ or compact on mobile) */}
          <div className="hidden md:flex items-center bg-white p-1 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50">
            {(["Día", "Semana", "Mes", "Año"] as const).map((p) => {
              const isActive = period === p;
              return (
                <button
                  key={p}
                  onClick={() => onPeriodChange(p)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-neutral-800 text-white shadow-sm"
                      : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>

          {/* Date Range Pill */}
          <div className="hidden xl:flex items-center gap-2 px-3.5 py-2 bg-white rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50 text-xs font-medium text-neutral-700">
            <Calendar className="w-3.5 h-3.5 text-neutral-500" />
            <span>{periodDates[period]}</span>
          </div>

          {/* Notification Bell Dropdown */}
          <div className="relative" ref={notifRef}>
            <button
              onClick={() => setShowNotifications(!showNotifications)}
              className="w-9 h-9 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50 flex items-center justify-center text-neutral-700 hover:text-neutral-900 transition-all relative cursor-pointer"
              aria-label="Notificaciones"
            >
              <Bell className="w-4 h-4 text-neutral-600" />
              {unreadCount > 0 && (
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500 absolute top-1.5 right-1.5 ring-2 ring-white animate-pulse" />
              )}
            </button>

            {showNotifications && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-16 sm:top-auto sm:mt-2 sm:w-96 bg-white rounded-2xl shadow-xl border border-neutral-200/80 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-neutral-900">Notificaciones</span>
                    {unreadCount > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                        {unreadCount} nuevas
                      </span>
                    )}
                  </div>
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                    >
                      Marcar leídas
                    </button>
                  )}
                </div>

                <div className="divide-y divide-neutral-50 max-h-72 overflow-y-auto mt-2">
                  {notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`p-2.5 rounded-xl transition-colors ${
                        n.read ? "opacity-70" : "bg-neutral-50/70"
                      }`}
                    >
                      <div className="flex items-start gap-2.5">
                        {n.type === "warning" && (
                          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                        )}
                        {n.type === "info" && (
                          <Sparkles className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
                        )}
                        {n.type === "success" && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                        )}
                        <div className="space-y-0.5 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-neutral-900">{n.title}</span>
                            <span className="text-[10px] text-neutral-400 shrink-0">{n.time}</span>
                          </div>
                          <p className="text-[11px] text-neutral-600 leading-snug">{n.desc}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
