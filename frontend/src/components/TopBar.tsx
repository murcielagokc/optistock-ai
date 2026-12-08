"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  Store,
  Pill,
  Bike,
  Package,
  Briefcase,
  ChevronDown,
  Check,
  PanelLeftOpen,
  HelpCircle,
  LogOut,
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
  onOpenHelp?: () => void;
  isAdmin?: boolean;
  isSidebarOpen?: boolean;
  onToggleSidebar?: () => void;
}

export default function TopBar({
  title = "Resumen",
  period,
  onPeriodChange,
  pendingOrdersCount = 0,
  tenants = [],
  currentTenantId = 1,
  onTenantChange,
  onLogout,
  onOpenHelp,
  isAdmin = false,
  isSidebarOpen = true,
  onToggleSidebar,
}: TopBarProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showTenantDropdown, setShowTenantDropdown] = useState(false);
  const tenantRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const [notifications, setNotifications] = useState([
    {
      id: 1,
      type: "warning",
      title: "Stock bajo detectado",
      desc: "Hay productos por debajo del mínimo recomendado en tu inventario.",
      time: "Hace 10 min",
      read: false,
    },
    {
      id: 2,
      type: "info",
      title: "Órdenes pendientes",
      desc: `${pendingOrdersCount} órdenes en tu bandeja esperan revisión o aprobación.`,
      time: "Hace 25 min",
      read: false,
    },
    {
      id: 3,
      type: "success",
      title: "Catálogo actualizado",
      desc: "Precios, stock y tiempos de entrega sincronizados.",
      time: "Hace 1 hora",
      read: true,
    },
  ]);

  const fallbackTenants: Tenant[] = [
    { id: 1, name: "Supermercado San Marcos", code: "SUPER_SAN_MARCOS", industry: "SUPERMERCADO_RETAIL", currency: "PEN", description: "Cadena retail con 50 SKUs", default_budget: 50000.0, icon: "store" },
    { id: 2, name: "Boticas & Salud Vida", code: "BOTICA_SALUD_VIDA", industry: "FARMACIA_BOTICA", currency: "PEN", description: "Cadena farmacéutica con 25 SKUs", default_budget: 35000.0, icon: "pill" },
    { id: 3, name: "Ferretería & Materiales Andina", code: "FERRETERIA_ANDINA", industry: "FERRETERIA_CONSTRUCCION", currency: "PEN", description: "Ferretería y construcción con 25 SKUs", default_budget: 60000.0, icon: "hammer" },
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

  const getTenantIcon = (industry: string) => {
    if (industry.includes("FARMACIA")) return <Pill className="w-3.5 h-3.5 text-indigo-600" aria-hidden="true" />;
    if (industry.includes("DEPORTES")) return <Bike className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />;
    if (industry.includes("BAZAR")) return <Package className="w-3.5 h-3.5 text-sky-600" aria-hidden="true" />;
    if (industry.includes("OFICINA")) return <Briefcase className="w-3.5 h-3.5 text-violet-600" aria-hidden="true" />;
    return <Store className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />;
  };

  const getIndustryBadge = (industry: string) => {
    if (industry.includes("FARMACIA")) return "Farmacia POS";
    if (industry.includes("DEPORTES")) return "Deportes";
    if (industry.includes("BAZAR")) return "Bazar UCI";
    if (industry.includes("OFICINA")) return "Oficina & Tech";
    return "Supermercado";
  };

  const renderBusinessSelector = (fullWidthMobile: boolean) => {
    if (isAdmin) {
      return (
        <div className={`relative ${fullWidthMobile ? "w-full" : ""}`} ref={tenantRef}>
          <button
            type="button"
            onClick={() => setShowTenantDropdown(!showTenantDropdown)}
            className={`flex items-center justify-between gap-2 px-3 py-2 sm:py-1.5 bg-white hover:bg-neutral-50 rounded-2xl sm:rounded-full border border-neutral-200/80 text-xs font-semibold text-neutral-800 transition-colors cursor-pointer ${
              fullWidthMobile ? "w-full" : ""
            }`}
            title="Cambiar negocio"
          >
            <span className="flex items-center gap-2 min-w-0">
              <span className="w-5 h-5 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
                {getTenantIcon(currentTenant.industry)}
              </span>
              <span className="font-bold text-neutral-900 truncate">{currentTenant.name}</span>
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-neutral-400 transition-transform shrink-0 ${
                showTenantDropdown ? "rotate-180" : ""
              }`}
              aria-hidden="true"
            />
          </button>

          {showTenantDropdown && (
            <div className="absolute left-0 right-0 sm:right-auto mt-2 sm:w-80 bg-white rounded-2xl shadow-xl border border-neutral-200 p-3 z-50">
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-neutral-100">
                <span className="text-xs font-bold text-neutral-900">Negocios registrados</span>
                <span className="text-[10px] font-semibold text-neutral-500">{activeTenantsList.length} cuentas</span>
              </div>

              <div className="space-y-1">
                {activeTenantsList.map((t) => {
                  const isSelected = t.id === currentTenant.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        if (onTenantChange) onTenantChange(t.id);
                        setShowTenantDropdown(false);
                      }}
                      className={`w-full text-left p-2.5 rounded-xl transition-colors flex items-center justify-between cursor-pointer ${
                        isSelected ? "bg-neutral-900 text-white" : "hover:bg-neutral-100 text-neutral-800"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected ? "bg-white/10" : "bg-neutral-100"
                          }`}
                        >
                          {getTenantIcon(t.industry)}
                        </span>
                        <div className="min-w-0">
                          <span className="text-xs font-bold block truncate">{t.name}</span>
                          <span className={`text-[10px] ${isSelected ? "text-neutral-300" : "text-neutral-500"}`}>
                            {getIndustryBadge(t.industry)} · S/. {t.default_budget.toLocaleString("es-PE")}
                          </span>
                        </div>
                      </div>
                      {isSelected && <Check className="w-4 h-4 text-emerald-400 shrink-0 ml-2" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className={`flex items-center justify-between gap-2 px-3 py-2 sm:py-1.5 bg-white rounded-2xl sm:rounded-full border border-neutral-200/80 text-xs text-neutral-800 ${
          fullWidthMobile ? "w-full" : ""
        }`}
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="w-5 h-5 rounded-full bg-neutral-100 flex items-center justify-center shrink-0">
            {getTenantIcon(currentTenant.industry)}
          </span>
          <span className="font-semibold text-neutral-900 truncate">{currentTenant.name}</span>
        </span>
        <span className="text-[10px] font-medium text-neutral-400 shrink-0">
          {getIndustryBadge(currentTenant.industry)}
        </span>
      </div>
    );
  };

  return (
    <header className="mb-5 sm:mb-6 select-none relative z-30 space-y-2.5 lg:space-y-0">
      {/* Top Row: Left (Brand on mobile / Reopen + Title + Business on desktop) — Center completely free for phone notch! — Right (Actions) */}
      <div className="flex items-center justify-between gap-3 pt-1 lg:pt-0">
        {/* Left */}
        <div className="flex items-center gap-2.5 min-w-0">
          {/* Solo mostrar botón reabrir en desktop cuando el sidebar está oculto */}
          {!isSidebarOpen && onToggleSidebar && (
            <button
              type="button"
              onClick={onToggleSidebar}
              aria-label="Mostrar menú lateral"
              title="Mostrar menú lateral"
              className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white border border-neutral-200/80 text-neutral-600 hover:text-neutral-900 transition-colors cursor-pointer shrink-0"
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          {/* Brand en móvil */}
          <span className="lg:hidden font-extrabold text-lg tracking-tight text-neutral-900">
            OptiStock
          </span>

          {/* Título + Negocio en Desktop */}
          <h1 className="hidden lg:block text-xl font-bold tracking-tight text-neutral-900">
            {title}
          </h1>
          <div className="hidden lg:block">{renderBusinessSelector(false)}</div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {isAdmin && (
            <div className="hidden md:flex items-center bg-white p-1 rounded-full border border-neutral-200/60">
              {(["Día", "Semana", "Mes", "Año"] as const).map((p) => {
                const isActive = period === p;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onPeriodChange(p)}
                    className={`px-2.5 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      isActive ? "bg-neutral-900 text-white" : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {p}
                  </button>
                );
              })}
            </div>
          )}

          {/* Notifications */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={() => setShowNotifications(!showNotifications)}
              className="w-9 h-9 rounded-full bg-white border border-neutral-200/70 flex items-center justify-center text-neutral-600 hover:text-neutral-900 transition-colors relative cursor-pointer"
              aria-label="Notificaciones"
            >
              <Bell className="w-4 h-4" aria-hidden="true" />
              {unreadCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-rose-500 absolute top-2 right-2 ring-2 ring-white" />
              )}
            </button>

            {showNotifications && (
              <div className="fixed sm:absolute left-4 right-4 sm:left-auto sm:right-0 top-20 sm:top-auto sm:mt-2 sm:w-80 bg-white rounded-2xl shadow-xl border border-neutral-200 p-4 z-50">
                <div className="flex items-center justify-between pb-2.5 border-b border-neutral-100">
                  <span className="text-xs font-bold text-neutral-900">Notificaciones</span>
                  {unreadCount > 0 && (
                    <button
                      type="button"
                      onClick={markAllAsRead}
                      className="text-[11px] font-semibold text-neutral-500 hover:text-neutral-900 cursor-pointer"
                    >
                      Marcar leídas
                    </button>
                  )}
                </div>

                <div className="divide-y divide-neutral-100 max-h-64 overflow-y-auto mt-1">
                  {notifications.map((n) => (
                    <div key={n.id} className={`py-2.5 ${n.read ? "opacity-65" : ""}`}>
                      <div className="flex items-start gap-2.5">
                        {n.type === "warning" && <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />}
                        {n.type === "info" && <Info className="w-4 h-4 text-neutral-500 shrink-0 mt-0.5" aria-hidden="true" />}
                        {n.type === "success" && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />}
                        <div className="space-y-0.5 flex-1 min-w-0">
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

          {onOpenHelp && (
            <button
              type="button"
              onClick={onOpenHelp}
              aria-label="Centro de ayuda"
              className="lg:hidden w-9 h-9 rounded-full bg-white border border-neutral-200/70 flex items-center justify-center text-neutral-600 hover:text-neutral-900 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              aria-label="Cerrar sesión"
              className="lg:hidden w-9 h-9 rounded-full bg-white border border-neutral-200/70 flex items-center justify-center text-neutral-600 hover:text-rose-600 cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* Second Row on Mobile/Tablet (< lg): Full-width business pill — never truncated and never touches notch */}
      <div className="lg:hidden space-y-2">
        {renderBusinessSelector(true)}
        {isAdmin && (
          <div className="md:hidden grid grid-cols-4 bg-white p-1 rounded-full border border-neutral-200/70">
            {(["Día", "Semana", "Mes", "Año"] as const).map((p) => {
              const isActive = period === p;
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPeriodChange(p)}
                  className={`py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    isActive ? "bg-neutral-900 text-white" : "text-neutral-500 hover:text-neutral-900"
                  }`}
                >
                  {p}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </header>
  );
}
