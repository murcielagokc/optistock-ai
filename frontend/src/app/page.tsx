"use client";

import React, { useState } from "react";
import Sidebar, { NavTab } from "@/components/Sidebar";
import TopBar from "@/components/TopBar";
import KpiCards from "@/components/KpiCards";
import DemandChart from "@/components/DemandChart";
import CalendarEfficiencyWidget from "@/components/CalendarEfficiencyWidget";
import PurchaseOrdersTable from "@/components/PurchaseOrdersTable";

// Views
import OrdersView from "@/components/views/OrdersView";
import InventoryView from "@/components/views/InventoryView";
import AnalyticsView from "@/components/views/AnalyticsView";
import SuppliersView from "@/components/views/SuppliersView";
import SimulatorView from "@/components/views/SimulatorView";
import AdminMLOpsView from "@/components/views/AdminMLOpsView";
import ClientOrderGeneratorView from "@/components/views/ClientOrderGeneratorView";
import LoginView, { UserAccount } from "@/components/LoginView";

// Modals
import SettingsModal from "@/components/SettingsModal";
import HelpModal from "@/components/HelpModal";
import ProcurementPlannerModal from "@/components/ProcurementPlannerModal";

import { runProcurement, getPurchaseOrders, updateOrderStatus, getTenants, PurchaseOrder, Tenant } from "@/lib/api";

const initialPurchaseOrders: PurchaseOrder[] = [
  {
    id: 1,
    run_id: 4,
    supplier_id: 4,
    supplier_name: "Industrias de Limpieza Global",
    order_code: "OC-0004-SUP04",
    status: "PENDIENTE_APROBACION",
    total_amount: 10995.36,
    expected_delivery_date: "2026-12-05",
    items: [
      {
        id: 101,
        order_id: 1,
        product_id: 27,
        sku: "SKU-0027",
        product_name: "Detergente en Polvo 1kg",
        category: "Limpieza y Hogar",
        predicted_demand: 160,
        safety_stock: 45,
        recommended_qty: 181,
        approved_qty: 181,
        unit_cost: 3.36,
        subtotal: 608.16,
        binding_constraint: "OPTIMAL",
      },
      {
        id: 102,
        order_id: 1,
        product_id: 29,
        sku: "SKU-0029",
        product_name: "Lejía Tradicional 1L",
        category: "Limpieza y Hogar",
        predicted_demand: 480,
        safety_stock: 85,
        recommended_qty: 541,
        approved_qty: 541,
        unit_cost: 19.20,
        subtotal: 10387.20,
        binding_constraint: "OPTIMAL",
      },
    ],
  },
  {
    id: 2,
    run_id: 4,
    supplier_id: 2,
    supplier_name: "Lácteos y Derivados Andinos",
    order_code: "OC-0004-SUP02",
    status: "PENDIENTE_APROBACION",
    total_amount: 5965.50,
    expected_delivery_date: "2026-12-02",
    items: [
      {
        id: 103,
        order_id: 2,
        product_id: 14,
        sku: "SKU-0014",
        product_name: "Queso Fresco 500g",
        category: "Lácteos y Huevos",
        predicted_demand: 280,
        safety_stock: 60,
        recommended_qty: 321,
        approved_qty: 321,
        unit_cost: 10.47,
        subtotal: 3360.87,
        binding_constraint: "OPTIMAL",
      },
      {
        id: 104,
        order_id: 2,
        product_id: 16,
        sku: "SKU-0016",
        product_name: "Huevos Pardos x15",
        category: "Lácteos y Huevos",
        predicted_demand: 95,
        safety_stock: 25,
        recommended_qty: 106,
        approved_qty: 106,
        unit_cost: 4.32,
        subtotal: 457.92,
        binding_constraint: "OPTIMAL",
      },
      {
        id: 105,
        order_id: 2,
        product_id: 17,
        sku: "SKU-0017",
        product_name: "Leche Condensada 390g",
        category: "Lácteos y Huevos",
        predicted_demand: 140,
        safety_stock: 35,
        recommended_qty: 163,
        approved_qty: 163,
        unit_cost: 13.17,
        subtotal: 2146.71,
        binding_constraint: "OPTIMAL",
      },
    ],
  },
  {
    id: 3,
    run_id: 4,
    supplier_id: 5,
    supplier_name: "Cuidado & Bienestar S.A.C.",
    order_code: "OC-0004-SUP05",
    status: "APROBADA",
    total_amount: 4689.58,
    expected_delivery_date: "2026-12-04",
    items: [
      {
        id: 106,
        order_id: 3,
        product_id: 39,
        sku: "SKU-0039",
        product_name: "Cepillo Dental Suave",
        category: "Cuidado Personal",
        predicted_demand: 240,
        safety_stock: 55,
        recommended_qty: 287,
        approved_qty: 287,
        unit_cost: 16.34,
        subtotal: 4689.58,
        binding_constraint: "OPTIMAL",
      },
    ],
  },
  {
    id: 4,
    run_id: 4,
    supplier_id: 6,
    supplier_name: "Snacks & Confitería del Perú",
    order_code: "OC-0004-SUP06",
    status: "EMITIDA",
    total_amount: 3023.63,
    expected_delivery_date: "2026-12-03",
    items: [
      {
        id: 107,
        order_id: 4,
        product_id: 47,
        sku: "SKU-0047",
        product_name: "Caramelos Surtidos 150g",
        category: "Snacks y Golosinas",
        predicted_demand: 110,
        safety_stock: 28,
        recommended_qty: 125,
        approved_qty: 125,
        unit_cost: 8.87,
        subtotal: 1108.75,
        binding_constraint: "OPTIMAL",
      },
      {
        id: 108,
        order_id: 4,
        product_id: 50,
        sku: "SKU-0050",
        product_name: "Maní Tostado Salado 100g",
        category: "Snacks y Golosinas",
        predicted_demand: 310,
        safety_stock: 65,
        recommended_qty: 352,
        approved_qty: 352,
        unit_cost: 5.44,
        subtotal: 1914.88,
        binding_constraint: "OPTIMAL",
      },
    ],
  },
];

export default function DashboardPage() {
  // Siempre iniciar en pantalla de Login (sin auto-login)
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [activeTab, setActiveTab] = useState<NavTab>("generate_order");
  const [orders, setOrders] = useState<PurchaseOrder[]>(initialPurchaseOrders);
  const [tenants, setTenants] = useState<Tenant[]>([]);
  const [currentTenantId, setCurrentTenantId] = useState<number>(1);
  const [currentTenant, setCurrentTenant] = useState<Tenant | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [period, setPeriod] = useState<"Día" | "Semana" | "Mes" | "Año">("Mes");
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [isHelpOpen, setIsHelpOpen] = useState(false);
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const isAdmin = currentUser?.roleType === "ADMIN";

  const handleToggleMenu = () => {
    if (typeof window !== "undefined" && window.innerWidth < 1024) {
      setIsMobileMenuOpen((prev) => !prev);
    } else {
      setIsSidebarOpen((prev) => !prev);
    }
  };

  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    setCurrentTenantId(user.tenantId || 1);
    setActiveTab(user.roleType === "ADMIN" ? "admin_ml" : "generate_order");
    setSearchQuery("");
    setSuccessNotice(
      user.roleType === "ADMIN"
        ? `Sesión iniciada como ${user.name}. Acceso completo a todos los negocios y control MLOps.`
        : `¡Bienvenido, ${user.name}! Sesión iniciada en "${user.tenantName}".`
    );
    setTimeout(() => setSuccessNotice(null), 4500);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setSearchQuery("");
    setSuccessNotice(null);
  };

  // Cargar lista de rubros/tenants al iniciar
  React.useEffect(() => {
    getTenants().then((tList) => {
      if (tList && tList.length > 0) {
        setTenants(tList);
        const active = tList.find((t) => t.id === currentTenantId) || tList[0];
        setCurrentTenant(active);
      }
    });
  }, []);

  // Recargar órdenes reales del negocio activo
  const refreshOrders = React.useCallback(async (tid: number) => {
    const dbOrders = await getPurchaseOrders(tid);
    if (dbOrders && dbOrders.length > 0) {
      setOrders(dbOrders);
    } else {
      setOrders(tid === 1 ? initialPurchaseOrders : []);
    }
  }, []);

  React.useEffect(() => {
    if (!currentUser) return;
    refreshOrders(currentTenantId);
    if (tenants.length > 0) {
      const active = tenants.find((t) => t.id === currentTenantId) || tenants[0];
      setCurrentTenant(active);
    }
  }, [currentUser, currentTenantId, tenants, refreshOrders]);

  // Cambio de negocio (permitido únicamente para cuentas ADMIN)
  const handleTenantChange = (newTenantId: number) => {
    if (!isAdmin) return;
    setCurrentTenantId(newTenantId);
    const tenantObj = tenants.find((t) => t.id === newTenantId);
    if (tenantObj) {
      setCurrentTenant(tenantObj);
      setSuccessNotice(`Negocio seleccionado en vista Admin: "${tenantObj.name}" (${tenantObj.industry}).`);
      setTimeout(() => setSuccessNotice(null), 4000);
    }
  };

  // Cantidad de órdenes pendientes para badge
  const pendingOrdersCount = orders.filter((o) => o.status === "PENDIENTE_APROBACION").length;

  // Aprobación de una orden con persistencia en PostgreSQL
  const handleApproveOrder = async (id: number) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: "APROBADA" } : o))
    );
    await updateOrderStatus(id, "APROBADA");
    setSuccessNotice(`Orden #${id} aprobada y actualizada en la Base de Datos PostgreSQL.`);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  // Emisión de orden al proveedor
  const handleEmitOrder = async (id: number) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: "EMITIDA" } : o))
    );
    await updateOrderStatus(id, "EMITIDA");
    setSuccessNotice(`Orden #${id} emitida y persistida en el servidor Fedora.`);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  // Recepción en almacén
  const handleReceiveOrder = async (id: number) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === id ? { ...o, status: "RECIBIDA" } : o))
    );
    await updateOrderStatus(id, "RECIBIDA");
    setSuccessNotice(`Mercadería de Orden #${id} ingresada físicamente a almacén en BD.`);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  // Aprobación masiva
  const handleApproveAll = async () => {
    const pendings = orders.filter((o) => o.status === "PENDIENTE_APROBACION");
    setOrders((prev) =>
      prev.map((o) =>
        o.status === "PENDIENTE_APROBACION" ? { ...o, status: "APROBADA" } : o
      )
    );
    for (const ord of pendings) {
      await updateOrderStatus(ord.id, "APROBADA");
    }
    setSuccessNotice("¡Todas las órdenes pendientes han sido aprobadas en PostgreSQL!");
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  // Ejecutar planificación para un periodo específico
  const handleExecutePlan = async (params: {
    startDate: string;
    horizonDays: number;
    budget: number;
    serviceLevel: number;
    label: string;
  }) => {
    setIsProcessing(true);
    setSuccessNotice(null);

    const data = await runProcurement(
      params.budget,
      params.serviceLevel,
      params.horizonDays,
      params.startDate,
      params.label,
      false,
      currentTenantId
    );

    setIsProcessing(false);
    setIsPlannerOpen(false);

    // Recargar órdenes desde Fedora PostgreSQL para el tenant actual
    const freshOrders = await getPurchaseOrders(currentTenantId);
    if (freshOrders && freshOrders.length > 0) {
      setOrders(freshOrders);
    }

    setActiveTab("orders");
    setSuccessNotice(
      `¡Plan para "${params.label}" generado exitosamente! Presupuesto comprometido: S/. ${data.total_cost?.toLocaleString("es-PE", { minimumFractionDigits: 2 })} en PostgreSQL.`
    );

    setTimeout(() => {
      setSuccessNotice(null);
    }, 7000);
  };

  // Título dinámico por vista y rol
  const tabTitles: Record<NavTab, string> = {
    admin_ml: "Panel Admin & MLOps",
    generate_order: "Generar Orden de Compra",
    dashboard: "Dashboard del Negocio",
    orders: isAdmin ? "Órdenes de Compra" : "Historial de Órdenes",
    inventory: isAdmin ? "Inventario & SKUs" : "Mi Inventario",
    analytics: "Analítica & Pronóstico ML",
    suppliers: isAdmin ? "Proveedores Homologados" : "Mis Proveedores",
    simulator: "Simulador Presupuestal MILP",
  };

  // Métricas dinámicas para KPIs según el rubro y órdenes
  const tenantTotalBudget = currentTenant?.default_budget || (currentTenantId === 2 ? 35000 : currentTenantId === 3 ? 60000 : 50000);
  const ordersTotalSpent = orders.reduce((sum, o) => sum + (Number(o.total_amount) || 0), 0);
  const tenantBudgetSpent = ordersTotalSpent > 0 ? ordersTotalSpent : (currentTenantId === 2 ? 18450.20 : currentTenantId === 3 ? 38920.00 : 24674.07);
  const tenantTotalSkus = currentTenantId === 1 ? 50 : 25;
  const tenantOrderedSkus = orders.reduce((acc, o) => acc + (o.items?.length || 0), 0) || (currentTenantId === 1 ? 8 : currentTenantId === 2 ? 6 : 7);
  const tenantStockoutRate = currentTenantId === 2 ? 3.5 : currentTenantId === 3 ? 5.9 : 3.8;
  const tenantServiceLevel = currentTenantId === 2 ? 97.4 : currentTenantId === 3 ? 95.8 : 96.8;

  // Siempre iniciar en la pantalla de Login si no hay sesión activa
  if (!currentUser) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen flex bg-[#ECEEF2] overflow-x-hidden">
      {/* 1. Left Sidebar (menú hamburguesa colapsable en desktop y drawer en móvil) */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        onTriggerProcurement={() => setIsPlannerOpen(true)}
        isProcessing={isProcessing}
        pendingOrdersCount={pendingOrdersCount}
        onOpenSettings={() => setIsSettingsOpen(true)}
        onOpenHelp={() => setIsHelpOpen(true)}
        onLogout={handleLogout}
        currentUser={currentUser}
        isOpen={isSidebarOpen}
        onCloseDesktop={() => setIsSidebarOpen(false)}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
      />

      {/* 2. Main Content Canvas (100% responsive en móvil, tablet y desktop) */}
      <main className="flex-1 min-w-0 w-full p-4 sm:p-6 lg:p-8 overflow-y-auto max-w-[1600px] mx-auto">
        {/* Top Header */}
        <TopBar
          title={tabTitles[activeTab]}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          period={period}
          onPeriodChange={setPeriod}
          pendingOrdersCount={pendingOrdersCount}
          tenants={tenants}
          currentTenantId={currentTenantId}
          onTenantChange={handleTenantChange}
          currentUser={currentUser}
          onLogout={handleLogout}
          isAdmin={isAdmin}
          onToggleMenu={handleToggleMenu}
        />

        {/* Global Toast Alert Banner */}
        {successNotice && (
          <div className="mb-6 p-4 rounded-2xl bg-[#18181B] text-white flex items-center justify-between shadow-xl animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="text-xs font-semibold">{successNotice}</span>
            </div>
            <button
              onClick={() => setSuccessNotice(null)}
              className="text-neutral-400 hover:text-white text-xs font-bold cursor-pointer"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Vista Exclusiva ADMIN: Panel MLOps, Negocios, Entrenamiento y Despliegue */}
        {activeTab === "admin_ml" && isAdmin && (
          <div className="animate-in fade-in duration-200">
            <AdminMLOpsView
              onInspectBusiness={(tid) => {
                setCurrentTenantId(tid);
                setActiveTab("dashboard");
              }}
              onModelDeployed={(versionTag) => {
                setSuccessNotice(`Nueva versión del algoritmo "${versionTag}" activa en producción.`);
                setTimeout(() => setSuccessNotice(null), 5000);
              }}
            />
          </div>
        )}

        {/* Vista Principal CLIENTE: Generar Orden por Presupuesto y Periodo */}
        {activeTab === "generate_order" && (
          <div className="animate-in fade-in duration-200">
            <ClientOrderGeneratorView
              tenantId={currentTenantId}
              tenantName={currentTenant?.name || currentUser.tenantName}
              defaultBudget={tenantTotalBudget}
              recentOrders={orders}
              onOrderCreated={async () => {
                await refreshOrders(currentTenantId);
              }}
              onNavigateToHistory={() => setActiveTab("orders")}
            />
          </div>
        )}

        {/* Tab Dashboard (Admin) */}
        {activeTab === "dashboard" && isAdmin && (
          <div className="space-y-7 animate-in fade-in duration-200">
            <KpiCards
              budgetSpent={tenantBudgetSpent}
              totalBudget={tenantTotalBudget}
              stockoutRate={tenantStockoutRate}
              serviceLevel={tenantServiceLevel}
              orderedSkus={tenantOrderedSkus}
              totalSkus={tenantTotalSkus}
              period={period}
            />

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-8">
                <DemandChart
                  onNavigateToAnalytics={() => setActiveTab("analytics")}
                  tenantId={currentTenantId}
                />
              </div>
              <div className="lg:col-span-4">
                <CalendarEfficiencyWidget />
              </div>
            </div>

            <PurchaseOrdersTable
              orders={orders}
              onApproveOrder={handleApproveOrder}
              onNavigateToOrders={() => setActiveTab("orders")}
              onRefresh={() => {
                refreshOrders(currentTenantId);
                setSuccessNotice("Órdenes sincronizadas con el servidor.");
                setTimeout(() => setSuccessNotice(null), 3000);
              }}
            />
          </div>
        )}

        {/* Historial de Órdenes (Cliente y Admin) */}
        {activeTab === "orders" && (
          <div className="animate-in fade-in duration-200">
            <OrdersView
              orders={orders}
              onApproveOrder={handleApproveOrder}
              onEmitOrder={handleEmitOrder}
              onReceiveOrder={handleReceiveOrder}
              onApproveAll={handleApproveAll}
              onOpenPlanner={() => (isAdmin ? setIsPlannerOpen(true) : setActiveTab("generate_order"))}
              searchQuery={searchQuery}
            />
          </div>
        )}

        {/* Inventario & SKUs (Cliente y Admin) */}
        {activeTab === "inventory" && (
          <div className="animate-in fade-in duration-200">
            <InventoryView searchQuery={searchQuery} tenantId={currentTenantId} />
          </div>
        )}

        {/* Analítica & Pronóstico IA (Solo Admin) */}
        {activeTab === "analytics" && isAdmin && (
          <div className="animate-in fade-in duration-200">
            <AnalyticsView tenantId={currentTenantId} />
          </div>
        )}

        {/* Proveedores (Cliente y Admin) */}
        {activeTab === "suppliers" && (
          <div className="animate-in fade-in duration-200">
            <SuppliersView tenantId={currentTenantId} />
          </div>
        )}

        {/* Simulador MILP (Solo Admin) */}
        {activeTab === "simulator" && isAdmin && (
          <div className="animate-in fade-in duration-200">
            <SimulatorView tenantId={currentTenantId} tenantName={currentTenant?.name} />
          </div>
        )}
      </main>

      {/* Support Modals */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={() => {
          setSuccessNotice("Configuración del servidor y parámetros guardados correctamente.");
          setTimeout(() => setSuccessNotice(null), 4000);
        }}
      />

      <HelpModal
        isOpen={isHelpOpen}
        onClose={() => setIsHelpOpen(false)}
      />

      {/* Operational Procurement Planner Modal */}
      <ProcurementPlannerModal
        isOpen={isPlannerOpen}
        onClose={() => setIsPlannerOpen(false)}
        onExecute={handleExecutePlan}
        isProcessing={isProcessing}
      />
    </div>
  );
}
