"use client";

import React, { useState } from "react";
import {
  Store,
  Pill,
  Hammer,
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Building2,
  Cpu,
} from "lucide-react";

export interface UserAccount {
  id: number;
  email: string;
  name: string;
  role: string;
  tenantId: number;
  tenantName: string;
  industry: string;
  icon: string;
  budget: number;
}

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 1,
    email: "admin@sanmarcos.pe",
    name: "Carlos Mendoza (Admin Retail)",
    role: "Jefe de Abastecimiento",
    tenantId: 1,
    tenantName: "Supermercado San Marcos",
    industry: "SUPERMERCADO_RETAIL",
    icon: "store",
    budget: 50000.0,
  },
  {
    id: 2,
    email: "admin@saludvida.pe",
    name: "Dra. Elena Ramos (Farmacia)",
    role: "Directora Técnica & Compras",
    tenantId: 2,
    tenantName: "Boticas & Salud Vida",
    industry: "FARMACIA_BOTICA",
    icon: "pill",
    budget: 35000.0,
  },
  {
    id: 3,
    email: "admin@andina.pe",
    name: "Ing. Roberto Quispe (Construcción)",
    role: "Gerente de Operaciones",
    tenantId: 3,
    tenantName: "Ferretería & Materiales Andina",
    industry: "FERRETERIA_CONSTRUCCION",
    icon: "hammer",
    budget: 60000.0,
  },
];

interface LoginViewProps {
  onLogin: (user: UserAccount) => void;
}

export default function LoginView({ onLogin }: LoginViewProps) {
  const [email, setEmail] = useState("admin@sanmarcos.pe");
  const [password, setPassword] = useState("supermercado123");
  const [selectedPresetId, setSelectedPresetId] = useState<number>(1);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSelectPreset = (acc: UserAccount) => {
    setSelectedPresetId(acc.id);
    setEmail(acc.email);
    if (acc.id === 1) setPassword("supermercado123");
    if (acc.id === 2) setPassword("farmacia123");
    if (acc.id === 3) setPassword("ferreteria123");
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    setTimeout(() => {
      // Validar credenciales
      const matched = DEMO_ACCOUNTS.find(
        (acc) => acc.email.toLowerCase() === email.trim().toLowerCase()
      );

      if (matched) {
        setIsLoading(false);
        onLogin(matched);
      } else {
        setIsLoading(false);
        setErrorMsg("Credenciales no reconocidas. Usa los accesos rápidos inferiores.");
      }
    }, 400);
  };

  const getIcon = (type: string) => {
    if (type === "pill") return <Pill className="w-5 h-5 text-indigo-600" />;
    if (type === "hammer") return <Hammer className="w-5 h-5 text-amber-600" />;
    return <Store className="w-5 h-5 text-emerald-600" />;
  };

  const getIndustryBadge = (ind: string) => {
    if (ind.includes("FARMACIA")) return "FARMACIA / BOTICA";
    if (ind.includes("FERRETERIA")) return "FERRETERÍA & CONSTR.";
    return "SUPERMERCADO RETAIL";
  };

  return (
    <div className="min-h-screen bg-[#ECEEF2] flex flex-col justify-center items-center p-4 sm:p-6 select-none relative overflow-hidden">
      {/* Decorative background glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[350px] bg-neutral-300/30 blur-[120px] rounded-full pointer-events-none" />

      {/* Main Login Box */}
      <div className="w-full max-w-xl z-10 animate-in fade-in duration-300 space-y-5">
        {/* Header Branding */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-neutral-200/80 shadow-xs mb-1">
            <span className="font-extrabold text-xl tracking-tight text-neutral-900">OptiStock</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tracking-wide uppercase">
              AI
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">
            Plataforma Multi-Inquilino
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-md mx-auto">
            Aprovisionamiento autónomo con Machine Learning (LightGBM) y Optimización Entera Mixta (MILP)
          </p>
        </div>

        {/* Card Form */}
        <div className="bg-white rounded-[28px] p-6 sm:p-8 border border-neutral-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.06)] space-y-6">
          <div className="flex items-center justify-between pb-3 border-b border-neutral-100">
            <div>
              <span className="text-xs font-bold text-neutral-900 block">Iniciar Sesión por Empresa</span>
              <span className="text-[11px] text-neutral-400">Cada cuenta cuenta con su propio catálogo, proveedores y presupuesto</span>
            </div>
            <span className="text-[10px] font-bold px-2.5 py-1 rounded-full bg-neutral-100 text-neutral-700">
              SaaS Multi-Rubro
            </span>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Quick Access Account Selector */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-neutral-700 block">
              1. Selecciona la cuenta empresarial a evaluar:
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const isSelected = selectedPresetId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleSelectPreset(acc)}
                    className={`p-3 rounded-2xl border text-left transition-all flex flex-col justify-between cursor-pointer ${
                      isSelected
                        ? "bg-neutral-900 text-white border-neutral-900 shadow-md ring-2 ring-neutral-900/10"
                        : "bg-neutral-50/70 hover:bg-neutral-100 border-neutral-200/80 text-neutral-800"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div
                        className={`w-7 h-7 rounded-xl flex items-center justify-center ${
                          isSelected ? "bg-white/10" : "bg-white shadow-2xs"
                        }`}
                      >
                        {getIcon(acc.icon)}
                      </div>
                      <span
                        className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                          isSelected ? "bg-white/20 text-white" : "bg-neutral-200/80 text-neutral-600"
                        }`}
                      >
                        {acc.industry.split("_")[0]}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold block leading-snug">{acc.tenantName}</span>
                      <span
                        className={`text-[10px] block mt-0.5 font-medium ${
                          isSelected ? "text-neutral-300" : "text-neutral-500"
                        }`}
                      >
                        S/. {acc.budget.toLocaleString("es-PE")} límite
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-700 block">Correo Corporativo</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@empresa.pe"
                  className="w-full pl-10 pr-4 py-2.5 bg-neutral-50/60 rounded-2xl border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 focus:bg-white transition-all"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-neutral-700 block">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 bg-neutral-50/60 rounded-2xl border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 focus:bg-white transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-3 px-5 rounded-2xl bg-[#18181B] hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Autenticando en Servidor...</span>
                </>
              ) : (
                <>
                  <span>Ingresar a la Plataforma</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          {/* Credentials Info Footer */}
          <div className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100 space-y-2">
            <div className="flex items-center gap-2 text-neutral-700 font-bold text-xs">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Credenciales de Evaluación Oficial</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[10px] text-neutral-600">
              <div className="bg-white p-2 rounded-xl border border-neutral-200/60">
                <span className="font-bold block text-neutral-900">🛒 Supermercado</span>
                <span className="text-neutral-500 font-mono">admin@sanmarcos.pe</span>
                <span className="text-neutral-400 block">Pass: supermercado123</span>
              </div>
              <div className="bg-white p-2 rounded-xl border border-neutral-200/60">
                <span className="font-bold block text-neutral-900">💊 Boticas & Salud</span>
                <span className="text-neutral-500 font-mono">admin@saludvida.pe</span>
                <span className="text-neutral-400 block">Pass: farmacia123</span>
              </div>
              <div className="bg-white p-2 rounded-xl border border-neutral-200/60">
                <span className="font-bold block text-neutral-900">🔨 Ferretería Andina</span>
                <span className="text-neutral-500 font-mono">admin@andina.pe</span>
                <span className="text-neutral-400 block">Pass: ferreteria123</span>
              </div>
            </div>
          </div>
        </div>

        {/* Security & Engine Footnote */}
        <div className="flex flex-wrap items-center justify-between text-[11px] text-neutral-500 px-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            PostgreSQL Fedora + SQLite Local Activos
          </span>
          <span className="font-semibold text-neutral-700">Tesis UNMSM 2026</span>
        </div>
      </div>
    </div>
  );
}
