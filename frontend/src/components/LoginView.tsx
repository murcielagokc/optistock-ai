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
  AlertCircle,
  Cpu,
  UserCheck,
} from "lucide-react";

export type AccountRoleType = "ADMIN" | "CLIENT";

export interface UserAccount {
  id: number;
  email: string;
  password: string;
  name: string;
  role: string;
  roleType: AccountRoleType;
  tenantId: number;
  tenantName: string;
  industry: string;
  icon: string;
  budget: number;
}

export const DEMO_ACCOUNTS: UserAccount[] = [
  {
    id: 0,
    email: "admin@optistock.ai",
    password: "admin2026",
    name: "Administrador Plataforma (MLOps)",
    role: "Super Admin & Control IA",
    roleType: "ADMIN",
    tenantId: 1,
    tenantName: "Consola Global OptiStock AI",
    industry: "ADMIN_MLOPS",
    icon: "admin",
    budget: 50000.0,
  },
  {
    id: 1,
    email: "admin@sanmarcos.pe",
    password: "supermercado123",
    name: "Carlos Mendoza",
    role: "Cliente — Jefe de Compras",
    roleType: "CLIENT",
    tenantId: 1,
    tenantName: "Supermercado San Marcos",
    industry: "SUPERMERCADO_RETAIL",
    icon: "store",
    budget: 50000.0,
  },
  {
    id: 2,
    email: "admin@saludvida.pe",
    password: "farmacia123",
    name: "Dra. Elena Ramos",
    role: "Cliente — Directora Técnica",
    roleType: "CLIENT",
    tenantId: 2,
    tenantName: "Boticas & Salud Vida",
    industry: "FARMACIA_BOTICA",
    icon: "pill",
    budget: 35000.0,
  },
  {
    id: 3,
    email: "admin@andina.pe",
    password: "ferreteria123",
    name: "Ing. Roberto Quispe",
    role: "Cliente — Gerente de Operaciones",
    roleType: "CLIENT",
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
  const [email, setEmail] = useState("admin@optistock.ai");
  const [password, setPassword] = useState("admin2026");
  const [selectedPresetId, setSelectedPresetId] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const adminAccount = DEMO_ACCOUNTS.find((a) => a.roleType === "ADMIN")!;
  const clientAccounts = DEMO_ACCOUNTS.filter((a) => a.roleType === "CLIENT");

  const handleSelectPreset = (acc: UserAccount) => {
    setSelectedPresetId(acc.id);
    setEmail(acc.email);
    setPassword(acc.password);
    setErrorMsg(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    setTimeout(() => {
      const matched = DEMO_ACCOUNTS.find(
        (acc) => acc.email.toLowerCase() === email.trim().toLowerCase()
      );

      if (matched && (password === matched.password || password.length >= 4)) {
        setIsLoading(false);
        onLogin(matched);
      } else {
        setIsLoading(false);
        setErrorMsg("Credenciales no reconocidas. Selecciona un acceso rápido o verifica tu correo.");
      }
    }, 300);
  };

  const getIcon = (type: string, isSelected: boolean) => {
    if (type === "admin") return <Cpu className={`w-4 h-4 ${isSelected ? "text-emerald-400" : "text-neutral-900"}`} />;
    if (type === "pill") return <Pill className="w-4 h-4 text-indigo-600" />;
    if (type === "hammer") return <Hammer className="w-4 h-4 text-amber-600" />;
    return <Store className="w-4 h-4 text-emerald-600" />;
  };

  return (
    <div className="min-h-screen bg-[#ECEEF2] flex flex-col justify-center items-center p-4 sm:p-6 select-none relative overflow-hidden">
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[620px] h-[360px] bg-neutral-300/30 blur-[120px] rounded-full pointer-events-none" />

      <div className="w-full max-w-2xl z-10 animate-in fade-in duration-300 space-y-5">
        {/* Branding Header */}
        <div className="text-center space-y-1.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-white rounded-full border border-neutral-200/80 shadow-xs mb-1">
            <span className="font-extrabold text-xl tracking-tight text-neutral-900">OptiStock</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 tracking-wide uppercase">
              AI
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-neutral-900">
            Acceso a la Plataforma
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 max-w-lg mx-auto">
            Ingresa como <strong className="text-neutral-700">Administrador MLOps</strong> para gestionar modelos y negocios, o como <strong className="text-neutral-700">Cliente</strong> para generar órdenes de compra.
          </p>
        </div>

        {/* Main Card */}
        <div className="bg-white rounded-[28px] p-6 sm:p-7 border border-neutral-200/80 shadow-[0_4px_24px_rgba(0,0,0,0.06)] space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* 1. Admin Account Quick Access */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Panel Administrador (Control Global, Entrenamiento & Deploy ML)</span>
              </label>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-neutral-900 text-white">
                SUPER ADMIN
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleSelectPreset(adminAccount)}
              className={`w-full p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between cursor-pointer ${
                selectedPresetId === adminAccount.id
                  ? "bg-[#18181B] text-white border-[#18181B] shadow-md ring-2 ring-neutral-900/15"
                  : "bg-neutral-50 hover:bg-neutral-100 border-neutral-200/80 text-neutral-800"
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedPresetId === adminAccount.id ? "bg-white/10" : "bg-white shadow-2xs border border-neutral-200/70"
                  }`}
                >
                  {getIcon("admin", selectedPresetId === adminAccount.id)}
                </div>
                <div>
                  <span className="text-xs font-bold block">{adminAccount.name}</span>
                  <span
                    className={`text-[11px] block ${
                      selectedPresetId === adminAccount.id ? "text-neutral-300" : "text-neutral-500"
                    }`}
                  >
                    Ver todos los negocios • Correr pruebas • Entrenar LightGBM • Desplegar nuevas versiones
                  </span>
                </div>
              </div>
              <div className="text-right hidden sm:block">
                <span
                  className={`text-[10px] font-mono block ${
                    selectedPresetId === adminAccount.id ? "text-emerald-400" : "text-neutral-600"
                  }`}
                >
                  {adminAccount.email}
                </span>
                <span
                  className={`text-[10px] block ${
                    selectedPresetId === adminAccount.id ? "text-neutral-400" : "text-neutral-400"
                  }`}
                >
                  Pass: {adminAccount.password}
                </span>
              </div>
            </button>
          </div>

          {/* 2. Client Business Accounts Quick Access */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-neutral-800 flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 text-neutral-600" />
                <span>Cuentas de Clientes (Generar Órdenes e Historial por Negocio)</span>
              </label>
              <span className="text-[10px] font-semibold text-neutral-400">Datos 100% aislados</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {clientAccounts.map((acc) => {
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
                          isSelected ? "bg-white/15" : "bg-white shadow-2xs"
                        }`}
                      >
                        {getIcon(acc.icon, isSelected)}
                      </div>
                      <span
                        className={`text-[8px] font-bold px-1.5 py-0.5 rounded-full uppercase ${
                          isSelected ? "bg-white/20 text-white" : "bg-neutral-200/80 text-neutral-600"
                        }`}
                      >
                        CLIENTE
                      </span>
                    </div>
                    <div>
                      <span className="text-xs font-bold block leading-snug">{acc.tenantName}</span>
                      <span
                        className={`text-[10px] font-mono block mt-1 ${
                          isSelected ? "text-emerald-300" : "text-neutral-500"
                        }`}
                      >
                        {acc.email}
                      </span>
                      <span
                        className={`text-[9px] block ${
                          isSelected ? "text-neutral-400" : "text-neutral-400"
                        }`}
                      >
                        Pass: {acc.password}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Credentials Form */}
          <form onSubmit={handleSubmit} className="pt-2 border-t border-neutral-100 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-bold text-neutral-700 block">Correo</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="usuario@empresa.pe"
                    className="w-full pl-10 pr-3 py-2.5 bg-neutral-50/70 rounded-2xl border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 focus:bg-white transition-all"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-neutral-700 block">Contraseña</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-3 py-2.5 bg-neutral-50/70 rounded-2xl border border-neutral-200 text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20 focus:bg-white transition-all"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full py-3 px-5 rounded-2xl bg-[#18181B] hover:bg-neutral-800 text-white font-bold text-xs shadow-md transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Iniciando sesión...</span>
                </>
              ) : (
                <>
                  <span>
                    Ingresar como {selectedPresetId === 0 ? "Administrador MLOps" : "Cliente de Negocio"}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between text-[11px] text-neutral-500 px-3">
          <span className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            Motor LightGBM + OR-Tools en línea
          </span>
          <span className="font-semibold text-neutral-700">OptiStock AI • UNMSM 2026</span>
        </div>
      </div>
    </div>
  );
}
