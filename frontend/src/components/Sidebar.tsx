"use client";

import React from "react";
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
  Sparkles,
  Cpu,
  ClipboardPlus,
  History,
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
}: SidebarProps) {
  const isAdmin = currentUser?.roleType === "ADMIN";

  const adminNavItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: "admin_ml",
      label: "Admin & MLOps",
      icon: <Cpu className="w-4 h-4" />,
    },
    {
      id: "dashboard",
      label: "Dashboard Negocio",
      icon: <LayoutDashboard className="w-4 h-4" />,
    },
    {
      id: "analytics",
      label: "Analítica & ML",
      icon: <LineChart className="w-4 h-4" />,
    },
    {
      id: "simulator",
      label: "Simulador MILP",
      icon: <Sliders className="w-4 h-4" />,
    },
    {
      id: "orders",
      label: "Órdenes de Compra",
      icon: <ShoppingCart className="w-4 h-4" />,
      badge: pendingOrdersCount,
    },
    {
      id: "inventory",
      label: "Inventario & SKUs",
      icon: <Boxes className="w-4 h-4" />,
    },
    {
      id: "suppliers",
      label: "Proveedores",
      icon: <Building2 className="w-4 h-4" />,
    },
  ];

  const clientNavItems: { id: NavTab; label: string; icon: React.ReactNode; badge?: number }[] = [
    {
      id: "generate_order",
      label: "Generar Orden",
      icon: <ClipboardPlus className="w-4 h-4" />,
    },
    {
      id: "orders",
      label: "Historial de Órdenes",
      icon: <History className="w-4 h-4" />,
      badge: pendingOrdersCount,
    },
    {
      id: "inventory",
      label: "Mi Inventario",
      icon: <Boxes className="w-4 h-4" />,
    },
    {
      id: "suppliers",
      label: "Mis Proveedores",
      icon: <Building2 className="w-4 h-4" />,
    },
  ];

  const navItems = isAdmin ? adminNavItems : clientNavItems;

  return (
    <aside className="w-64 flex flex-col justify-between p-6 h-screen sticky top-0 bg-[#ECEEF2] select-none border-r border-neutral-300/40 shrink-0">
      {/* Brand & Menu */}
      <div className="space-y-6">
        <div
          className="flex items-center justify-between px-2 cursor-pointer transition-transform hover:scale-[1.01]"
          onClick={() => setActiveTab(isAdmin ? "admin_ml" : "generate_order")}
        >
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-2xl tracking-tight text-neutral-900">OptiStock</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tracking-wide uppercase">
              AI
            </span>
          </div>
          <span
            className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
              isAdmin ? "bg-neutral-900 text-white" : "bg-white text-neutral-700 border border-neutral-300/60"
            }`}
          >
            {isAdmin ? "ADMIN" : "CLIENTE"}
          </span>
        </div>

        {/* Role-specific Navigation */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-4 py-2.5 rounded-2xl font-semibold text-sm transition-all text-left cursor-pointer ${
                  isActive
                    ? "bg-white text-neutral-900 shadow-[0_2px_8px_rgba(0,0,0,0.04)] border border-neutral-200/50"
                    : "text-neutral-600 hover:text-neutral-900 hover:bg-white/50"
                }`}
              >
                <div className="flex items-center gap-3.5">
                  <span className={isActive ? "text-neutral-900" : "text-neutral-400"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </div>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full transition-all ${
                      isActive ? "bg-neutral-800 text-white" : "bg-neutral-200 text-neutral-700"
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

      {/* Bottom CTA Card + Utility links */}
      <div className="space-y-4">
        <div className="bg-[#18181B] text-white rounded-[24px] p-5 shadow-lg relative overflow-hidden text-center">
          <div className="space-y-1.5 relative z-10">
            <div className="flex items-center justify-center gap-1.5 text-xs font-bold text-neutral-200">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isAdmin ? "Control MLOps IA" : "Asistente de Compra"}</span>
            </div>
            <p className="text-[11px] text-neutral-400 leading-snug">
              {isAdmin
                ? "Entrena, prueba y despliega nuevas versiones de LightGBM."
                : "Calcula tu orden óptima ingresando tu presupuesto y periodo."}
            </p>
            <button
              onClick={() => {
                if (isAdmin) {
                  onTriggerProcurement();
                } else {
                  setActiveTab("generate_order");
                }
              }}
              disabled={isProcessing}
              className="mt-2 w-full py-2 px-4 rounded-full bg-neutral-700 hover:bg-neutral-600 text-white font-bold text-xs shadow-sm transition-all active:scale-95 disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Procesando...</span>
                </>
              ) : isAdmin ? (
                <>⚡ Planificar Compra</>
              ) : (
                <>+ Nueva Orden</>
              )}
            </button>
          </div>
        </div>

        {/* Bottom utility links */}
        <div className="space-y-0.5 pt-2 border-t border-neutral-300/40 text-xs">
          {isAdmin && (
            <button
              onClick={onOpenSettings}
              className="w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-neutral-500 hover:text-neutral-900 transition-colors text-left font-medium cursor-pointer"
            >
              <Settings className="w-4 h-4 text-neutral-400" />
              <span>Configuración</span>
            </button>
          )}
          <button
            onClick={onOpenHelp}
            className="w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-neutral-500 hover:text-neutral-900 transition-colors text-left font-medium cursor-pointer"
          >
            <HelpCircle className="w-4 h-4 text-neutral-400" />
            <span>Centro de Ayuda</span>
          </button>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-3 py-1.5 rounded-xl text-neutral-500 hover:text-rose-600 transition-colors text-left font-medium cursor-pointer"
          >
            <LogOut className="w-4 h-4 text-neutral-400" />
            <span>Cerrar Sesión</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
