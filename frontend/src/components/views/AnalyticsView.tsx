"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import {
  ShieldCheck,
  Search,
  X,
  Package,
  Layers,
  Globe,
  ChevronLeft,
  ChevronRight,
  Loader2,
} from "lucide-react";
import {
  getBacktestExperiments,
  getDemandCurve,
  getProducts,
  Product,
  BacktestExperiment,
  DemandCurveResponse,
} from "@/lib/api";

interface AnalyticsViewProps {
  tenantId?: number;
  period?: "Día" | "Semana" | "Mes" | "Año";
}

const PERIOD_TO_DAYS: Record<"Día" | "Semana" | "Mes" | "Año", number> = {
  "Día": 7,
  "Semana": 15,
  "Mes": 30,
  "Año": 90,
};

const tenantMetrics: Record<
  number,
  {
    wmape: string;
    rmse: string;
    mitigation: string;
    mitigationDetail: string;
    samples: string;
    benchmark: string;
    diagnostic: string;
  }
> = {
  1: {
    wmape: "11.68%",
    rmse: "7.15 uds",
    mitigation: "-76.5%",
    mitigationDetail: "De 16.2% (ROP) a 3.8% (IA + MILP)",
    samples: "18,250",
    benchmark: "Excelente (< 15% industria retail)",
    diagnostic:
      "El modelo tradicional (ROP) generó 16.2% de días con quiebre de inventario al no prever picos de quincena. LightGBM adaptó el pedido con antelación.",
  },
  2: {
    wmape: "10.42%",
    rmse: "4.82 uds",
    mitigation: "-82.1%",
    mitigationDetail: "De 19.5% (ROP) a 3.5% (IA + MILP)",
    samples: "9,125",
    benchmark: "Excelente (< 12% sector salud/farmacia)",
    diagnostic:
      "En boticas y farmacias, los antibióticos y analgésicos tienen alta criticidad. LightGBM capturó la estacionalidad semanal reduciendo quiebres en 82.1%.",
  },
  3: {
    wmape: "14.20%",
    rmse: "3.45 uds",
    mitigation: "-71.8%",
    mitigationDetail: "Dataset real Bike Store (129 SKUs)",
    samples: "8,790",
    benchmark: "Óptimo (< 18% deportes y ciclismo)",
    diagnostic:
      "En artículos deportivos y bicicletas la demanda combina accesorios de rotación media con equipos estacionales. LightGBM ajusta la reposición por subcategoría.",
  },
  4: {
    wmape: "15.10%",
    rmse: "6.80 uds",
    mitigation: "-74.2%",
    mitigationDetail: "Dataset real UCI Online Retail (374 SKUs)",
    samples: "17,005",
    benchmark: "Óptimo (< 18% bazar y hogar)",
    diagnostic:
      "En el catálogo real UCI Online Retail (bazar y decoración), los picos estacionales de fin de año dominan el volumen. LightGBM anticipa el repunte frente al ROP fijo.",
  },
  5: {
    wmape: "13.60%",
    rmse: "2.90 uds",
    mitigation: "-75.0%",
    mitigationDetail: "Dataset real Superstore (17 líneas)",
    samples: "1,320",
    benchmark: "Excelente (< 15% oficina y tecnología)",
    diagnostic:
      "En suministros de oficina, mobiliario y tecnología, las órdenes corporativas presentan ciclos mensuales y trimestrales que LightGBM captura con menor error que ROP.",
  },
};

const featureImportanceData = [
  { feature: "rolling_mean_30", label: "Media Móvil 30d", score: 1086 },
  { feature: "rolling_mean_7", label: "Media Móvil 7d", score: 936 },
  { feature: "month", label: "Mes del Año (Estacional)", score: 915 },
  { feature: "day_of_month", label: "Día del Mes (Quincena)", score: 757 },
  { feature: "day_of_week", label: "Día de Semana (Fin Sem)", score: 715 },
  { feature: "lag_14", label: "Rezago 14 Días", score: 677 },
  { feature: "lag_7", label: "Rezago 7 Días", score: 659 },
  { feature: "lag_28", label: "Rezago 28 Días", score: 655 },
];

export default function AnalyticsView({ tenantId = 1, period = "Mes" }: AnalyticsViewProps) {
  const [experiments, setExperiments] = useState<BacktestExperiment[]>([]);
  const [activeTab, setActiveTab] = useState<"forecast" | "features" | "backtest">("forecast");
  const [tenantProducts, setTenantProducts] = useState<Product[]>([]);

  // Granularidad y selección rápida
  const [granularity, setGranularity] = useState<"unit" | "category" | "general">("unit");
  const [selectedProductId, setSelectedProductId] = useState<number>(tenantId === 2 ? 51 : tenantId === 3 ? 76 : 1);
  const [selectedCategory, setSelectedCategory] = useState<string>("");
  const [skuSearch, setSkuSearch] = useState<string>("");
  const [skuCategoryFilter, setSkuCategoryFilter] = useState<string>("ALL");
  const [horizonDays, setHorizonDays] = useState<number>(PERIOD_TO_DAYS[period]);

  const [curveMeta, setCurveMeta] = useState<DemandCurveResponse | null>(null);
  const [loadingCurve, setLoadingCurve] = useState(false);

  const metrics = tenantMetrics[tenantId] || tenantMetrics[1];

  useEffect(() => {
    getBacktestExperiments().then(setExperiments);
  }, []);

  // Sincronizar ventana con el selector de periodo del TopBar
  useEffect(() => {
    setHorizonDays(PERIOD_TO_DAYS[period]);
  }, [period]);

  // Cargar productos del negocio activo
  useEffect(() => {
    getProducts(tenantId).then((prods) => {
      setTenantProducts(prods || []);
      setSkuSearch("");
      setSkuCategoryFilter("ALL");
      if (prods && prods.length > 0) {
        setSelectedProductId(prods[0].id);
        const firstCat = prods[0].category || "";
        setSelectedCategory(firstCat);
      }
    });
  }, [tenantId]);

  const categoriesWithCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of tenantProducts) {
      const cat = p.category || "General";
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [tenantProducts]);

  const filteredProducts = useMemo(() => {
    const q = skuSearch.trim().toLowerCase();
    return tenantProducts.filter((p) => {
      const matchCat = skuCategoryFilter === "ALL" || p.category === skuCategoryFilter;
      if (!matchCat) return false;
      if (!q) return true;
      return (
        p.sku.toLowerCase().includes(q) ||
        p.name.toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
      );
    });
  }, [tenantProducts, skuSearch, skuCategoryFilter]);

  const selectedProduct = useMemo(
    () => tenantProducts.find((p) => p.id === selectedProductId) || tenantProducts[0] || null,
    [tenantProducts, selectedProductId]
  );

  // Cargar curva desde backend para el modo activo (Unidad / Grupo / General)
  useEffect(() => {
    if (granularity === "unit" && !selectedProductId) return;
    if (granularity === "category" && !selectedCategory) return;

    let cancelled = false;
    setLoadingCurve(true);
    getDemandCurve({
      mode: granularity,
      productId: granularity === "unit" ? selectedProductId : undefined,
      category: granularity === "category" ? selectedCategory : undefined,
      tenantId,
      days: horizonDays,
    }).then((res) => {
      if (cancelled) return;
      if (res) setCurveMeta(res);
      setLoadingCurve(false);
    });

    return () => {
      cancelled = true;
    };
  }, [granularity, selectedProductId, selectedCategory, tenantId, horizonDays]);

  const handleStepProduct = (dir: -1 | 1) => {
    if (filteredProducts.length === 0) return;
    const idx = filteredProducts.findIndex((p) => p.id === selectedProductId);
    const nextIdx = idx < 0 ? 0 : (idx + dir + filteredProducts.length) % filteredProducts.length;
    setSelectedProductId(filteredProducts[nextIdx].id);
  };

  const curveData = curveMeta?.data || [];

  return (
    <div className="space-y-6">
      {/* View Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Analítica Predictiva y Motor Machine Learning
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Evaluación empírica del modelo LightGBM con 15 variables predictivas y validación Walk-Forward
          </p>
        </div>

        {/* View mode toggle */}
        <div className="flex items-center bg-white p-1 rounded-full border border-neutral-200/60 shadow-xs text-xs font-semibold overflow-x-auto max-w-full">
          <button
            type="button"
            onClick={() => setActiveTab("forecast")}
            className={`px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "forecast" ? "bg-neutral-900 text-white shadow-xs" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Curva de Demanda
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("features")}
            className={`px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "features" ? "bg-neutral-900 text-white shadow-xs" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Importancia de Variables
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("backtest")}
            className={`px-3 py-1.5 rounded-full transition-all cursor-pointer whitespace-nowrap ${
              activeTab === "backtest" ? "bg-neutral-900 text-white shadow-xs" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Bitácora de Experimentos
          </button>
        </div>
      </div>

      {/* Model Performance Scorecards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#18181B] text-white rounded-2xl p-5 shadow-md flex flex-col justify-between min-h-[125px]">
          <div>
            <span className="text-neutral-400 text-xs font-semibold block">
              {curveMeta?.wmape_window !== undefined ? `WMAPE Ventana (${horizonDays}d)` : "Error WMAPE (Precisión)"}
            </span>
            <div className="text-2xl font-bold text-white mt-1">
              {curveMeta?.wmape_window !== undefined ? `${curveMeta.wmape_window}%` : metrics.wmape}
            </div>
          </div>
          <div className="text-emerald-400 text-xs font-semibold flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {curveMeta?.rop_wmape_window !== undefined
                ? `ROP estático: ${curveMeta.rop_wmape_window}%`
                : metrics.benchmark}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div>
            <span className="text-neutral-500 text-xs font-semibold block">Error Cuadrático Medio (RMSE)</span>
            <div className="text-2xl font-bold text-neutral-900 mt-1">{metrics.rmse}</div>
          </div>
          <span className="text-neutral-400 text-xs">Desviación estándar de error diario</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div>
            <span className="text-neutral-500 text-xs font-semibold block">Mitigación de Quiebre</span>
            <div className="text-2xl font-bold text-emerald-600 mt-1">{metrics.mitigation}</div>
          </div>
          <span className="text-emerald-700 text-xs font-medium">{metrics.mitigationDetail}</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div>
            <span className="text-neutral-500 text-xs font-semibold block">Cobertura Analizada</span>
            <div className="text-2xl font-bold text-neutral-900 mt-1">
              {curveMeta?.sku_count ?? 1} <span className="text-sm font-semibold text-neutral-400">SKU(s)</span>
            </div>
          </div>
          <span className="text-neutral-400 text-xs truncate">
            {curveMeta?.scope_label || `${metrics.samples} registros de test`}
          </span>
        </div>
      </div>

      {/* Tab 1: Demand curve comparison */}
      {activeTab === "forecast" && (
        <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
          {/* Top Title & Legend */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div>
              <h3 className="font-bold text-base text-neutral-900">
                Comparativa: Ventas Reales vs Pronóstico LightGBM vs Modelo ROP Estático
              </h3>
              <p className="text-xs text-neutral-400">
                Analiza la curva por producto individual, por grupo de categoría o de forma general en el negocio.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <span className="flex items-center gap-1.5 text-neutral-900 font-bold">
                <span className="w-3 h-0.5 bg-neutral-900" /> Venta Real
              </span>
              <span className="flex items-center gap-1.5 text-emerald-600 font-bold">
                <span className="w-3 h-0.5 bg-emerald-600" /> Inferencia LightGBM
              </span>
              <span className="flex items-center gap-1.5 text-rose-500 font-medium">
                <span className="w-3 h-0.5 bg-rose-400 border-dashed" /> ROP Tradicional
              </span>
            </div>
          </div>

          {/* Controls Bar: Granularity (Unidad / Grupo / General) + Horizon + Active Model Badge */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-2 pb-3 border-y border-neutral-100">
            {/* 3 Granularity Modes */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-neutral-100 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setGranularity("unit")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    granularity === "unit"
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>Por Unidad (SKU)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity("category")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    granularity === "category"
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Por Grupo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setGranularity("general")}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all cursor-pointer ${
                    granularity === "general"
                      ? "bg-neutral-900 text-white shadow-xs"
                      : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>General</span>
                </button>
              </div>

              {/* Horizon quick pills */}
              <div className="inline-flex items-center bg-neutral-50 border border-neutral-200/80 p-0.5 rounded-xl text-[11px] font-semibold">
                {[7, 15, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setHorizonDays(d)}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      horizonDays === d
                        ? "bg-white text-neutral-900 shadow-2xs border border-neutral-200/80"
                        : "text-neutral-500 hover:text-neutral-900"
                    }`}
                  >
                    {d}d
                  </button>
                ))}
              </div>
            </div>

            {/* Active Model Info Pill */}
            <div className="flex items-center gap-2 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-200/80 self-start md:self-auto">
              {loadingCurve ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-emerald-600" />
              )}
              <span className="truncate max-w-[260px] sm:max-w-none">
                {curveMeta?.model_used || "LightGBM Activo"}
              </span>
            </div>
          </div>

          {/* Mode-Specific Fast Selector */}
          {granularity === "unit" && (
            <div className="p-3.5 rounded-2xl bg-neutral-50/90 border border-neutral-200/70 space-y-3">
              {/* Top row: Search input + active SKU + Prev/Next */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={skuSearch}
                    onChange={(e) => setSkuSearch(e.target.value)}
                    placeholder="Buscar producto rápido por SKU, nombre o categoría..."
                    className="w-full pl-8 pr-8 py-2 rounded-xl bg-white border border-neutral-200 text-xs font-medium text-neutral-900 placeholder:text-neutral-400 focus:outline-none focus:border-neutral-400"
                  />
                  {skuSearch && (
                    <button
                      type="button"
                      onClick={() => setSkuSearch("")}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Selected SKU & quick prev/next navigation */}
                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                  {selectedProduct && (
                    <span className="text-[11px] font-bold text-neutral-800 bg-white px-2.5 py-1.5 rounded-xl border border-neutral-200 truncate max-w-[220px]">
                      {selectedProduct.sku} · {selectedProduct.name}
                    </span>
                  )}
                  <div className="inline-flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleStepProduct(-1)}
                      title="Producto anterior"
                      aria-label="Producto anterior"
                      className="w-8 h-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepProduct(1)}
                      title="Siguiente producto"
                      aria-label="Siguiente producto"
                      className="w-8 h-8 rounded-lg bg-white border border-neutral-200 flex items-center justify-center text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100 cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Category quick-filter pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSkuCategoryFilter("ALL")}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    skuCategoryFilter === "ALL"
                      ? "bg-neutral-900 text-white"
                      : "bg-white border border-neutral-200 text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Todas ({tenantProducts.length})
                </button>
                {categoriesWithCounts.map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => setSkuCategoryFilter(c.name)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                      skuCategoryFilter === c.name
                        ? "bg-neutral-900 text-white"
                        : "bg-white border border-neutral-200 text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    {c.name} ({c.count})
                  </button>
                ))}
              </div>

              {/* Fast Clickable Product Grid (scrollable max 132px) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-1.5 max-h-[132px] overflow-y-auto pr-1">
                {filteredProducts.length > 0 ? (
                  filteredProducts.map((p) => {
                    const isSelected = p.id === selectedProductId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setSelectedProductId(p.id)}
                        className={`text-left px-2.5 py-2 rounded-xl border text-[11px] transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                          isSelected
                            ? "bg-neutral-900 text-white border-neutral-900 font-bold"
                            : "bg-white text-neutral-800 border-neutral-200/80 hover:border-neutral-400"
                        }`}
                      >
                        <div className="min-w-0">
                          <span className={`font-mono text-[10px] block ${isSelected ? "text-emerald-400" : "text-neutral-400"}`}>
                            {p.sku}
                          </span>
                          <span className="truncate block leading-tight">{p.name}</span>
                        </div>
                        <span
                          className={`text-[9px] px-1.5 py-0.5 rounded-md shrink-0 ${
                            isSelected ? "bg-white/15 text-neutral-200" : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {p.category.split(" ")[0]}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="col-span-full text-center py-4 text-xs text-neutral-400">
                    No se encontraron productos para &quot;{skuSearch}&quot;.
                  </div>
                )}
              </div>
            </div>
          )}

          {granularity === "category" && (
            <div className="p-3.5 rounded-2xl bg-neutral-50/90 border border-neutral-200/70 space-y-2">
              <span className="text-[11px] font-bold text-neutral-600 block">
                Selecciona una categoría / grupo para agregar la demanda real vs LightGBM:
              </span>
              <div className="flex flex-wrap gap-2">
                {categoriesWithCounts.map((c) => {
                  const isSelected = c.name === selectedCategory;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedCategory(c.name)}
                      className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer flex items-center gap-2 ${
                        isSelected
                          ? "bg-neutral-900 text-white border-neutral-900"
                          : "bg-white text-neutral-800 border-neutral-200 hover:border-neutral-400"
                      }`}
                    >
                      <span>{c.name}</span>
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-md ${
                          isSelected ? "bg-white/15 text-emerald-300" : "bg-neutral-100 text-neutral-500"
                        }`}
                      >
                        {c.count} SKUs
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {granularity === "general" && (
            <div className="p-3 rounded-2xl bg-neutral-50/90 border border-neutral-200/70 text-xs text-neutral-700 flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-neutral-900">Vista General Consolidada:</strong> suma diaria de demanda real, pronóstico LightGBM y línea ROP sobre los{" "}
                <strong>{tenantProducts.length} SKUs</strong> del negocio activo.
              </span>
              <span className="text-[11px] font-semibold text-neutral-500">Ventana: últimos {horizonDays} días</span>
            </div>
          )}

          {/* Chart */}
          <div className="w-full h-80 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={curveData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181B",
                    borderRadius: "14px",
                    border: "none",
                    color: "#FFFFFF",
                    fontSize: "12px",
                    boxShadow: "0 8px 24px rgba(0,0,0,0.2)",
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="real"
                  name="Venta Real"
                  stroke="#18181B"
                  strokeWidth={2.5}
                  dot={horizonDays <= 30 ? { r: 3 } : false}
                />
                <Line
                  type="monotone"
                  dataKey="lgbm"
                  name="Inferencia LightGBM"
                  stroke="#059669"
                  strokeWidth={2.5}
                  strokeDasharray="4 4"
                  dot={horizonDays <= 30 ? { r: 3 } : false}
                />
                <Line
                  type="stepAfter"
                  dataKey="rop"
                  name="ROP Tradicional"
                  stroke="#F43F5E"
                  strokeWidth={1.8}
                  strokeDasharray="2 2"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 flex flex-col sm:flex-row sm:items-center justify-between text-xs text-neutral-600 gap-2">
            <span className="font-semibold text-neutral-800 shrink-0">Diagnóstico de desempeño:</span>
            <span>{metrics.diagnostic}</span>
          </div>
        </div>
      )}

      {/* Tab 2: Feature Importance */}
      {activeTab === "features" && (
        <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
          <div>
            <h3 className="font-bold text-base text-neutral-900">
              Importancia de Variables (Feature Importance - Splits en Árboles)
            </h3>
            <p className="text-xs text-neutral-400">
              Peso relativo de cada predictor en las decisiones de corte de LightGBM (Ganancia de Información)
            </p>
          </div>

          <div className="w-full h-80 pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                layout="vertical"
                data={featureImportanceData}
                margin={{ top: 10, right: 30, left: 90, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#F3F4F6" />
                <XAxis type="number" axisLine={false} tickLine={false} tick={{ fill: "#9CA3AF", fontSize: 11 }} />
                <YAxis
                  dataKey="label"
                  type="category"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#374151", fontSize: 11, fontWeight: 600 }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#18181B",
                    borderRadius: "12px",
                    border: "none",
                    color: "#FFFFFF",
                    fontSize: "12px",
                  }}
                  formatter={(val) => [`${val} divisiones en árbol`, "Importancia"]}
                />
                <Bar dataKey="score" fill="#27272A" radius={[0, 10, 10, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {/* Tab 3: Backtest Experiments */}
      {activeTab === "backtest" && (
        <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
          <div>
            <h3 className="font-bold text-base text-neutral-900">
              Bitácora Oficial de Experimentos (Design of Experiments - DoE)
            </h3>
            <p className="text-xs text-neutral-400">
              Registro trazable de iteraciones de entrenamiento y validación sobre datos empíricos de retail
            </p>
          </div>

          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Bitácora de experimentos">
            <table className="w-full text-left text-xs min-w-[700px]">
              <thead>
                <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400 uppercase">
                  <th className="pb-3 px-3">Código</th>
                  <th className="pb-3 px-3">Ventana Train</th>
                  <th className="pb-3 px-3">Ventana Test</th>
                  <th className="pb-3 px-3">Modelo</th>
                  <th className="pb-3 px-3 text-right">WMAPE</th>
                  <th className="pb-3 px-3 text-right">RMSE</th>
                  <th className="pb-3 px-3 text-center">Quiebre Baseline</th>
                  <th className="pb-3 px-3 text-center">Quiebre IA</th>
                  <th className="pb-3 px-3 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-50">
                {experiments.map((exp) => (
                  <tr key={exp.id} className="hover:bg-neutral-50/60">
                    <td className="py-3 px-3 font-mono font-bold text-neutral-900">{exp.experiment_code}</td>
                    <td className="py-3 px-3 text-neutral-600">
                      {exp.train_start} al {exp.train_end}
                    </td>
                    <td className="py-3 px-3 text-neutral-600">
                      {exp.test_start} al {exp.test_end}
                    </td>
                    <td className="py-3 px-3 font-semibold text-neutral-800">{exp.model_type}</td>
                    <td className="py-3 px-3 text-right font-extrabold text-emerald-600">{exp.wmape}%</td>
                    <td className="py-3 px-3 text-right font-bold text-neutral-700">{exp.rmse}</td>
                    <td className="py-3 px-3 text-center text-rose-600 font-semibold">{exp.stockout_rate_baseline}%</td>
                    <td className="py-3 px-3 text-center text-emerald-700 font-extrabold">{exp.stockout_rate_model}%</td>
                    <td className="py-3 px-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                        {exp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
