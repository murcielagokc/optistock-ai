"use client";

import React, { useState, useEffect } from "react";
import {
  Cpu,
  Play,
  Rocket,
  FlaskConical,
  Building2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  ArrowUpRight,
  Layers,
  Database,
  Sparkles,
  Store,
  Pill,
  Hammer,
} from "lucide-react";
import {
  AdminOverview,
  MLModelVersion,
  ModelTestResult,
  getAdminOverview,
  getMLVersions,
  trainMLModel,
  testMLModel,
  deployMLModel,
} from "@/lib/api";

interface AdminMLOpsViewProps {
  onInspectBusiness: (tenantId: number) => void;
  onModelDeployed?: (versionTag: string) => void;
}

export default function AdminMLOpsView({
  onInspectBusiness,
  onModelDeployed,
}: AdminMLOpsViewProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [versions, setVersions] = useState<MLModelVersion[]>([]);
  const [loading, setLoading] = useState(true);

  // Train form state
  const [modelName, setModelName] = useState("");
  const [scope, setScope] = useState("ALL");
  const [architecture, setArchitecture] = useState("HIERARCHICAL_MULTI_LEVEL");
  const [nEstimators, setNEstimators] = useState(160);
  const [learningRate, setLearningRate] = useState(0.05);
  const [numLeaves, setNumLeaves] = useState(24);
  const [maxDepth, setMaxDepth] = useState(6);
  const [autoDeploy, setAutoDeploy] = useState(false);
  const [isTraining, setIsTraining] = useState(false);

  // Test form state
  const [testVersionId, setTestVersionId] = useState<number>(2);
  const [testTenantId, setTestTenantId] = useState<number>(1);
  const [testDays, setTestDays] = useState<number>(60);
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ModelTestResult | null>(null);

  // Deploy & feedback state
  const [deployingId, setDeployingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    const [ov, vs] = await Promise.all([getAdminOverview(), getMLVersions()]);
    if (ov) setOverview(ov);
    if (vs && vs.versions) {
      setVersions(vs.versions);
      if (vs.versions.length > 0 && !vs.versions.some((v) => v.id === testVersionId)) {
        setTestVersionId(vs.versions[0].id);
      }
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTraining(true);
    setFeedback(null);
    try {
      const res = await trainMLModel({
        name: modelName.trim() || undefined,
        scope,
        architecture,
        n_estimators: nEstimators,
        learning_rate: learningRate,
        num_leaves: numLeaves,
        max_depth: maxDepth,
        auto_deploy: autoDeploy,
      });
      setFeedback({
        type: "success",
        text: `Entrenamiento completado (${res.training_seconds}s): versión "${res.version_tag}" registrada con WMAPE ${res.wmape}% y RMSE ${res.rmse} uds.${autoDeploy ? " Desplegada automáticamente en RAM." : ""}`,
      });
      setModelName("");
      await loadData();
      if (res.id) setTestVersionId(res.id);
      if (autoDeploy && onModelDeployed) onModelDeployed(res.version_tag);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Error durante el entrenamiento." });
    } finally {
      setIsTraining(false);
    }
  };

  const handleRunTest = async () => {
    setIsTesting(true);
    setFeedback(null);
    try {
      const res = await testMLModel(testVersionId, testTenantId, testDays);
      setTestResult(res);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Error al evaluar el modelo." });
    } finally {
      setIsTesting(false);
    }
  };

  const handleDeploy = async (versionId: number) => {
    setDeployingId(versionId);
    setFeedback(null);
    try {
      const res = await deployMLModel(versionId);
      setFeedback({
        type: "success",
        text: `Versión "${res.version_tag}" desplegada en caliente (Hot-Swap RAM). Todas las predicciones de clientes usan ahora este algoritmo.`,
      });
      await loadData();
      if (onModelDeployed) onModelDeployed(res.version_tag);
    } catch (err: any) {
      setFeedback({ type: "error", text: err?.message || "Error al desplegar la versión." });
    } finally {
      setDeployingId(null);
    }
  };

  const getBizIcon = (industry: string) => {
    if (industry.includes("FARMACIA")) return <Pill className="w-4 h-4 text-indigo-600" />;
    if (industry.includes("FERRETERIA")) return <Hammer className="w-4 h-4 text-amber-600" />;
    return <Store className="w-4 h-4 text-emerald-600" />;
  };

  const activeVersion = versions.find((v) => v.status === "DEPLOYED") || versions[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Consola de Administración & Control MLOps
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Supervisa todos los negocios registrados, ejecuta pruebas de backtesting, entrena nuevas versiones de LightGBM y despliégalas en caliente.
          </p>
        </div>
        <button
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-neutral-200/80 text-xs font-bold text-neutral-700 hover:bg-neutral-50 shadow-xs cursor-pointer self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Actualizar estado</span>
        </button>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-center justify-between shadow-xs ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-900"
              : "bg-rose-50 border-rose-200 text-rose-900"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer">
            Cerrar
          </button>
        </div>
      )}

      {/* 4 Global Admin KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#18181B] text-white rounded-[24px] p-5 shadow-md flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-400 text-xs font-semibold">Modelo Activo en Producción</span>
            <Rocket className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-lg font-extrabold tracking-tight text-white mt-1 truncate">
            {activeVersion?.version_tag || overview?.ram_info?.version_tag || "v2.0-hierarchical"}
          </div>
          <span className="text-emerald-400 text-[11px] font-semibold">
            WMAPE {activeVersion?.wmape ?? 11.73}% • En memoria RAM
          </span>
        </div>

        <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 text-xs font-semibold">Negocios Registrados</span>
            <Building2 className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">{overview?.total_businesses ?? 3}</div>
          <span className="text-neutral-400 text-[11px]">Cuentas multi-tenant activas</span>
        </div>

        <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 text-xs font-semibold">Catálogo & Histórico Total</span>
            <Database className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">
            {(overview?.total_sales_records ?? 127800).toLocaleString("es-PE")}
          </div>
          <span className="text-neutral-400 text-[11px]">{overview?.total_skus ?? 100} SKUs monitoreados</span>
        </div>

        <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 text-xs font-semibold">Versiones Registradas</span>
            <Layers className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">{versions.length}</div>
          <span className="text-neutral-400 text-[11px]">Artefactos LightGBM (.joblib)</span>
        </div>
      </div>

      {/* Section 1: All Registered Businesses */}
      <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-neutral-900">Negocios en la Plataforma</h3>
            <p className="text-xs text-neutral-400">
              Vista consolidada de clientes. Haz clic en "Inspeccionar" para revisar su inventario, analítica y órdenes.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(overview?.businesses || []).map((biz) => (
            <div
              key={biz.id}
              className="p-4 rounded-2xl border border-neutral-200/80 bg-neutral-50/50 hover:bg-white hover:border-neutral-300 transition-all flex flex-col justify-between space-y-4"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-white border border-neutral-200/70 flex items-center justify-center shadow-2xs">
                      {getBizIcon(biz.industry)}
                    </div>
                    <div>
                      <span className="text-xs font-bold text-neutral-900 block leading-tight">{biz.name}</span>
                      <span className="text-[10px] font-semibold text-neutral-400 uppercase">{biz.industry}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                  <div className="bg-white rounded-xl p-2 border border-neutral-100">
                    <span className="text-[10px] text-neutral-400 block">SKUs</span>
                    <span className="text-xs font-bold text-neutral-900">{biz.products_count}</span>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-neutral-100">
                    <span className="text-[10px] text-neutral-400 block">Críticos</span>
                    <span className="text-xs font-bold text-rose-600">{biz.critical_stock_count}</span>
                  </div>
                  <div className="bg-white rounded-xl p-2 border border-neutral-100">
                    <span className="text-[10px] text-neutral-400 block">Órdenes</span>
                    <span className="text-xs font-bold text-emerald-700">{biz.orders_count}</span>
                  </div>
                </div>

                <div className="text-[11px] text-neutral-500 flex items-center justify-between pt-1">
                  <span>Ventas históricas: {biz.sales_records_count.toLocaleString("es-PE")}</span>
                  <span className="font-mono font-semibold text-neutral-700">
                    S/. {biz.orders_total_amount.toLocaleString("es-PE", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <button
                onClick={() => onInspectBusiness(biz.id)}
                className="w-full py-2 px-3 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
              >
                <span>Inspeccionar negocio</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Train New Version + Quick Test Lab (2 columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Left: Train New Model (7 cols) */}
        <form
          onSubmit={handleTrain}
          className="lg:col-span-7 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4"
        >
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-neutral-900" />
              <h3 className="font-bold text-sm text-neutral-900">Entrenar Nueva Versión del Algoritmo (LightGBM)</h3>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              Walk-Forward 80/20
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Nombre descriptivo (opcional)</label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Ej. LightGBM Multi-Rubro Calibrado"
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-900 bg-neutral-50/50 focus:bg-white focus:outline-none"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Datos de entrenamiento (Alcance)</label>
              <select
                value={scope}
                onChange={(e) => setScope(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white focus:outline-none cursor-pointer"
              >
                <option value="ALL">Todos los negocios (127,800 registros)</option>
                <option value="TENANT_1">Solo Supermercado San Marcos</option>
                <option value="TENANT_2">Solo Boticas & Salud Vida</option>
                <option value="TENANT_3">Solo Ferretería & Materiales Andina</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Arquitectura</label>
              <select
                value={architecture}
                onChange={(e) => setArchitecture(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white focus:outline-none cursor-pointer"
              >
                <option value="HIERARCHICAL_MULTI_LEVEL">Jerárquico (Bloques por Categoría + Global)</option>
                <option value="GLOBAL_LGBM">Global Único (Cross-Series)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Árboles (n_est)</label>
                <input
                  type="number"
                  min={50}
                  max={400}
                  step={10}
                  value={nEstimators}
                  onChange={(e) => setNEstimators(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Learning Rate</label>
                <input
                  type="number"
                  min={0.01}
                  max={0.2}
                  step={0.01}
                  value={learningRate}
                  onChange={(e) => setLearningRate(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Num Leaves</label>
                <input
                  type="number"
                  min={8}
                  max={64}
                  value={numLeaves}
                  onChange={(e) => setNumLeaves(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Max Depth</label>
                <input
                  type="number"
                  min={3}
                  max={12}
                  value={maxDepth}
                  onChange={(e) => setMaxDepth(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
                />
              </div>
            </div>

            <div className="flex items-center pt-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-neutral-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoDeploy}
                  onChange={(e) => setAutoDeploy(e.target.checked)}
                  className="rounded accent-neutral-900 w-4 h-4"
                />
                <span>Desplegar automáticamente al finalizar</span>
              </label>
            </div>
          </div>

          <button
            type="submit"
            disabled={isTraining}
            className="w-full py-3 px-4 rounded-2xl bg-[#18181B] hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isTraining ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Entrenando árboles LightGBM (evaluando test ciego 20%)...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ejecutar Entrenamiento y Registrar Nueva Versión</span>
              </>
            )}
          </button>
        </form>

        {/* Right: Quick Backtest Sandbox (5 cols) */}
        <div className="lg:col-span-5 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-indigo-600" />
                <h3 className="font-bold text-sm text-neutral-900">Correr Prueba de Evaluación</h3>
              </div>
              <span className="text-[10px] font-semibold text-neutral-400">Backtest en vivo</span>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Versión a probar</label>
                <select
                  value={testVersionId}
                  onChange={(e) => setTestVersionId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white cursor-pointer"
                >
                  {versions.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.version_tag} ({v.status === "DEPLOYED" ? "ACTIVO" : "LISTO"}) — WMAPE {v.wmape}%
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-neutral-600 block">Negocio objetivo</label>
                  <select
                    value={testTenantId}
                    onChange={(e) => setTestTenantId(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white cursor-pointer"
                  >
                    <option value={1}>Supermercado</option>
                    <option value={2}>Boticas & Salud</option>
                    <option value={3}>Ferretería Andina</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-bold text-neutral-600 block">Ventana (días)</label>
                  <select
                    value={testDays}
                    onChange={(e) => setTestDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white cursor-pointer"
                  >
                    <option value={30}>Últimos 30 días</option>
                    <option value={60}>Últimos 60 días</option>
                    <option value={90}>Últimos 90 días</option>
                  </select>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRunTest}
                disabled={isTesting || versions.length === 0}
                className="w-full py-2.5 px-4 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 font-bold text-xs transition-all flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Evaluando muestras...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Ejecutar Prueba sobre Negocio</span>
                  </>
                )}
              </button>
            </div>

            {testResult && (
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-neutral-900">Resultado: {testResult.version_tag}</span>
                  <span className="font-mono text-neutral-500">{testResult.inference_ms} ms inferencia</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="bg-white p-2 rounded-xl border border-neutral-100">
                    <span className="text-[9px] text-neutral-400 block">WMAPE IA</span>
                    <span className="text-sm font-extrabold text-neutral-900">{testResult.wmape}%</span>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-neutral-100">
                    <span className="text-[9px] text-neutral-400 block">WMAPE ROP</span>
                    <span className="text-sm font-bold text-neutral-500">{testResult.baseline_rop_wmape}%</span>
                  </div>
                  <div className="bg-white p-2 rounded-xl border border-neutral-100">
                    <span className="text-[9px] text-neutral-400 block">RMSE</span>
                    <span className="text-sm font-bold text-neutral-900">{testResult.rmse} u.</span>
                  </div>
                </div>
                <p className="text-[10px] text-neutral-500">
                  Evaluado sobre {testResult.samples_evaluated.toLocaleString("es-PE")} registros reales ({testResult.eval_days} días).
                  {testResult.improvement_vs_rop_pct > 0
                    ? ` Mejora de ${testResult.improvement_vs_rop_pct}% frente a promedio móvil estático.`
                    : " Sugerencia: entrena una versión específica para este rubro si deseas reducir aún más el WMAPE."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 3: Model Version Registry & Deploy Table */}
      <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-neutral-900">Registro de Versiones & Despliegue a Producción</h3>
            <p className="text-xs text-neutral-400">
              Cambia en caliente (Hot-Swap en RAM) la versión del algoritmo que utilizan todos los clientes para generar sus órdenes.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto -mx-1 px-1">
          <table className="w-full min-w-[680px] text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-3">Versión / Nombre</th>
                <th className="py-3 px-3">Alcance</th>
                <th className="py-3 px-3">WMAPE</th>
                <th className="py-3 px-3">RMSE / MAE</th>
                <th className="py-3 px-3">Peso</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 px-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100 text-xs">
              {versions.map((v) => {
                const isDeployed = v.status === "DEPLOYED";
                return (
                  <tr key={v.id} className={isDeployed ? "bg-emerald-50/40" : "hover:bg-neutral-50/60"}>
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-bold text-neutral-900 block">{v.version_tag}</span>
                      <span className="text-[11px] text-neutral-500">{v.name}</span>
                    </td>
                    <td className="py-3.5 px-3">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700">
                        {v.scope}
                      </span>
                    </td>
                    <td className="py-3.5 px-3 font-extrabold text-neutral-900">{v.wmape}%</td>
                    <td className="py-3.5 px-3 text-neutral-600">
                      {v.rmse} u. / {v.mae} u.
                    </td>
                    <td className="py-3.5 px-3 font-mono text-[11px] text-neutral-500">
                      {v.artifact_size_mb ? `${v.artifact_size_mb} MB` : "—"}
                    </td>
                    <td className="py-3.5 px-3">
                      {isDeployed ? (
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          DESPLEGADO
                        </span>
                      ) : (
                        <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-600">
                          LISTO
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right">
                      {isDeployed ? (
                        <span className="text-[11px] font-semibold text-emerald-700">En producción</span>
                      ) : (
                        <button
                          onClick={() => handleDeploy(v.id)}
                          disabled={deployingId === v.id || !v.artifact_exists}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-[11px] font-bold transition-all cursor-pointer disabled:opacity-50"
                        >
                          {deployingId === v.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Rocket className="w-3 h-3 text-emerald-400" />
                          )}
                          <span>Desplegar</span>
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
