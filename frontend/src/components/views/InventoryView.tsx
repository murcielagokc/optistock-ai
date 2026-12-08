"use client";

import React, { useState, useEffect } from "react";
import { Search, AlertTriangle, CheckCircle2, TrendingUp, Filter, Boxes, X, Plus, PackageCheck } from "lucide-react";
import { Product, getProducts } from "@/lib/api";

interface InventoryViewProps {
  searchQuery?: string;
  tenantId?: number;
}

export default function InventoryView({ searchQuery = "", tenantId = 1 }: InventoryViewProps) {
  const [products, setProducts] = useState<Product[]>([]);
  const [localSearch, setLocalSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("TODAS");
  const [stockFilter, setStockFilter] = useState<"ALL" | "CRITICAL" | "LOW" | "OPTIMAL">("ALL");
  const [selectedSku, setSelectedSku] = useState<Product | null>(null);
  const [adjustAmount, setAdjustAmount] = useState(24);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    setSelectedCategory("TODAS");
    setStockFilter("ALL");
    setLocalSearch("");
    getProducts(tenantId).then((data) => {
      setProducts(data);
      setLoading(false);
    });
  }, [tenantId]);

  const normalizeText = (val: string) =>
    val
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const normalizedQuery = normalizeText(localSearch || searchQuery);

  const categories = [
    "TODAS",
    ...Array.from(new Set(products.map((p) => p.category).filter(Boolean))),
  ];

  const filteredProducts = products.filter((p) => {
    const matchesCat = selectedCategory === "TODAS" || p.category === selectedCategory;
    const matchesSearch =
      !normalizedQuery ||
      normalizeText(p.sku || "").includes(normalizedQuery) ||
      normalizeText(p.name || "").includes(normalizedQuery) ||
      normalizeText(p.category || "").includes(normalizedQuery) ||
      normalizeText(p.supplier_name || "").includes(normalizedQuery);

    const isCritical = p.current_stock < 15;
    const isLow = p.current_stock >= 15 && p.current_stock <= 30;
    const isOptimal = p.current_stock > 30;

    const matchesStock =
      stockFilter === "ALL" ||
      (stockFilter === "CRITICAL" && isCritical) ||
      (stockFilter === "LOW" && isLow) ||
      (stockFilter === "OPTIMAL" && isOptimal);

    return matchesCat && matchesSearch && matchesStock;
  });

  const criticalCount = products.filter((p) => p.current_stock < 15).length;
  const lowCount = products.filter((p) => p.current_stock >= 15 && p.current_stock <= 30).length;
  const totalStockValue = products.reduce((acc, p) => acc + p.current_stock * p.unit_cost, 0);

  const handleAdjustStock = () => {
    if (!selectedSku) return;
    setProducts((prev) =>
      prev.map((p) =>
        p.id === selectedSku.id
          ? { ...p, current_stock: p.current_stock + adjustAmount }
          : p
      )
    );
    setSelectedSku((prev) => (prev ? { ...prev, current_stock: prev.current_stock + adjustAmount } : null));
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Inventario & Catálogo de SKUs ({products.length} Productos)
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Monitoreo en tiempo real de existencias físicas, puntos de reorden y parámetros de compra por SKU
          </p>
        </div>

        {/* Buscador funcional de Inventario (SKU, producto, categoría o proveedor) */}
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 w-full sm:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder="Buscar SKU, producto o proveedor..."
              className="pl-9 pr-8 py-2.5 sm:py-2 bg-white rounded-full text-xs font-medium text-neutral-800 placeholder-neutral-400 shadow-[0_1px_3px_rgba(0,0,0,0.05)] border border-neutral-200/70 focus:outline-none focus:ring-2 focus:ring-neutral-400/25 w-full sm:w-72 transition-all"
            />
            {localSearch && (
              <button
                type="button"
                onClick={() => setLocalSearch("")}
                aria-label="Limpiar búsqueda"
                className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-800 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          {normalizedQuery && (
            <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-neutral-900 text-white whitespace-nowrap">
              {filteredProducts.length} {filteredProducts.length === 1 ? "resultado" : "resultados"}
            </span>
          )}
        </div>
      </div>

      {/* Quick Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-neutral-200/60 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 block">Total Catálogo</span>
          <div className="text-xl font-bold text-neutral-900 mt-0.5">{products.length} SKUs</div>
          <span className="text-[10px] text-neutral-500">{Math.max(0, categories.length - 1)} categorías activas</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200/60 shadow-xs cursor-pointer hover:border-rose-300 transition-colors" onClick={() => setStockFilter("CRITICAL")}>
          <span className="text-[11px] font-semibold text-rose-500 block">Stock Crítico (&lt; 15 uds)</span>
          <div className="text-xl font-bold text-rose-600 mt-0.5">{criticalCount} SKUs</div>
          <span className="text-[10px] text-rose-500">Riesgo inminente de quiebre</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200/60 shadow-xs cursor-pointer hover:border-amber-300 transition-colors" onClick={() => setStockFilter("LOW")}>
          <span className="text-[11px] font-semibold text-amber-500 block">Stock Bajo (15 - 30 uds)</span>
          <div className="text-xl font-bold text-amber-600 mt-0.5">{lowCount} SKUs</div>
          <span className="text-[10px] text-amber-500">Cerca al punto de reorden</span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-neutral-200/60 shadow-xs">
          <span className="text-[11px] font-semibold text-neutral-400 block">Valorización de Almacén</span>
          <div className="text-xl font-bold text-neutral-900 mt-0.5">
            S/. {totalStockValue.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <span className="text-[10px] text-neutral-500">Costo total inmovilizado</span>
        </div>
      </div>

      {/* Category Pills & Stock Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Category Filter */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs font-semibold">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-full transition-all whitespace-nowrap cursor-pointer ${
                selectedCategory === cat
                  ? "bg-neutral-800 text-white shadow-xs"
                  : "bg-white text-neutral-600 hover:text-neutral-900 border border-neutral-200/50"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Stock Level Selector */}
        <div className="flex items-center gap-1 bg-white p-1 rounded-full border border-neutral-200/60 shadow-xs text-[11px] font-semibold">
          <button
            onClick={() => setStockFilter("ALL")}
            className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              stockFilter === "ALL" ? "bg-neutral-800 text-white" : "text-neutral-500 hover:text-neutral-900"
            }`}
          >
            Todos ({products.length})
          </button>
          <button
            onClick={() => setStockFilter("CRITICAL")}
            className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              stockFilter === "CRITICAL" ? "bg-rose-600 text-white" : "text-rose-600 hover:bg-rose-50"
            }`}
          >
            Críticos ({criticalCount})
          </button>
          <button
            onClick={() => setStockFilter("OPTIMAL")}
            className={`px-2.5 py-1 rounded-full transition-all cursor-pointer ${
              stockFilter === "OPTIMAL" ? "bg-emerald-700 text-white" : "text-emerald-700 hover:bg-emerald-50"
            }`}
          >
            Óptimos
          </button>
        </div>
      </div>

      {/* Mobile Stacked Cards (< md) */}
      <div className="md:hidden space-y-2.5">
        {filteredProducts.length === 0 ? (
          <div className="bg-white rounded-2xl p-6 text-center text-xs text-neutral-400 border border-neutral-200/60">
            No se encontraron productos con ese criterio.
          </div>
        ) : (
          filteredProducts.map((p) => {
            const isCritical = p.current_stock < 15;
            const isWarning = p.current_stock >= 15 && p.current_stock <= 30;
            return (
              <div
                key={p.id}
                className="bg-white rounded-2xl p-4 border border-neutral-200/70 shadow-2xs space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] font-bold text-neutral-500 block">{p.sku}</span>
                    <h3 className="text-sm font-bold text-neutral-900 leading-snug">{p.name}</h3>
                    <span className="text-[11px] text-neutral-500">{p.category}</span>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center gap-1 font-bold px-2.5 py-1 rounded-full text-[11px] ${
                      isCritical
                        ? "bg-rose-100 text-rose-800"
                        : isWarning
                        ? "bg-amber-100 text-amber-800"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {isCritical && <AlertTriangle className="w-3 h-3 text-rose-600" aria-hidden="true" />}
                    {p.current_stock} u.
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-100 text-[11px]">
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Costo</span>
                    <span className="font-semibold text-neutral-800">S/. {p.unit_cost.toFixed(2)}</span>
                  </div>
                  <div>
                    <span className="text-neutral-400 block text-[10px]">Venta</span>
                    <span className="font-semibold text-neutral-800">S/. {p.selling_price.toFixed(2)}</span>
                  </div>
                  <div className="text-right">
                    <span className="text-neutral-400 block text-[10px]">MOQ</span>
                    <span className="font-semibold text-neutral-800">{p.moq} u.</span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-[11px] text-neutral-500 truncate">
                    {p.supplier_name || "Proveedor asignado"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedSku(p)}
                    className="px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-800 font-semibold text-[11px] shrink-0 cursor-pointer"
                  >
                    Ajustar stock
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Products Table Card (md+) */}
      <div className="hidden md:block bg-white rounded-[24px] p-5 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
        <div
          tabIndex={0}
          role="region"
          aria-label="Tabla de inventario de productos"
          className="overflow-x-auto -mx-1 px-1"
        >
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead>
              <tr className="border-b border-neutral-100 text-[11px] font-semibold text-neutral-400">
                <th className="pb-3 px-2">SKU</th>
                <th className="pb-3 px-3">Producto</th>
                <th className="pb-3 px-3">Categoría</th>
                <th className="pb-3 px-3 text-right">Stock Físico</th>
                <th className="pb-3 px-3 text-right">Costo Unit.</th>
                <th className="pb-3 px-3 text-right">Precio Venta</th>
                <th className="pb-3 px-3 text-center">Margen</th>
                <th className="pb-3 px-3 text-center">MOQ</th>
                <th className="pb-3 px-3">Proveedor</th>
                <th className="pb-3 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-50">
              {filteredProducts.map((p) => {
                const margin = (((p.selling_price - p.unit_cost) / p.selling_price) * 100).toFixed(0);
                const isCritical = p.current_stock < 15;
                const isWarning = p.current_stock >= 15 && p.current_stock <= 30;

                return (
                  <tr key={p.id} className="hover:bg-neutral-50/70 transition-colors">
                    {/* SKU */}
                    <td className="py-3 px-2 font-mono font-bold text-neutral-700 text-[11px]">
                      {p.sku}
                    </td>

                    {/* Name */}
                    <td className="py-3 px-3 font-semibold text-neutral-900">
                      {p.name}
                    </td>

                    {/* Category */}
                    <td className="py-3 px-3 text-neutral-500">
                      {p.category}
                    </td>

                    {/* Current Stock */}
                    <td className="py-3 px-3 text-right">
                      <span
                        className={`inline-flex items-center gap-1 font-extrabold px-2.5 py-0.5 rounded-full text-[11px] ${
                          isCritical
                            ? "bg-rose-100 text-rose-800"
                            : isWarning
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        {isCritical && <AlertTriangle className="w-3 h-3 text-rose-600" />}
                        {p.current_stock} uds
                      </span>
                    </td>

                    {/* Unit Cost */}
                    <td className="py-3 px-3 text-right text-neutral-600">
                      S/. {p.unit_cost.toFixed(2)}
                    </td>

                    {/* Selling Price */}
                    <td className="py-3 px-3 text-right font-medium text-neutral-800">
                      S/. {p.selling_price.toFixed(2)}
                    </td>

                    {/* Gross Margin */}
                    <td className="py-3 px-3 text-center font-bold text-neutral-700">
                      {margin}%
                    </td>

                    {/* MOQ */}
                    <td className="py-3 px-3 text-center font-semibold text-neutral-600">
                      {p.moq}
                    </td>

                    {/* Supplier */}
                    <td className="py-3 px-3 text-neutral-600 text-[11px] truncate max-w-[140px]">
                      {p.supplier_name}
                    </td>

                    {/* Action */}
                    <td className="py-3 px-3 text-right">
                      <button
                        onClick={() => setSelectedSku(p)}
                        className="px-2.5 py-1 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-700 font-semibold text-[11px] transition-colors cursor-pointer"
                      >
                        Ficha SKU
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SKU Detail / Adjust Modal */}
      {selectedSku && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] sm:rounded-[28px] max-w-lg w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
              <div>
                <span className="font-mono font-bold text-xs text-neutral-400 block">
                  {selectedSku.sku}
                </span>
                <h3 className="font-extrabold text-base text-neutral-900 mt-0.5">
                  {selectedSku.name}
                </h3>
                <span className="text-xs text-neutral-500">{selectedSku.category}</span>
              </div>
              <button
                onClick={() => setSelectedSku(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Logistics Parameters Grid */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                <span className="text-neutral-400 text-[10px] font-bold block uppercase">Stock Actual</span>
                <span className="text-lg font-extrabold text-neutral-900 mt-1 block">
                  {selectedSku.current_stock} unidades
                </span>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                <span className="text-neutral-400 text-[10px] font-bold block uppercase">Pedido Mínimo (MOQ)</span>
                <span className="text-lg font-extrabold text-neutral-900 mt-1 block">
                  {selectedSku.moq} unidades
                </span>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                <span className="text-neutral-400 text-[10px] font-bold block uppercase">Costo Unitario</span>
                <span className="text-lg font-extrabold text-neutral-900 mt-1 block">
                  S/. {selectedSku.unit_cost.toFixed(2)}
                </span>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-100">
                <span className="text-neutral-400 text-[10px] font-bold block uppercase">Precio de Venta</span>
                <span className="text-lg font-extrabold text-neutral-900 mt-1 block">
                  S/. {selectedSku.selling_price.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Quick stock arrival simulation */}
            <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                <PackageCheck className="w-4 h-4 text-emerald-700" />
                <span>Simular Recepción Física de Mercadería</span>
              </div>
              <p className="text-[11px] text-emerald-700 leading-snug">
                Registra el ingreso de un lote para verificar cómo se recalculan los puntos de reorden en tiempo real.
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(Number(e.target.value))}
                  min={1}
                  className="w-24 px-3 py-1.5 bg-white rounded-xl border border-emerald-300 text-xs font-bold text-neutral-900"
                />
                <button
                  onClick={handleAdjustStock}
                  className="px-4 py-1.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ingresar +{adjustAmount} uds</span>
                </button>
              </div>
            </div>

            {/* Footer */}
            <div className="pt-2 text-right">
              <button
                onClick={() => setSelectedSku(null)}
                className="px-4 py-2 rounded-full bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Cerrar Ficha
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
