"use client";

import React, { useState, useEffect, useMemo } from "react";
import {
  Cpu,
  Play,
  Rocket,
  FlaskConical,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  RefreshCw,
  Layers,
  Database,
  Activity,
  CalendarRange,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  AdminOverview,
  AdminBusinessSummary,
  MLModelVersion,
  ModelTestResult,
  getAdminOverview,
  getMLVersions,
  trainMLModel,
  testMLModel,
  deployMLModel,
} from "@/lib/api";

interface AdminMLOpsViewProps {
  period?: "Día" | "Semana" | "Mes" | "Año";
  currentTenantId?: number;
  onModelDeployed?: (versionTag: string) => void;
}

interface PeriodPreset {
  label: string;
  trainStart: string;
  trainEnd: string;
  testStart: string;
  testEnd: string;
}

const PERIOD_TO_OVERVIEW_DAYS: Record<"Día" | "Semana" | "Mes" | "Año", number> = {
  "Día": 1,
  "Semana": 7,
  "Mes": 30,
  "Año": 365,
};

const PERIOD_TO_TEST_DAYS: Record<"Día" | "Semana" | "Mes" | "Año", number> = {
  "Día": 7,
  "Semana": 15,
  "Mes": 30,
  "Año": 90,
};

function addDaysIso(isoDate: string, deltaDays: number): string {
  const dt = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(dt.getTime())) return isoDate;
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

function daysBetween(startIso: string, endIso: string): number {
  const a = new Date(`${startIso}T00:00:00Z`).getTime();
  const b = new Date(`${endIso}T00:00:00Z`).getTime();
  if (Number.isNaN(a) || Number.isNaN(b) || b < a) return 0;
  return Math.round((b - a) / 86400000) + 1;
}

function buildWalkForwardPresets(biz?: AdminBusinessSummary | null): PeriodPreset[] {
  if (!biz || !biz.date_min || !biz.date_max) return [];
  const dMin = biz.date_min;
  const dMax = biz.date_max;
  const years = biz.available_years || [];
  const presets: PeriodPreset[] = [];

  if (years.length >= 3) {
    // Corridas anuales Walk-Forward (ej. 2013-2014 -> 2015, 2013-2015 -> 2016, 2013-2016 -> 2017)
    const firstY = years[0];
    for (let i = 2; i < years.length; i++) {
      const prevY = years[i - 1];
      const testY = years[i];
      const tEnd = `${prevY}-12-31`;
      const teStart = `${testY}-01-01`;
      const teEnd = testY === years[years.length - 1] ? dMax : `${testY}-12-31`;
      if (teStart <= teEnd) {
        presets.push({
          label: `${firstY}–${prevY} → ${testY}`,
          trainStart: dMin,
          trainEnd: tEnd,
          testStart: teStart,
          testEnd: teEnd,
        });
      }
    }
    // Últimos 12m -> Trimestre subsiguiente
    const teStartQ = addDaysIso(dMax, -89);
    const trEndQ = addDaysIso(teStartQ, -1);
    const trStartQ = addDaysIso(trEndQ, -364) < dMin ? dMin : addDaysIso(trEndQ, -364);
    if (trStartQ < trEndQ && teStartQ <= dMax) {
      presets.push({
        label: "12m → Sig. 90d",
        trainStart: trStartQ,
        trainEnd: trEndQ,
        testStart: teStartQ,
        testEnd: dMax,
      });
    }
  } else {
    // Catálogo de ~1 año (ej. UCI Online Retail 2010-12 a 2011-12): 6m -> 3m, 9m -> 3m
    const totalD = daysBetween(dMin, dMax);
    if (totalD >= 180) {
      const trEnd1 = addDaysIso(dMin, Math.round(totalD * 0.55));
      const teStart1 = addDaysIso(trEnd1, 1);
      const teEnd1 = addDaysIso(teStart1, Math.min(89, Math.round(totalD * 0.25)));
      presets.push({
        label: "Primeros 6m → Sig. 3m",
        trainStart: dMin,
        trainEnd: trEnd1,
        testStart: teStart1,
        testEnd: teEnd1 > dMax ? dMax : teEnd1,
      });

      const teStart2 = addDaysIso(dMax, -89);
      const trEnd2 = addDaysIso(teStart2, -1);
      if (dMin < trEnd2) {
        presets.push({
          label: "Primeros 9m → Últ. 3m",
          trainStart: dMin,
          trainEnd: trEnd2,
          testStart: teStart2,
          testEnd: dMax,
        });
      }
    }
  }
  return presets;
}

export default function AdminMLOpsView({
  period = "Mes",
  currentTenantId = 1,
  onModelDeployed,
}: AdminMLOpsViewProps) {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [versions, setVersions] = useState<MLModelVersion[]>([]);
  const [loading, setLoading] = useState(true);

  // Train form state
  const [modelName, setModelName] = useState("");
  const [scope, setScope] = useState("TENANT_1");
  const [splitMode, setSplitMode] = useState<"PERIOD_DATES" | "RELATIVE_WINDOW" | "RATIO">("PERIOD_DATES");
  const [trainStart, setTrainStart] = useState("2013-01-01");
  const [trainEnd, setTrainEnd] = useState("2014-12-31");
  const [testStart, setTestStart] = useState("2015-01-01");
  const [testEnd, setTestEnd] = useState("2015-12-31");
  const [trainWindowDays, setTrainWindowDays] = useState(365);
  const [testWindowDays, setTestWindowDays] = useState(90);
  const [trainRatio, setTrainRatio] = useState(0.8);

  const [architecture, setArchitecture] = useState("BATCH_50_HIERARCHICAL");
  const [batchSize, setBatchSize] = useState(50);
  const [nEstimators, setNEstimators] = useState(300);
  const [learningRate, setLearningRate] = useState(0.05);
  const [numLeaves, setNumLeaves] = useState(48);
  const [maxDepth, setMaxDepth] = useState(8);
  const [minChildSamples, setMinChildSamples] = useState(25);
  const [activePreset, setActivePreset] = useState<"fast" | "balanced" | "precision" | "custom">("balanced");
  const [autoDeploy, setAutoDeploy] = useState(false);
  const [isTraining, setIsTraining] = useState(false);
  const [lastTrainResult, setLastTrainResult] = useState<any | null>(null);

  // Test form state
  const [testVersionId, setTestVersionId] = useState<number>(2);
  const [testTenantId, setTestTenantId] = useState<number>(currentTenantId);
  const [testWindowMode, setTestWindowMode] = useState<"recent" | "period">("recent");
  const [testDays, setTestDays] = useState<number>(PERIOD_TO_TEST_DAYS[period]);
  const [evalStartDate, setEvalStartDate] = useState<string>("2016-01-01");
  const [evalEndDate, setEvalEndDate] = useState<string>("2016-12-31");
  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<ModelTestResult | null>(null);

  // Deploy & feedback state
  const [deployingId, setDeployingId] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const overviewDays = PERIOD_TO_OVERVIEW_DAYS[period];
  const businesses = overview?.businesses || [];

  const loadData = async (daysOverride?: number) => {
    setLoading(true);
    const [ov, vs] = await Promise.all([
      getAdminOverview(daysOverride ?? overviewDays),
      getMLVersions(),
    ]);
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
    setTestDays(PERIOD_TO_TEST_DAYS[period]);
    loadData(PERIOD_TO_OVERVIEW_DAYS[period]);
  }, [period]);

  useEffect(() => {
    setTestTenantId(currentTenantId);
  }, [currentTenantId]);

  const selectedBusiness = useMemo(() => {
    if (!scope.startsWith("TENANT_")) return null;
    const tid = Number(scope.replace("TENANT_", ""));
    return businesses.find((b) => b.id === tid) || null;
  }, [businesses, scope]);

  const testBusiness = useMemo(
    () => businesses.find((b) => b.id === testTenantId) || businesses[0] || null,
    [businesses, testTenantId]
  );

  const walkForwardPresets = useMemo(
    () => buildWalkForwardPresets(selectedBusiness),
    [selectedBusiness]
  );

  // Cuando cambia el alcance (scope), adaptar automáticamente el modo temporal y fechas reales del negocio
  useEffect(() => {
    if (scope === "ALL") {
      if (splitMode === "PERIOD_DATES") {
        setSplitMode("RELATIVE_WINDOW");
      }
      return;
    }
    if (selectedBusiness) {
      const presets = buildWalkForwardPresets(selectedBusiness);
      if (presets.length > 0) {
        const first = presets[0];
        setTrainStart(first.trainStart);
        setTrainEnd(first.trainEnd);
        setTestStart(first.testStart);
        setTestEnd(first.testEnd);
      } else if (selectedBusiness.date_min && selectedBusiness.date_max) {
        const mid = addDaysIso(
          selectedBusiness.date_min,
          Math.round(daysBetween(selectedBusiness.date_min, selectedBusiness.date_max) * 0.75)
        );
        setTrainStart(selectedBusiness.date_min);
        setTrainEnd(mid);
        setTestStart(addDaysIso(mid, 1));
        setTestEnd(selectedBusiness.date_max);
      }
    }
  }, [scope, selectedBusiness?.id]);

  // Sincronizar fechas por defecto del panel de evaluación con el negocio objetivo
  useEffect(() => {
    if (!testBusiness?.date_max) return;
    const years = testBusiness.available_years || [];
    if (years.length >= 2) {
      const lastY = years[years.length - 1];
      setEvalStartDate(`${lastY}-01-01`);
      setEvalEndDate(testBusiness.date_max);
    } else {
      setEvalStartDate(addDaysIso(testBusiness.date_max, -89));
      setEvalEndDate(testBusiness.date_max);
    }
  }, [testBusiness?.id]);

  const applyPreset = (preset: "fast" | "balanced" | "precision") => {
    setActivePreset(preset);
    if (preset === "fast") {
      setNEstimators(120);
      setLearningRate(0.06);
      setNumLeaves(24);
      setMaxDepth(6);
      setMinChildSamples(20);
    } else if (preset === "balanced") {
      setNEstimators(300);
      setLearningRate(0.05);
      setNumLeaves(48);
      setMaxDepth(8);
      setMinChildSamples(25);
    } else {
      setNEstimators(500);
      setLearningRate(0.03);
      setNumLeaves(63);
      setMaxDepth(10);
      setMinChildSamples(30);
    }
  };

  const dynamicScopeInfo = useMemo(() => {
    let totalSkus = 0;
    let totalRecords = 0;
    let totalSpanDays = 365;
    let label = "Todos los negocios";

    if (scope === "ALL") {
      totalSkus = overview?.total_skus || 0;
      totalRecords = overview?.total_sales_records || 0;
      totalSpanDays = 1460;
    } else if (selectedBusiness) {
      totalSkus = selectedBusiness.products_count || 0;
      totalRecords = selectedBusiness.sales_records_count || 0;
      totalSpanDays = Math.max(
        1,
        daysBetween(selectedBusiness.date_min || "", selectedBusiness.date_max || "") ||
          selectedBusiness.distinct_days ||
          365
      );
      label = selectedBusiness.name;
    }

    let trainRows = 0;
    let testRows = 0;
    let badgeText = "Walk-Forward";

    if (splitMode === "PERIOD_DATES" && selectedBusiness) {
      const trD = daysBetween(trainStart, trainEnd);
      const teD = daysBetween(testStart, testEnd);
      const rowsPerDay = totalRecords / Math.max(1, totalSpanDays);
      trainRows = Math.min(totalRecords, Math.round(trD * rowsPerDay));
      testRows = Math.min(Math.max(0, totalRecords - trainRows), Math.round(teD * rowsPerDay));
      badgeText = `${trainStart.slice(0, 7)}..${trainEnd.slice(0, 7)} → ${testStart.slice(0, 7)}..${testEnd.slice(0, 7)}`;
    } else if (splitMode === "RELATIVE_WINDOW") {
      const fracTotal = Math.min(1, (trainWindowDays + testWindowDays) / Math.max(1, totalSpanDays));
      const usedRows = Math.round(totalRecords * fracTotal);
      trainRows = Math.round(usedRows * (trainWindowDays / Math.max(1, trainWindowDays + testWindowDays)));
      testRows = Math.max(0, usedRows - trainRows);
      badgeText = `${trainWindowDays}d → ${testWindowDays}d`;
    } else {
      trainRows = Math.round(totalRecords * trainRatio);
      testRows = Math.max(0, totalRecords - trainRows);
      badgeText = `${Math.round(trainRatio * 100)}/${Math.round((1 - trainRatio) * 100)}`;
    }

    const usedRecords = trainRows + testRows;
    const safeBatch = Math.max(5, Math.min(500, batchSize || 50));
    const batches = totalSkus > 0 ? Math.ceil(totalSkus / safeBatch) : 0;

    const baseGlobalSec = Math.max(1, (usedRecords / 180000) * (nEstimators / 200));
    const estSec =
      architecture === "BATCH_50_HIERARCHICAL"
        ? Math.round(baseGlobalSec + totalSkus * 0.055 * (nEstimators / 250))
        : architecture === "HIERARCHICAL_MULTI_LEVEL"
        ? Math.round(baseGlobalSec * 1.5)
        : Math.round(baseGlobalSec);

    const scaleTag =
      usedRecords >= 350000
        ? "Gran volumen en esta corrida (recomendado: 250–400 árboles, 36–63 hojas)"
        : usedRecords >= 40000
        ? "Volumen medio en esta corrida (recomendado: 180–300 árboles, 24–48 hojas)"
        : "Corrida compacta (recomendado: 120–180 árboles, 16–24 hojas)";

    return {
      totalSkus,
      totalRecords,
      usedRecords,
      trainRows,
      testRows,
      batches,
      label,
      estSec,
      scaleTag,
      badgeText,
    };
  }, [
    overview,
    scope,
    selectedBusiness,
    splitMode,
    trainStart,
    trainEnd,
    testStart,
    testEnd,
    trainWindowDays,
    testWindowDays,
    trainRatio,
    batchSize,
    nEstimators,
    architecture,
  ]);

  const handleTrain = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsTraining(true);
    setFeedback(null);
    setLastTrainResult(null);
    try {
      const res = await trainMLModel({
        name: modelName.trim() || undefined,
        scope,
        architecture,
        batch_size: architecture === "BATCH_50_HIERARCHICAL" ? batchSize : undefined,
        split_mode: splitMode,
        train_start: splitMode === "PERIOD_DATES" ? trainStart : undefined,
        train_end: splitMode === "PERIOD_DATES" ? trainEnd : undefined,
        test_start: splitMode === "PERIOD_DATES" ? testStart : undefined,
        test_end: splitMode === "PERIOD_DATES" ? testEnd : undefined,
        train_window_days: splitMode === "RELATIVE_WINDOW" ? trainWindowDays : undefined,
        test_window_days: splitMode === "RELATIVE_WINDOW" ? testWindowDays : undefined,
        train_ratio: trainRatio,
        n_estimators: nEstimators,
        learning_rate: learningRate,
        num_leaves: numLeaves,
        max_depth: maxDepth,
        min_child_samples: minChildSamples,
        auto_deploy: autoDeploy,
      });

      setLastTrainResult(res);
      const batchInfo =
        res.batches_count > 0
          ? ` (${res.batches_count} lote(s) de ${res.batch_size} SKUs: ${res.sku_models_count} unit. + ${res.category_models_count} grupos + 1 global)`
          : "";
      setFeedback({
        type: "success",
        text: `Corrida completada en ${res.training_seconds}s: "${res.version_tag}"${batchInfo} · Train ${res.train_start}..${res.train_end} → Test ${res.test_start}..${res.test_end} · WMAPE IA ${res.wmape}% vs ROP ${res.baseline_rop_wmape}% (-${res.improvement_vs_rop_pct}% error).`,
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
      const res = await testMLModel(
        testVersionId,
        testTenantId,
        testDays,
        testWindowMode === "period" ? evalStartDate : undefined,
        testWindowMode === "period" ? evalEndDate : undefined
      );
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

  const activeVersion = versions.find((v) => v.status === "DEPLOYED") || versions[0];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-neutral-900">
            Consola de Administración y Control MLOps
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Entrena por periodos temporales Walk-Forward (Train → Subsiguiente) en lotes dinámicos de 50 SKUs, compara contra la realidad y despliega en caliente.
          </p>
        </div>
        <div className="flex items-center gap-2 self-start">
          <span className="px-3 py-1.5 rounded-full bg-neutral-100 border border-neutral-200/80 text-[11px] font-semibold text-neutral-700">
            Periodo activo: {period} ({overviewDays === 1 ? "último día" : `últimos ${overviewDays} días`})
          </span>
          <button
            type="button"
            onClick={() => loadData()}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-white border border-neutral-200/80 text-xs font-bold text-neutral-700 hover:bg-neutral-50 shadow-xs cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Actualizar</span>
          </button>
        </div>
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
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-[11px] opacity-70 hover:opacity-100 cursor-pointer ml-3 shrink-0"
          >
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
            WMAPE {activeVersion?.wmape ?? 11.73}% · En memoria RAM
          </span>
        </div>

        <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 text-xs font-semibold">Demanda Real ({period})</span>
            <Activity className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">
            {(overview?.period_sales_units ?? 0).toLocaleString("es-PE")}{" "}
            <span className="text-xs font-semibold text-neutral-400">uds</span>
          </div>
          <span className="text-neutral-400 text-[11px]">
            Ventana de {overviewDays === 1 ? "1 día" : `${overviewDays} días`} ({overview?.total_businesses ?? 0} rubros)
          </span>
        </div>

        <div className="bg-white rounded-[24px] p-5 border border-neutral-200/60 shadow-xs flex flex-col justify-between min-h-[125px]">
          <div className="flex items-center justify-between">
            <span className="text-neutral-500 text-xs font-semibold">Catálogo e Histórico Total</span>
            <Database className="w-4 h-4 text-neutral-400" />
          </div>
          <div className="text-2xl font-bold text-neutral-900">
            {(overview?.total_sales_records ?? 0).toLocaleString("es-PE")}
          </div>
          <span className="text-neutral-400 text-[11px]">
            {(overview?.total_skus ?? 0).toLocaleString("es-PE")} SKUs reales ·{" "}
            {overview?.total_skus ? Math.ceil(overview.total_skus / 50) : 0} lotes de 50
          </span>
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

      {/* Section 1: Train New Version + Quick Test Lab (2 columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
        {/* Left: Train New Model (7 cols) */}
        <form
          onSubmit={handleTrain}
          className="lg:col-span-7 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Cpu className="w-4 h-4 text-neutral-900" />
              <h3 className="font-bold text-sm text-neutral-900">Entrenar Nueva Versión del Algoritmo (LightGBM)</h3>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {dynamicScopeInfo.badgeText}
            </span>
          </div>

          {/* Row 1: Alcance dinámico a ancho completo */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-neutral-600 block">
              Datos de entrenamiento (Alcance dinámico — 100% reales)
            </label>
            <select
              value={scope}
              onChange={(e) => {
                const next = e.target.value;
                setScope(next);
                if (next === "ALL") {
                  setSplitMode("RELATIVE_WINDOW");
                } else {
                  setSplitMode("PERIOD_DATES");
                }
              }}
              className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white focus:outline-none cursor-pointer"
            >
              {businesses.map((biz) => (
                <option key={biz.id} value={`TENANT_${biz.id}`}>
                  {biz.name} — {biz.products_count.toLocaleString("es-PE")} SKUs ·{" "}
                  {biz.sales_records_count.toLocaleString("es-PE")} reg. ({biz.date_min?.slice(0, 4)}–{biz.date_max?.slice(0, 4)})
                </option>
              ))}
              <option value="ALL">
                Todos los negocios — {(overview?.total_skus ?? 0).toLocaleString("es-PE")} SKUs ·{" "}
                {(overview?.total_sales_records ?? 0).toLocaleString("es-PE")} registros
              </option>
            </select>
          </div>

          {/* Row 2: Bloque de Selección Temporal (Train → Periodo Subsiguiente) */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <CalendarRange className="w-3.5 h-3.5 text-neutral-700" />
                <span className="text-[11px] font-bold text-neutral-800">
                  Periodo de Entrenamiento → Periodo Subsiguiente (Comparación)
                </span>
              </div>
              <div className="inline-flex bg-white p-0.5 rounded-lg border border-neutral-200 text-[10px] font-semibold">
                {scope !== "ALL" && (
                  <button
                    type="button"
                    onClick={() => setSplitMode("PERIOD_DATES")}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                      splitMode === "PERIOD_DATES" ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"
                    }`}
                  >
                    Fechas exactas
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSplitMode("RELATIVE_WINDOW")}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    splitMode === "RELATIVE_WINDOW" ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Ventana móvil
                </button>
                <button
                  type="button"
                  onClick={() => setSplitMode("RATIO")}
                  className={`px-2 py-1 rounded-md cursor-pointer transition-colors ${
                    splitMode === "RATIO" ? "bg-neutral-900 text-white" : "text-neutral-600 hover:text-neutral-900"
                  }`}
                >
                  Porcentaje
                </button>
              </div>
            </div>

            {splitMode === "PERIOD_DATES" && selectedBusiness && (
              <div className="space-y-2.5">
                {/* Atajos Walk-Forward dinámicos según años reales del negocio */}
                {walkForwardPresets.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold text-neutral-500">Corridas sugeridas:</span>
                    {walkForwardPresets.map((p) => {
                      const isSel =
                        trainStart === p.trainStart &&
                        trainEnd === p.trainEnd &&
                        testStart === p.testStart &&
                        testEnd === p.testEnd;
                      return (
                        <button
                          key={p.label}
                          type="button"
                          onClick={() => {
                            setTrainStart(p.trainStart);
                            setTrainEnd(p.trainEnd);
                            setTestStart(p.testStart);
                            setTestEnd(p.testEnd);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border transition-colors cursor-pointer ${
                            isSel
                              ? "bg-neutral-900 text-white border-neutral-900"
                              : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* 4 selectores de fecha reales: Entrenamiento -> Subsiguiente */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="bg-white p-2.5 rounded-xl border border-neutral-200/80 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-neutral-500 block">
                      1. Periodo de Entrenamiento (Pasado)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        min={selectedBusiness.date_min}
                        max={selectedBusiness.date_max}
                        value={trainStart}
                        onChange={(e) => setTrainStart(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-900"
                      />
                      <input
                        type="date"
                        min={selectedBusiness.date_min}
                        max={selectedBusiness.date_max}
                        value={trainEnd}
                        onChange={(e) => {
                          const val = e.target.value;
                          setTrainEnd(val);
                          if (val >= testStart) {
                            setTestStart(addDaysIso(val, 1));
                          }
                        }}
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 text-[11px] font-semibold text-neutral-900"
                      />
                    </div>
                  </div>

                  <div className="bg-white p-2.5 rounded-xl border border-emerald-200/90 space-y-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wide text-emerald-700 block">
                      2. Periodo Subsiguiente (Predicción vs Real)
                    </span>
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        min={addDaysIso(trainEnd, 1)}
                        max={selectedBusiness.date_max}
                        value={testStart}
                        onChange={(e) => setTestStart(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-emerald-200 text-[11px] font-semibold text-neutral-900"
                      />
                      <input
                        type="date"
                        min={testStart}
                        max={selectedBusiness.date_max}
                        value={testEnd}
                        onChange={(e) => setTestEnd(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-emerald-200 text-[11px] font-semibold text-neutral-900"
                      />
                    </div>
                  </div>
                </div>
                <p className="text-[10px] text-neutral-500">
                  Histórico disponible en {selectedBusiness.name}:{" "}
                  <strong>{selectedBusiness.date_min}</strong> al <strong>{selectedBusiness.date_max}</strong>. Solo se cargan los datos de esta ventana.
                </p>
              </div>
            )}

            {splitMode === "RELATIVE_WINDOW" && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "6m → Sig. 1m", tr: 180, te: 30 },
                    { label: "12m → Sig. 3m", tr: 365, te: 90 },
                    { label: "24m → Sig. 6m", tr: 730, te: 180 },
                    { label: "24m → Sig. 12m", tr: 730, te: 365 },
                  ].map((w) => {
                    const isSel = trainWindowDays === w.tr && testWindowDays === w.te;
                    return (
                      <button
                        key={w.label}
                        type="button"
                        onClick={() => {
                          setTrainWindowDays(w.tr);
                          setTestWindowDays(w.te);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold border cursor-pointer ${
                          isSel
                            ? "bg-neutral-900 text-white border-neutral-900"
                            : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                        }`}
                      >
                        {w.label}
                      </button>
                    );
                  })}
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-neutral-600 block">Días de entrenamiento</label>
                    <input
                      type="number"
                      min={30}
                      max={1800}
                      step={30}
                      value={trainWindowDays}
                      onChange={(e) => setTrainWindowDays(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-neutral-200 bg-white text-xs font-bold text-neutral-900"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-emerald-700 block">Días subsiguientes a predecir</label>
                    <input
                      type="number"
                      min={7}
                      max={365}
                      step={7}
                      value={testWindowDays}
                      onChange={(e) => setTestWindowDays(Number(e.target.value))}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-emerald-200 bg-white text-xs font-bold text-neutral-900"
                    />
                  </div>
                </div>
              </div>
            )}

            {splitMode === "RATIO" && (
              <div className="flex flex-wrap items-center gap-2">
                {[0.7, 0.8, 0.85, 0.9].map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setTrainRatio(r)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      trainRatio === r
                        ? "bg-neutral-900 text-white border-neutral-900"
                        : "bg-white text-neutral-700 border-neutral-200 hover:border-neutral-400"
                    }`}
                  >
                    {Math.round(r * 100)}% Train / {Math.round((1 - r) * 100)}% Subsiguiente
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Row 3: Nombre + Perfil rápido */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-6 space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Nombre descriptivo (opcional)</label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                placeholder="Ej. EXP-03 Supermercado 2013-2015 → 2016"
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-medium text-neutral-900 bg-neutral-50/50 focus:bg-white focus:outline-none"
              />
            </div>
            <div className="sm:col-span-6 space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Perfil de hiperparámetros</label>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "fast", label: "Rápido" },
                    { id: "balanced", label: "Balanceado" },
                    { id: "precision", label: "Fino" },
                  ] as const
                ).map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => applyPreset(pr.id)}
                    className={`py-2 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer ${
                      activePreset === pr.id
                        ? "bg-neutral-900 text-white"
                        : "bg-neutral-100 text-neutral-700 hover:bg-neutral-200"
                    }`}
                  >
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Row 4: Arquitectura + Tamaño de lote */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-8 space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Arquitectura</label>
              <select
                value={architecture}
                onChange={(e) => setArchitecture(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white focus:outline-none cursor-pointer"
              >
                <option value="BATCH_50_HIERARCHICAL">
                  Jerárquico en Lotes de {batchSize} (Unitario + Grupo + Global)
                </option>
                <option value="HIERARCHICAL_MULTI_LEVEL">Jerárquico por Categoría + Global (Rápido)</option>
                <option value="GLOBAL_LGBM">Global Único (Cross-Series)</option>
              </select>
            </div>
            <div className="sm:col-span-4 space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Tamaño de lote (SKUs)</label>
              <select
                disabled={architecture !== "BATCH_50_HIERARCHICAL"}
                value={batchSize}
                onChange={(e) => setBatchSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900 bg-white disabled:bg-neutral-100 disabled:text-neutral-400 cursor-pointer"
              >
                <option value={25}>25 SKUs / lote</option>
                <option value={50}>50 SKUs / lote (Rec.)</option>
                <option value={100}>100 SKUs / lote</option>
                <option value={250}>250 SKUs / lote</option>
                <option value={500}>500 SKUs / lote</option>
              </select>
            </div>
          </div>

          {/* Row 5: 5 Hiperparámetros */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Árboles (n_est)</label>
              <input
                type="number"
                min={50}
                max={1000}
                step={20}
                value={nEstimators}
                onChange={(e) => {
                  setNEstimators(Number(e.target.value));
                  setActivePreset("custom");
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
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
                onChange={(e) => {
                  setLearningRate(Number(e.target.value));
                  setActivePreset("custom");
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Num Leaves</label>
              <input
                type="number"
                min={8}
                max={128}
                value={numLeaves}
                onChange={(e) => {
                  setNumLeaves(Number(e.target.value));
                  setActivePreset("custom");
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
              />
            </div>
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Max Depth</label>
              <input
                type="number"
                min={-1}
                max={16}
                value={maxDepth}
                onChange={(e) => {
                  setMaxDepth(Number(e.target.value));
                  setActivePreset("custom");
                }}
                title="-1 para profundidad controlada por Num Leaves"
                className="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
              />
            </div>
            <div className="space-y-1 col-span-2 sm:col-span-1">
              <label className="text-[11px] font-bold text-neutral-600 block">Min Child</label>
              <input
                type="number"
                min={5}
                max={200}
                step={5}
                value={minChildSamples}
                onChange={(e) => {
                  setMinChildSamples(Number(e.target.value));
                  setActivePreset("custom");
                }}
                className="w-full px-2.5 py-2 rounded-xl border border-neutral-200 text-xs font-bold text-neutral-900"
              />
            </div>
          </div>

          {/* Dynamic Execution Plan Preview */}
          <div className="p-3.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-[11px] text-neutral-600 space-y-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-neutral-200/70">
                <span className="text-[10px] text-neutral-400 block">Muestras estimadas en corrida</span>
                <span className="font-bold text-neutral-900">
                  ~{dynamicScopeInfo.trainRows.toLocaleString("es-PE")} train / ~{dynamicScopeInfo.testRows.toLocaleString("es-PE")} test
                </span>
              </div>
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-neutral-200/70">
                <span className="text-[10px] text-neutral-400 block">Estructura de modelos</span>
                <span className="font-bold text-neutral-900">
                  {architecture === "BATCH_50_HIERARCHICAL"
                    ? `${dynamicScopeInfo.batches} lote(s) · ${dynamicScopeInfo.totalSkus} SKUs + Grupos + Global`
                    : architecture === "HIERARCHICAL_MULTI_LEVEL"
                    ? `Grupos por categoría + 1 Global`
                    : `1 Modelo Global (${dynamicScopeInfo.totalSkus} SKUs)`}
                </span>
              </div>
              <div className="bg-white rounded-lg px-2.5 py-1.5 border border-neutral-200/70">
                <span className="text-[10px] text-neutral-400 block">Tiempo estimado local</span>
                <span className="font-bold text-emerald-700">
                  {dynamicScopeInfo.estSec >= 60
                    ? `~${Math.floor(dynamicScopeInfo.estSec / 60)}m ${dynamicScopeInfo.estSec % 60}s`
                    : `~${Math.max(2, dynamicScopeInfo.estSec)} segundos`}
                </span>
              </div>
            </div>
            <p className="text-[10.5px] text-neutral-500">
              <strong className="text-neutral-700">Sugerencia automática:</strong> {dynamicScopeInfo.scaleTag}.
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 pt-1">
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

          <button
            type="submit"
            disabled={isTraining}
            className="w-full py-3 px-4 rounded-2xl bg-[#18181B] hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
          >
            {isTraining ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Entrenando periodo seleccionado y comparando contra periodo subsiguiente...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span>Ejecutar Corrida y Comparar contra Periodo Subsiguiente</span>
              </>
            )}
          </button>

          {/* Post-training Real vs Prediction Comparison over the Subsequent Period */}
          {lastTrainResult && (
            <div className="pt-2 space-y-3 border-t border-neutral-100">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-neutral-900 block">
                    Comparativa en Periodo Subsiguiente: {lastTrainResult.test_start} al {lastTrainResult.test_end}
                  </span>
                  <span className="text-[10.5px] text-neutral-500">
                    Entrenado con {lastTrainResult.train_start} al {lastTrainResult.train_end} ({Number(lastTrainResult.train_samples).toLocaleString("es-PE")} filas) → Evaluado en {Number(lastTrainResult.test_samples).toLocaleString("es-PE")} filas subsiguientes
                  </span>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200">
                  WMAPE IA {lastTrainResult.wmape}% vs ROP {lastTrainResult.baseline_rop_wmape}% (-{lastTrainResult.improvement_vs_rop_pct}%)
                </span>
              </div>

              {Array.isArray(lastTrainResult.comparison_series) && lastTrainResult.comparison_series.length > 0 && (
                <div className="w-full h-48 bg-neutral-50/70 rounded-xl p-2 border border-neutral-200/70">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={lastTrainResult.comparison_series} margin={{ top: 8, right: 10, left: -12, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E5E7EB" />
                      <XAxis dataKey="period" axisLine={false} tickLine={false} tick={{ fill: "#6B7280", fontSize: 10 }} />
                      <YAxis axisLine={false} tickLine={false} tick={{ fill: "#6B7280", fontSize: 10 }} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#18181B",
                          borderRadius: "10px",
                          border: "none",
                          color: "#FFFFFF",
                          fontSize: "11px",
                        }}
                      />
                      <Line type="monotone" dataKey="real" name="Real (Subsiguiente)" stroke="#18181B" strokeWidth={2.2} dot={{ r: 2.5 }} />
                      <Line type="monotone" dataKey="lgbm" name="Predicción LightGBM" stroke="#059669" strokeWidth={2.2} strokeDasharray="4 4" dot={{ r: 2.5 }} />
                      <Line type="stepAfter" dataKey="rop" name="Baseline ROP" stroke="#F43F5E" strokeWidth={1.5} strokeDasharray="2 2" dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}

              {Array.isArray(lastTrainResult.batches_summary) && lastTrainResult.batches_summary.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[11px] font-bold text-neutral-700 block">
                    Desglose por lote entrenado ({lastTrainResult.batches_summary.length} lote(s))
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {lastTrainResult.batches_summary.map((b: any) => (
                      <div
                        key={b.batch_number}
                        className="p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/70 text-[11px] space-y-0.5"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-neutral-900">Lote #{b.batch_number}</span>
                          <span className="font-mono font-bold text-emerald-700">WMAPE {b.wmape}%</span>
                        </div>
                        <p className="text-neutral-500">
                          {b.sku_models_trained}/{b.sku_count} unitarios · {b.categories_count} grupos ·{" "}
                          {Number(b.train_samples).toLocaleString("es-PE")} train
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </form>

        {/* Right: Quick Backtest Sandbox (5 cols) */}
        <div className="lg:col-span-5 min-w-0 bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-neutral-900" />
                <h3 className="font-bold text-sm text-neutral-900">Correr Prueba de Evaluación</h3>
              </div>
              <span className="text-[10px] font-semibold text-neutral-400">Backtest subsiguiente</span>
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

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-neutral-600 block">Negocio objetivo</label>
                <select
                  value={testTenantId}
                  onChange={(e) => setTestTenantId(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white cursor-pointer"
                >
                  {businesses.length > 0 ? (
                    businesses.map((biz) => (
                      <option key={biz.id} value={biz.id}>
                        {biz.name} ({biz.date_min?.slice(0, 4)}–{biz.date_max?.slice(0, 4)})
                      </option>
                    ))
                  ) : (
                    <option value={1}>Supermercado San Marcos</option>
                  )}
                </select>
              </div>

              {/* Modo de ventana: Últimos N días vs Periodo Subsiguiente Exacto */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-bold text-neutral-600">Periodo a comparar</label>
                  <div className="inline-flex bg-neutral-100 p-0.5 rounded-lg text-[10px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setTestWindowMode("recent")}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        testWindowMode === "recent" ? "bg-neutral-900 text-white" : "text-neutral-600"
                      }`}
                    >
                      Últimos N días
                    </button>
                    <button
                      type="button"
                      onClick={() => setTestWindowMode("period")}
                      className={`px-2 py-0.5 rounded-md cursor-pointer ${
                        testWindowMode === "period" ? "bg-neutral-900 text-white" : "text-neutral-600"
                      }`}
                    >
                      Periodo exacto
                    </button>
                  </div>
                </div>

                {testWindowMode === "recent" ? (
                  <select
                    value={testDays}
                    onChange={(e) => setTestDays(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 bg-white cursor-pointer"
                  >
                    <option value={7}>Últimos 7 días (Día)</option>
                    <option value={15}>Últimos 15 días (Semana)</option>
                    <option value={30}>Últimos 30 días (Mes)</option>
                    <option value={60}>Últimos 60 días</option>
                    <option value={90}>Últimos 90 días (Año)</option>
                    <option value={180}>Últimos 180 días (Semestre)</option>
                    <option value={365}>Últimos 365 días (Año completo)</option>
                  </select>
                ) : (
                  <div className="space-y-2 p-2.5 rounded-xl bg-neutral-50 border border-neutral-200/80">
                    {testBusiness?.available_years && testBusiness.available_years.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {testBusiness.available_years.map((yr) => (
                          <button
                            key={yr}
                            type="button"
                            onClick={() => {
                              const s = yr === testBusiness.available_years?.[0] && testBusiness.date_min ? testBusiness.date_min : `${yr}-01-01`;
                              const e = yr === testBusiness.available_years?.[testBusiness.available_years.length - 1] && testBusiness.date_max ? testBusiness.date_max : `${yr}-12-31`;
                              setEvalStartDate(s);
                              setEvalEndDate(e);
                            }}
                            className="px-2 py-0.5 rounded-md bg-white border border-neutral-200 text-[10px] font-bold text-neutral-700 hover:bg-neutral-900 hover:text-white cursor-pointer transition-colors"
                          >
                            {yr}
                          </button>
                        ))}
                      </div>
                    )}
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        type="date"
                        min={testBusiness?.date_min}
                        max={testBusiness?.date_max}
                        value={evalStartDate}
                        onChange={(e) => setEvalStartDate(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-900"
                      />
                      <input
                        type="date"
                        min={evalStartDate}
                        max={testBusiness?.date_max}
                        value={evalEndDate}
                        onChange={(e) => setEvalEndDate(e.target.value)}
                        className="w-full px-2 py-1.5 rounded-lg border border-neutral-200 bg-white text-[11px] font-semibold text-neutral-900"
                      />
                    </div>
                  </div>
                )}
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
                    <span>Evaluando periodo...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-neutral-700" />
                    <span>Ejecutar Prueba sobre Negocio</span>
                  </>
                )}
              </button>
            </div>

            {testResult && (
              <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-200/80 space-y-2.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold text-neutral-900 truncate">{testResult.version_tag}</span>
                  <span className="font-mono text-neutral-500 shrink-0">{testResult.inference_ms} ms</span>
                </div>
                {testResult.eval_start && testResult.eval_end && (
                  <span className="text-[10px] font-semibold text-neutral-500 block">
                    Periodo evaluado: {testResult.eval_start} al {testResult.eval_end} ({testResult.eval_days} días)
                  </span>
                )}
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
                    <span className="text-[9px] text-neutral-400 block">RMSE / MAE</span>
                    <span className="text-xs font-bold text-neutral-900">
                      {testResult.rmse} / {testResult.mae}
                    </span>
                  </div>
                </div>
                <p className="text-[11px] text-neutral-600 leading-relaxed">
                  Evaluado sobre {testResult.samples_evaluated.toLocaleString("es-PE")} registros reales.
                  {testResult.improvement_vs_rop_pct > 0
                    ? ` Reducción de error del ${testResult.improvement_vs_rop_pct}% frente al promedio móvil estático (ROP).`
                    : " Sugerencia: entrena una versión específica para este rubro y periodo para reducir aún más el WMAPE."}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Section 2: Model Version Registry & Deploy Table */}
      <div className="bg-white rounded-[24px] p-4 sm:p-6 border border-neutral-200/60 shadow-[0_2px_8px_rgba(0,0,0,0.04)] space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base text-neutral-900">Registro de Versiones y Despliegue a Producción</h3>
            <p className="text-xs text-neutral-400">
              Cambia en caliente (Hot-Swap en RAM) la versión del algoritmo que utilizan todos los clientes para generar sus órdenes.
            </p>
          </div>
        </div>

        <div className="overflow-x-auto -mx-1 px-1" tabIndex={0} role="region" aria-label="Tabla de versiones de modelos">
          <table className="w-full min-w-[740px] text-left border-collapse">
            <thead>
              <tr className="border-b border-neutral-100 text-[10px] font-bold uppercase tracking-wider text-neutral-400">
                <th className="py-3 px-3">Versión / Nombre</th>
                <th className="py-3 px-3">Alcance / Periodo Train → Test</th>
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
                const skuCount = v.params?.sku_models_count;
                const catCount = v.params?.category_models_count;
                const batchCount = v.params?.batches_count;
                const trStart = v.params?.train_start;
                const trEnd = v.params?.train_end;
                const teStart = v.params?.test_start;
                const teEnd = v.params?.test_end;
                return (
                  <tr key={v.id} className={isDeployed ? "bg-emerald-50/40" : "hover:bg-neutral-50/60"}>
                    <td className="py-3.5 px-3">
                      <span className="font-mono font-bold text-neutral-900 block">{v.version_tag}</span>
                      <span className="text-[11px] text-neutral-500">{v.name}</span>
                    </td>
                    <td className="py-3.5 px-3 space-y-0.5">
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 inline-block">
                        {v.scope}
                      </span>
                      {trStart && teEnd && (
                        <span className="block text-[10px] font-mono text-neutral-600">
                          {String(trStart).slice(0, 7)}..{String(trEnd).slice(0, 7)} → {String(teStart).slice(0, 7)}..{String(teEnd).slice(0, 7)}
                        </span>
                      )}
                      {batchCount ? (
                        <span className="block text-[10px] text-neutral-400">
                          {batchCount} lote(s) · {skuCount} unit. + {catCount} grupos
                        </span>
                      ) : null}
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
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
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
                          type="button"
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
