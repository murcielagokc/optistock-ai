"use client";

import React, { useState, useRef, useEffect } from "react";
import { Search, Calendar, Bell, CheckCircle2, AlertTriangle, Sparkles, X, Store, Pill, Hammer, Building2, ChevronDown, Check } from "lucide-react";
import { Tenant } from "@/lib/api";

interface TopBarProps {
  title?: string;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  period: "Día" | "Semana" | "Mes" | "Año";
  onPeriodChange: (p: "Día" | "Semana" | "Mes" | "Año") => void;
  pendingOrdersCount?: number;
  tenants?: Tenant[];
  currentTenantId?: number;
  onTenantChange?: (tenantId: number) => void;
  currentUser?: { name: string; email: string; role: string; roleType?: "ADMIN" | "CLIENT" } | null;
  onLogout?: () => void;
  isAdmin?: boolean;
}

export default function TopBar({
  title = "Dashboard",
  searchQuery,
  onSearchChange,
  period,
  onPeriodChange,
  pendingOrdersCount = 4,
  tenants = [],
  currentTenantId = 1,
  onTenantChange,
  currentUser,
  onLogout,
  isAdmin = false,
}: TopBarProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showTenantDropdown, setShowTenantDropdown] = useState(false);
  const tenantRef = useRef<HTMLDivElement>(null);
  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: "warning",
      title: "Stock Crítico Detectado",
      desc: "SKU-0029 (Lejía Tradicional 1L) en 12 unidades (Stock de Seguridad: 85 unids).",
      time: "Hace 10 min",
      read: false,
    },
    {
      id: 2,
      type: "info",
      title: "Órdenes Sugeridas Listas",
      desc: `${pendingOrdersCount} órdenes agrupadas por el solver MILP esperan aprobación.`,
      time: "Hace 25 min",
      read: false,
    },
    {
      id: 3,
      type: "success",
      title: "Inferencia LightGBM Completada",
      desc: "Horizonte de 7 días proyectado con WMAPE 11.68% en servidor Fedora.",
      time: "Hace 1 hora",
      read: true,
    },
  ]);

  const notifRef = useRef<HTMLDivElement>(null);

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
    Día: "19 Nov 2026",
    Semana: "17 Nov - 23 Nov 2026",
    Mes: "1 Nov - 30 Nov 2026",
    Año: "Enero - Diciembre 2026",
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
    <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-7 select-none relative z-30">
      {/* Title & Tenant / Rubro Switcher */}
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-neutral-900">
          {title}
        </h1>

        {/* Multi-Tenant Switcher (Solo ADMIN) o Identidad Fija del Negocio (CLIENTE) */}
        {isAdmin ? (
          <div className="relative" ref={tenantRef}>
            <button
              onClick={() => setShowTenantDropdown(!showTenantDropdown)}
              className="flex items-center gap-2.5 px-3 py-1.5 bg-white hover:bg-neutral-50 rounded-full border border-neutral-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.06)] text-xs font-semibold text-neutral-800 transition-all cursor-pointer group"
              title="Cambiar negocio inspeccionado (Modo Administrador)"
            >
              <div className="w-6 h-6 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
                {getTenantIcon(currentTenant.industry)}
              </div>
              <div className="flex flex-col items-start text-left">
                <span className="font-bold text-neutral-900 leading-tight flex items-center gap-1.5">
                  {currentTenant.name}
                </span>
                <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-wider">
                  {getIndustryBadge(currentTenant.industry)}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 text-neutral-400 group-hover:text-neutral-700 transition-transform ${showTenantDropdown ? "rotate-180" : ""}`} />
            </button>

            {showTenantDropdown && (
              <div className="absolute left-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-2xl border border-neutral-200/90 p-3.5 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-neutral-100">
                  <div>
                    <span className="text-xs font-bold text-neutral-900 block">Negocios Registrados (Vista Admin)</span>
                    <span className="text-[10px] text-neutral-500">Selecciona qué empresa inspeccionar en los paneles</span>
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
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                              isSelected ? "bg-white/10" : "bg-neutral-100"
                            }`}
                          >
                            {getTenantIcon(t.industry)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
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
                              className={`text-[11px] mt-0.5 leading-tight ${
                                isSelected ? "text-neutral-300" : "text-neutral-500"
                              }`}
                            >
                              {t.description}
                            </p>
                            <span
                              className={`text-[10px] font-mono mt-1 block ${
                                isSelected ? "text-neutral-300" : "text-neutral-400"
                              }`}
                            >
                              Presupuesto Base: S/. {t.default_budget.toLocaleString("es-PE")}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-2" />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px] text-neutral-500">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Modo Super Admin Activo
                  </span>
                  <span className="font-semibold text-neutral-700">Multi-Empresa SaaS</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2.5 px-3.5 py-1.5 bg-white rounded-full border border-neutral-200/80 shadow-[0_1px_3px_rgba(0,0,0,0.04)] text-xs font-semibold text-neutral-800">
            <div className="w-6 h-6 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
              {getTenantIcon(currentTenant.industry)}
            </div>
            <div className="flex flex-col items-start text-left">
              <span className="font-bold text-neutral-900 leading-tight">{currentTenant.name}</span>
              <span className="text-[9px] font-semibold text-neutral-400 uppercase tracking-wider">
                {getIndustryBadge(currentTenant.industry)}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Right Controls matching mockup */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search Bar matching mockup */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar SKU, orden o proveedor..."
            className="pl-9 pr-4 py-2 bg-white rounded-full text-xs font-medium text-neutral-800 placeholder-neutral-400 shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 w-48 sm:w-56 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Time Selector Pills: Día, Semana, Mes, Año */}
        <div className="flex items-center bg-white p-1 rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50">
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
        <div className="hidden sm:flex items-center gap-2 px-3.5 py-2 bg-white rounded-full shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/50 text-xs font-medium text-neutral-700">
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
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-neutral-200/80 p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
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
                    className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900"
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
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-neutral-900">{n.title}</span>
                          <span className="text-[10px] text-neutral-400">{n.time}</span>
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

        {/* User Profile Avatar with Name & Quick Logout */}
        <div
          title={`${currentUser?.name || "Administrador"} (${currentUser?.role || "Jefe de Compras"}) - Clic para cerrar sesión`}
          onClick={onLogout}
          className="flex items-center gap-2 pl-1 pr-2.5 py-1 bg-white hover:bg-neutral-100 rounded-full border border-neutral-200/60 shadow-xs cursor-pointer select-none transition-all group"
        >
          <div className="w-7 h-7 rounded-full bg-neutral-900 flex items-center justify-center text-white text-[11px] font-bold">
            {currentUser?.name
              ? currentUser.name
                  .split(" ")
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join("")
                  .toUpperCase()
              : "M"}
          </div>
          <div className="hidden lg:flex flex-col text-left">
            <span className="text-[11px] font-bold text-neutral-800 leading-tight group-hover:text-neutral-950">
              {currentUser?.name?.split(" ")[0] || "Admin"}
            </span>
            <span className="text-[9px] text-neutral-400 leading-tight">
              {currentUser?.role?.split(" ")[0] || "Gestor"}
            </span>
          </div>
        </div>
      </div>
    </header>
  );
}
