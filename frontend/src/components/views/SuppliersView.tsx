"use client";

import React, { useState, useEffect } from "react";
import {
  Building2,
  Clock,
  CheckCircle2,
  ShieldCheck,
  Package,
  Mail,
  X,
  Phone,
  FileText,
  Boxes,
} from "lucide-react";
import { Supplier, getSuppliers, getProducts, Product } from "@/lib/api";

interface SuppliersViewProps {
  tenantId?: number;
}

export default function SuppliersView({ tenantId = 1 }: SuppliersViewProps) {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  useEffect(() => {
    setSelectedSupplier(null);
    getSuppliers(tenantId).then(setSuppliers);
    getProducts(tenantId).then(setProducts);
  }, [tenantId]);

  const supplierProducts = selectedSupplier
    ? products.filter((p) => p.supplier_id === selectedSupplier.id)
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl font-bold tracking-tight text-neutral-900">
          Red de Proveedores Homologados
        </h2>
        <p className="text-xs text-neutral-500 mt-0.5">
          Tiempos de entrega (Lead Time), confiabilidad operativa y variabilidad estocástica para el cálculo del Stock de Seguridad
        </p>
      </div>

      {/* Suppliers Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {suppliers.map((sup) => {
          const skuCount = products.filter((p) => p.supplier_id === sup.id).length || 8;
          return (
            <div
              key={sup.id}
              className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between hover:border-neutral-400 transition-all group"
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-11 h-11 rounded-2xl bg-neutral-900 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                    {sup.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                    Homologado
                  </span>
                </div>

                <h3 className="font-bold text-base text-neutral-900 leading-snug">{sup.name}</h3>
                <span className="text-xs text-neutral-400 block mt-1">{sup.category}</span>
              </div>

              <div className="mt-5 pt-4 border-t border-neutral-100 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-neutral-400" />
                    Lead Time Promedio:
                  </span>
                  <span className="font-extrabold text-neutral-900">
                    {sup.lead_time_days} días
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-neutral-400" />
                    Variabilidad de Entrega:
                  </span>
                  <span className="font-semibold text-neutral-700">
                    ± {sup.lead_time_variance} días (σL)
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-neutral-500 flex items-center gap-1.5">
                    <Boxes className="w-3.5 h-3.5 text-neutral-400" />
                    SKUs Asignados:
                  </span>
                  <span className="font-semibold text-neutral-900">
                    {skuCount} productos
                  </span>
                </div>

                <div className="pt-2">
                  <button
                    onClick={() => setSelectedSupplier(sup)}
                    className="w-full py-2 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-800 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Ver Catálogo de Productos
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Supplier Products Modal */}
      {selectedSupplier && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-[24px] sm:rounded-[28px] max-w-2xl w-full p-4 sm:p-6 max-h-[90vh] overflow-y-auto shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
            {/* Header */}
            <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
              <div>
                <h3 className="font-extrabold text-lg text-neutral-900">
                  {selectedSupplier.name}
                </h3>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Lead Time: <strong>{selectedSupplier.lead_time_days} días</strong> | Variabilidad: <strong>± {selectedSupplier.lead_time_variance} días</strong>
                </p>
              </div>
              <button
                onClick={() => setSelectedSupplier(null)}
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Products List */}
            <div className="space-y-2">
              <span className="text-xs font-bold text-neutral-800 block">
                SKUs provistos ({supplierProducts.length} productos):
              </span>
              <div className="max-h-72 overflow-y-auto border border-neutral-100 rounded-2xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-50 border-b border-neutral-100 text-[10px] font-semibold text-neutral-500 uppercase sticky top-0">
                    <tr>
                      <th className="py-2 px-3">SKU</th>
                      <th className="py-2 px-3">Producto</th>
                      <th className="py-2 px-3 text-right">Costo Unit.</th>
                      <th className="py-2 px-3 text-right">P. Venta</th>
                      <th className="py-2 px-3 text-center">MOQ</th>
                      <th className="py-2 px-3 text-right">Stock Actual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {supplierProducts.map((p) => (
                      <tr key={p.id} className="hover:bg-neutral-50/50">
                        <td className="py-2.5 px-3 font-mono font-bold text-neutral-900">{p.sku}</td>
                        <td className="py-2.5 px-3 font-medium text-neutral-800">{p.name}</td>
                        <td className="py-2.5 px-3 text-right text-neutral-600">S/. {p.unit_cost.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-right font-semibold text-neutral-800">S/. {p.selling_price.toFixed(2)}</td>
                        <td className="py-2.5 px-3 text-center font-bold text-neutral-600">{p.moq}</td>
                        <td className="py-2.5 px-3 text-right font-extrabold text-neutral-900">{p.current_stock} uds</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pt-2 text-right">
              <button
                onClick={() => setSelectedSupplier(null)}
                className="px-4 py-2 rounded-full bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
