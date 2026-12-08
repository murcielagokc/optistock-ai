"use client";

import React, { useState } from "react";
import {
  LayoutDashboard,
  ShoppingCart,
  Boxes,
  LineChart,
  Building2,
  Sliders,
  Settings,
  HelpCircle,
  LogOut,
  Cpu,
  ClipboardPlus,
  History,
  MoreHorizontal,
  X,
  Plus,
  PanelLeftClose,
} from "lucide-react";

export type NavTab =
  | "admin_ml"
  | "generate_order"
  | "dashboard"
  | "orders"
  | "inventory"
  | "analytics"
  | "suppliers"
  | "simulator";

interface SidebarProps {
  activeTab: NavTab;
  setActiveTab: (tab: NavTab) => void;
  onTriggerProcurement: () => void;
  isProcessing: boolean;
  pendingOrdersCount?: number;
  onOpenSettings?: () => void;
  onOpenHelp?: () => void;
  onLogout?: () => void;
  currentUser?: { name: string; email: string; role: string; roleType?: "ADMIN" | "CLIENT" } | null;
  isOpen?: boolean;
  onToggleSidebar?: () => void;
}

export default function Sidebar({
  activeTab,
  setActiveTab,
  onTriggerProcurement,
  isProcessing,
  pendingOrdersCount = 0,
  onOpenSettings,
  onOpenHelp,
  onLogout,
  currentUser,
  isOpen = true,
  onToggleSidebar,
}: SidebarProps) {
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const isAdmin = currentUser?.roleType === "ADMIN";

  const adminNavItems: { id: NavTab; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "admin_ml", label: "Admin y MLOps", shortLabel: "MLOps", icon: <Cpu className="w-4 h-4" aria-hidden="true" /> },
    { id: "dashboard", label: "Resumen", shortLabel: "Resumen", icon: <LayoutDashboard className="w-4 h-4" aria-hidden="true" /> },
    { id: "analytics", label: "Pronóstico", shortLabel: "Pronóstico", icon: <LineChart className="w-4 h-4" aria-hidden="true" /> },
    { id: "simulator", label: "Simulador", shortLabel: "Simulador", icon: <Sliders className="w-4 h-4" aria-hidden="true" /> },
    { id: "orders", label: "Órdenes", shortLabel: "Órdenes", icon: <ShoppingCart className="w-4 h-4" aria-hidden="true" />, badge: pendingOrdersCount },
    { id: "inventory", label: "Inventario", shortLabel: "Stock", icon: <Boxes className="w-4 h-4" aria-hidden="true" /> },
    { id: "suppliers", label: "Proveedores", shortLabel: "Proveed.", icon: <Building2 className="w-4 h-4" aria-hidden="true" /> },
  ];

  const clientNavItems: { id: NavTab; label: string; shortLabel: string; icon: React.ReactNode; badge?: number }[] = [
    { id: "generate_order", label: "Generar Orden", shortLabel: "Orden", icon: <ClipboardPlus className="w-4 h-4" aria-hidden="true" /> },
    { id: "orders", label: "Historial", shortLabel: "Historial", icon: <History className="w-4 h-4" aria-hidden="true" />, badge: pendingOrdersCount },
    { id: "inventory", label: "Inventario", shortLabel: "Stock", icon: <Boxes className="w-4 h-4" aria-hidden="true" /> },
    { id: "suppliers", label: "Proveedores", shortLabel: "Proveed.", icon: <Building2 className="w-4 h-4" aria-hidden="true" /> },
  ];

  const navItems = isAdmin ? adminNavItems : clientNavItems;

  // En móvil: Cliente usa los 4 tabs directos; Admin usa 4 principales + "Más"
  const mobilePrimaryTabs = isAdmin
    ? [adminNavItems[0], adminNavItems[1], adminNavItems[4], adminNavItems[5]]
    : clientNavItems;

  const isSecondaryAdminTab =
    isAdmin && (activeTab === "analytics" || activeTab === "simulator" || activeTab === "suppliers");

  return (
    <>
      {/* 1. DESKTOP SLIM COLLAPSIBLE SIDEBAR (212px, lg+) */}
      <aside
        aria-label="Navegación principal"
        className={`hidden lg:block h-screen sticky top-0 bg-[#ECEEF2] select-none border-r border-neutral-300/50 shrink-0 transition-[width,opacity] duration-200 overflow-hidden ${
          isOpen ? "w-[212px] opacity-100" : "w-0 opacity-0 border-r-0"
        }`}
      >
        <div className="w-[212px] h-full flex flex-col justify-between px-4 py-5 overflow-y-auto">
          <div className="space-y-6">
            {/* Brand + Collapse button inside Sidebar */}
            <div className="flex items-start justify-between gap-2 px-2">
              <button
                type="button"
                onClick={() => setActiveTab(isAdmin ? "admin_ml" : "generate_order")}
                className="text-left cursor-pointer min-w-0"
              >
                <span className="font-extrabold text-xl tracking-tight text-neutral-900 block leading-none">
                  OptiStock
                </span>
                <span className="text-[10px] font-semibold text-neutral-500 uppercase tracking-wider mt-1 block">
                  {isAdmin ? "Panel Admin" : "Portal Cliente"}
                </span>
              </button>
              {onToggleSidebar && (
                <button
                  type="button"
                  onClick={onToggleSidebar}
                  aria-label="Ocultar menú lateral"
                  title="Ocultar menú lateral"
                  className="w-7 h-7 rounded-lg text-neutral-400 hover:text-neutral-900 hover:bg-white/80 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Primary Links */}
            <nav className="space-y-1">
              {navItems.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl font-semibold text-[13px] transition-colors text-left cursor-pointer ${
                      isActive
                        ? "bg-white text-neutral-900 shadow-[0_1px_4px_rgba(0,0,0,0.05)] border border-neutral-200/70"
                        : "text-neutral-600 hover:text-neutral-900 hover:bg-white/60"
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={isActive ? "text-neutral-900" : "text-neutral-400"}>{item.icon}</span>
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge !== undefined && item.badge > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          isActive ? "bg-neutral-900 text-white" : "bg-neutral-200/90 text-neutral-700"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Bottom Action + Utility Links */}
          <div className="space-y-3 pt-4">
            <button
              type="button"
              onClick={() => {
                if (isAdmin) onTriggerProcurement();
                else setActiveTab("generate_order");
              }}
              disabled={isProcessing}
              className="w-full py-2.5 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-semibold text-xs transition-colors disabled:opacity-60 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isProcessing ? "Procesando..." : isAdmin ? "Planificar compra" : "Nueva orden"}</span>
            </button>

            <div className="space-y-0.5 pt-2 border-t border-neutral-300/50 text-xs">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-white/60 transition-colors text-left font-medium cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                  <span>Configuración</span>
                </button>
              )}
              <button
                type="button"
                onClick={onOpenHelp}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-neutral-600 hover:text-neutral-900 hover:bg-white/60 transition-colors text-left font-medium cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                <span>Ayuda</span>
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-neutral-600 hover:text-rose-600 hover:bg-white/60 transition-colors text-left font-medium cursor-pointer"
              >
                <LogOut className="w-4 h-4 text-neutral-400" aria-hidden="true" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </div>
        </div>
      </aside>

      {/* 2. MOBILE & TABLET NATIVE BOTTOM NAVIGATION BAR (< lg) */}
      <nav
        aria-label="Navegación móvil"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-neutral-200/90 shadow-[0_-4px_16px_rgba(0,0,0,0.05)] px-2 pt-1.5 pb-safe"
      >
        <div className={`grid ${isAdmin ? "grid-cols-5" : "grid-cols-4"} gap-1 max-w-lg mx-auto`}>
          {mobilePrimaryTabs.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  setActiveTab(item.id);
                  setMoreSheetOpen(false);
                }}
                className={`touch-target relative flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors cursor-pointer ${
                  isActive
                    ? "bg-neutral-900 text-white font-bold"
                    : "text-neutral-500 hover:text-neutral-900 font-medium"
                }`}
              >
                <span className="relative">
                  {item.icon}
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[9px] font-bold flex items-center justify-center ${
                        isActive ? "bg-emerald-500 text-white" : "bg-neutral-900 text-white"
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="text-[10px] leading-tight truncate max-w-full">{item.shortLabel}</span>
              </button>
            );
          })}

          {isAdmin && (
            <button
              type="button"
              onClick={() => setMoreSheetOpen((v) => !v)}
              aria-expanded={moreSheetOpen}
              className={`touch-target flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-xl transition-colors cursor-pointer ${
                isSecondaryAdminTab || moreSheetOpen
                  ? "bg-neutral-900 text-white font-bold"
                  : "text-neutral-500 hover:text-neutral-900 font-medium"
              }`}
            >
              <MoreHorizontal className="w-4 h-4" aria-hidden="true" />
              <span className="text-[10px] leading-tight">Más</span>
            </button>
          )}
        </div>
      </nav>

      {/* 3. MOBILE ADMIN "MÁS" BOTTOM SHEET */}
      {isAdmin && moreSheetOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/35 flex items-end"
          onClick={() => setMoreSheetOpen(false)}
        >
          <div
            className="w-full bg-white rounded-t-[24px] p-5 pb-safe shadow-2xl border-t border-neutral-200 space-y-3 animate-in slide-in-from-bottom duration-150"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100">
              <span className="text-xs font-bold text-neutral-900">Más herramientas de Administrador</span>
              <button
                type="button"
                onClick={() => setMoreSheetOpen(false)}
                aria-label="Cerrar panel"
                className="w-8 h-8 rounded-full bg-neutral-100 flex items-center justify-center text-neutral-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                { id: "analytics" as NavTab, label: "Pronóstico ML", icon: <LineChart className="w-4 h-4" /> },
                { id: "simulator" as NavTab, label: "Simulador MILP", icon: <Sliders className="w-4 h-4" /> },
                { id: "suppliers" as NavTab, label: "Proveedores", icon: <Building2 className="w-4 h-4" /> },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    setMoreSheetOpen(false);
                  }}
                  className={`flex items-center gap-2.5 p-3 rounded-xl border text-left font-semibold cursor-pointer ${
                    activeTab === item.id
                      ? "bg-neutral-900 text-white border-neutral-900"
                      : "bg-neutral-50 text-neutral-800 border-neutral-200"
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}

              <button
                type="button"
                onClick={() => {
                  setMoreSheetOpen(false);
                  if (onOpenSettings) onOpenSettings();
                }}
                className="flex items-center gap-2.5 p-3 rounded-xl border bg-neutral-50 text-neutral-800 border-neutral-200 text-left font-semibold cursor-pointer"
              >
                <Settings className="w-4 h-4" />
                <span>Configuración</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
