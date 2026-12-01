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
import LoginView, { UserAccount, DEMO_ACCOUNTS } from "@/components/LoginView";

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
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<NavTab>("dashboard");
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

  // Cargar usuario autenticado en localStorage o inicializar
  React.useEffect(() => {
    const saved = typeof window !== "undefined" ? localStorage.getItem("optistock_user") : null;
    if (saved) {
      try {
        const parsed: UserAccount = JSON.parse(saved);
        setCurrentUser(parsed);
        setCurrentTenantId(parsed.tenantId || 1);
      } catch (e) {
        setCurrentUser(DEMO_ACCOUNTS[0]);
      }
    } else {
      setCurrentUser(DEMO_ACCOUNTS[0]);
    }
    setAuthChecked(true);
  }, []);

  const handleLogin = (user: UserAccount) => {
    setCurrentUser(user);
    setCurrentTenantId(user.tenantId);
    if (typeof window !== "undefined") {
      localStorage.setItem("optistock_user", JSON.stringify(user));
    }
    setSuccessNotice(`¡Bienvenido, ${user.name}! Sesión iniciada en "${user.tenantName}".`);
    setTimeout(() => setSuccessNotice(null), 4000);
  };

  const handleLogout = () => {
    setCurrentUser(null);
    if (typeof window !== "undefined") {
      localStorage.removeItem("optistock_user");
    }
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

  // Cargar órdenes reales según el tenant activo
  React.useEffect(() => {
    getPurchaseOrders(currentTenantId).then((dbOrders) => {
      if (dbOrders && dbOrders.length > 0) {
        setOrders(dbOrders);
      } else {
        setOrders(currentTenantId === 1 ? initialPurchaseOrders : []);
      }
    });
    if (tenants.length > 0) {
      const active = tenants.find((t) => t.id === currentTenantId) || tenants[0];
      setCurrentTenant(active);
    }
  }, [currentTenantId, tenants]);

  // Manejar cambio de rubro / cuenta de negocio
  const handleTenantChange = (newTenantId: number) => {
    setCurrentTenantId(newTenantId);
    const tenantObj = tenants.find((t) => t.id === newTenantId);
    if (tenantObj) {
      setCurrentTenant(tenantObj);
      const matchingAccount = DEMO_ACCOUNTS.find((a) => a.tenantId === newTenantId);
      if (matchingAccount) {
        setCurrentUser(matchingAccount);
        if (typeof window !== "undefined") {
          localStorage.setItem("optistock_user", JSON.stringify(matchingAccount));
        }
      }
      setSuccessNotice(`Rubro activo cambiado a "${tenantObj.name}" (${tenantObj.industry}). Catálogo y órdenes cargadas.`);
      setTimeout(() => setSuccessNotice(null), 4500);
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

  // Título dinámico
  const tabTitles: Record<NavTab, string> = {
    dashboard: "Dashboard",
    orders: "Órdenes de Compra",
    inventory: "Inventario & SKUs",
    analytics: "Analítica & Pronóstico",
    suppliers: "Proveedores Homologados",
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

  // Si no está autenticado, mostrar pantalla de Login con estética SaaS
  if (authChecked && !currentUser) {
    return <LoginView onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen flex bg-[#ECEEF2]">
      {/* 1. Left Sidebar */}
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
      />

      {/* 2. Main Content Canvas */}
      <main className="flex-1 p-8 overflow-y-auto max-w-[1600px]">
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

        {/* Tab 1: Dashboard (Matching original mockup exactly) */}
        {activeTab === "dashboard" && (
          <div className="space-y-7 animate-in fade-in duration-200">
            {/* 4 KPI Cards */}
            <KpiCards
              budgetSpent={tenantBudgetSpent}
              totalBudget={tenantTotalBudget}
              stockoutRate={tenantStockoutRate}
              serviceLevel={tenantServiceLevel}
              orderedSkus={tenantOrderedSkus}
              totalSkus={tenantTotalSkus}
              period={period}
            />

            {/* Middle Section: Bar Chart (8 cols) + Calendar/Progress (4 cols) */}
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

            {/* Bottom Section: Purchase Orders Table matching Course Purchases mockup */}
            <PurchaseOrdersTable
              orders={orders}
              onApproveOrder={handleApproveOrder}
              onNavigateToOrders={() => setActiveTab("orders")}
              onRefresh={() => {
                setSuccessNotice("Órdenes sincronizadas con la base de datos PostgreSQL.");
                setTimeout(() => setSuccessNotice(null), 3000);
              }}
            />
          </div>
        )}

        {/* Tab 2: Órdenes de Compra */}
        {activeTab === "orders" && (
          <div className="animate-in fade-in duration-200">
            <OrdersView
              orders={orders}
              onApproveOrder={handleApproveOrder}
              onEmitOrder={handleEmitOrder}
              onReceiveOrder={handleReceiveOrder}
              onApproveAll={handleApproveAll}
              onOpenPlanner={() => setIsPlannerOpen(true)}
              searchQuery={searchQuery}
            />
          </div>
        )}

        {/* Tab 3: Inventario & SKUs */}
        {activeTab === "inventory" && (
          <div className="animate-in fade-in duration-200">
            <InventoryView searchQuery={searchQuery} tenantId={currentTenantId} />
          </div>
        )}

        {/* Tab 4: Analítica & Pronóstico IA */}
        {activeTab === "analytics" && (
          <div className="animate-in fade-in duration-200">
            <AnalyticsView tenantId={currentTenantId} />
          </div>
        )}

        {/* Tab 5: Proveedores */}
        {activeTab === "suppliers" && (
          <div className="animate-in fade-in duration-200">
            <SuppliersView tenantId={currentTenantId} />
          </div>
        )}

        {/* Tab 6: Simulador MILP */}
        {activeTab === "simulator" && (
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
