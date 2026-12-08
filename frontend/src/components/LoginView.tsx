"use client";

import React, { useState } from "react";
import {
  Store,
  Pill,
  Bike,
  Package,
  Briefcase,
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Cpu,
} from "lucide-react";

export type AccountRoleType = "ADMIN" | "CLIENT";

export interface UserAccount {
  id: number;
  email: string;
  password: string;
  name: string;
  shortLabel: string;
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
    name: "Administrador Plataforma",
    shortLabel: "Administrador",
    role: "Control global y modelos",
    roleType: "ADMIN",
    tenantId: 1,
    tenantName: "Consola Global OptiStock",
    industry: "ADMIN_MLOPS",
    icon: "admin",
    budget: 50000.0,
  },
  {
    id: 1,
    email: "admin@sanmarcos.pe",
    password: "supermercado123",
    name: "Carlos Mendoza",
    shortLabel: "Supermercado",
    role: "500 SKUs reales",
    roleType: "CLIENT",
    tenantId: 1,
    tenantName: "Supermercado San Marcos",
    industry: "SUPERMERCADO_RETAIL",
    icon: "store",
    budget: 120000.0,
  },
  {
    id: 2,
    email: "admin@saludvida.pe",
    password: "farmacia123",
    name: "Dra. Elena Ramos",
    shortLabel: "Boticas POS",
    role: "8 líneas ATC",
    roleType: "CLIENT",
    tenantId: 2,
    tenantName: "Boticas & Salud Vida",
    industry: "FARMACIA_BOTICA",
    icon: "pill",
    budget: 35000.0,
  },
  {
    id: 3,
    email: "admin@deportesandina.pe",
    password: "deportes123",
    name: "Ing. Roberto Quispe",
    shortLabel: "Deportes",
    role: "129 SKUs reales",
    roleType: "CLIENT",
    tenantId: 3,
    tenantName: "Deportes & Ciclismo Andina",
    industry: "DEPORTES_CICLISMO",
    icon: "bike",
    budget: 75000.0,
  },
  {
    id: 4,
    email: "admin@bazaruci.pe",
    password: "bazar123",
    name: "Lic. Andrea Torres",
    shortLabel: "Bazar UCI",
    role: "374 SKUs reales",
    roleType: "CLIENT",
    tenantId: 4,
    tenantName: "Bazar & Hogar Retail (UCI)",
    industry: "BAZAR_HOGAR_RETAIL",
    icon: "package",
    budget: 90000.0,
  },
  {
    id: 5,
    email: "admin@oficinatech.pe",
    password: "oficina123",
    name: "Mg. Luis Paredes",
    shortLabel: "Oficina & Tech",
    role: "17 líneas reales",
    roleType: "CLIENT",
    tenantId: 5,
    tenantName: "Oficina, Mobiliario & Tecnología",
    industry: "OFICINA_TECNOLOGIA",
    icon: "briefcase",
    budget: 65000.0,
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

  const selectedAccount = DEMO_ACCOUNTS.find((a) => a.id === selectedPresetId) || DEMO_ACCOUNTS[0];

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
        setErrorMsg("Credenciales no reconocidas. Elige una cuenta rápida o revisa tu correo.");
      }
    }, 250);
  };

  const getIcon = (type: string, isSelected: boolean) => {
    if (type === "admin") return <Cpu className={`w-4 h-4 ${isSelected ? "text-white" : "text-neutral-700"}`} aria-hidden="true" />;
    if (type === "pill") return <Pill className={`w-4 h-4 ${isSelected ? "text-white" : "text-indigo-600"}`} aria-hidden="true" />;
    if (type === "bike") return <Bike className={`w-4 h-4 ${isSelected ? "text-white" : "text-amber-600"}`} aria-hidden="true" />;
    if (type === "package") return <Package className={`w-4 h-4 ${isSelected ? "text-white" : "text-sky-600"}`} aria-hidden="true" />;
    if (type === "briefcase") return <Briefcase className={`w-4 h-4 ${isSelected ? "text-white" : "text-violet-600"}`} aria-hidden="true" />;
    return <Store className={`w-4 h-4 ${isSelected ? "text-white" : "text-emerald-700"}`} aria-hidden="true" />;
  };

  return (
    <div className="min-h-[100dvh] bg-[#ECEEF2] flex flex-col justify-start sm:justify-center items-center px-4 pt-safe pb-8 sm:py-8 select-none">
      <div className="w-full max-w-md space-y-5 mt-3 sm:mt-0">
        {/* Clean Header */}
        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-white rounded-full border border-neutral-200/80 shadow-2xs mb-1">
            <span className="font-extrabold text-lg tracking-tight text-neutral-900">OptiStock</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-neutral-900">
            Iniciar sesión
          </h1>
          <p className="text-xs text-neutral-500">
            Elige una cuenta de prueba o ingresa tus credenciales
          </p>
        </div>

        {/* Compact Card — fits comfortably on mobile without clipping */}
        <div className="bg-white rounded-[24px] p-5 sm:p-6 border border-neutral-200/80 shadow-[0_4px_20px_rgba(0,0,0,0.05)] space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Compact 2x2 Quick Account Picker */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-bold text-neutral-700">Acceso rápido</span>
              <span className="text-neutral-400">
                {selectedAccount.roleType === "ADMIN" ? "Cuenta Admin" : "Cuenta Cliente"}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const isSelected = selectedPresetId === acc.id;
                return (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => handleSelectPreset(acc)}
                    className={`touch-target p-2.5 rounded-2xl border text-left transition-colors flex items-center gap-2.5 cursor-pointer ${
                      isSelected
                        ? "bg-neutral-900 text-white border-neutral-900 shadow-xs"
                        : "bg-neutral-50 hover:bg-neutral-100 border-neutral-200/80 text-neutral-800"
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isSelected ? "bg-white/15" : "bg-white border border-neutral-200/70"
                      }`}
                    >
                      {getIcon(acc.icon, isSelected)}
                    </span>
                    <span className="min-w-0">
                      <span className="text-xs font-bold block leading-tight truncate">
                        {acc.shortLabel}
                      </span>
                      <span
                        className={`text-[10px] block leading-tight truncate mt-0.5 ${
                          isSelected ? "text-neutral-300" : "text-neutral-500"
                        }`}
                      >
                        {acc.role}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Credentials Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5 pt-2 border-t border-neutral-100">
            <div className="space-y-1">
              <label htmlFor="login-email" className="text-xs font-semibold text-neutral-700 block">
                Correo
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="usuario@empresa.pe"
                  className="w-full pl-10 pr-3 py-2.5 bg-neutral-50 rounded-xl border border-neutral-200 text-sm sm:text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="login-password" className="text-xs font-semibold text-neutral-700 block">
                Contraseña
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  id="login-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-3 py-2.5 bg-neutral-50 rounded-xl border border-neutral-200 text-sm sm:text-xs font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-900/15 focus:bg-white transition-colors"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading}
              className="touch-target w-full py-3 px-4 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white font-bold text-xs shadow-sm transition-colors disabled:opacity-60 flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>
                {isLoading ? "Ingresando..." : `Ingresar a ${selectedAccount.shortLabel}`}
              </span>
              {!isLoading && <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-neutral-400">
          OptiStock · Gestión de inventario y pedidos
        </p>
      </div>
    </div>
  );
}
