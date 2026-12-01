"use client";

import React, { useState } from "react";
import { X, Server, Database, Sliders, ShieldCheck, Check } from "lucide-react";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave?: (settings: any) => void;
}

export default function SettingsModal({ isOpen, onClose, onSave }: SettingsModalProps) {
  const [serverHost, setServerHost] = useState("192.168.1.7");
  const [dbPort, setDbPort] = useState("5432");
  const [dbName, setDbName] = useState("machnetesis_db");
  const [dbUser, setDbUser] = useState("postgres");
  const [defaultBudget, setDefaultBudget] = useState("25000");
  const [defaultServiceLevel, setDefaultServiceLevel] = useState("0.95");
  const [savedSuccess, setSavedSuccess] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    setSavedSuccess(true);
    if (onSave) {
      onSave({ serverHost, dbPort, dbName, dbUser, defaultBudget, defaultServiceLevel });
    }
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-[28px] max-w-lg w-full p-6 shadow-2xl border border-neutral-200/80 space-y-5 animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-start justify-between pb-3 border-b border-neutral-100">
          <div>
            <h3 className="font-extrabold text-base text-neutral-900">
              Configuración del Sistema & Conectividad
            </h3>
            <p className="text-xs text-neutral-500 mt-0.5">
              Parámetros de conexión al servidor Fedora y valores operacionales por defecto
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 flex items-center justify-center text-neutral-500 hover:text-neutral-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Database Connection Section */}
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-bold text-neutral-800">
            <Server className="w-4 h-4 text-neutral-700" />
            <span>Servidor Fedora de Base de Datos (PostgreSQL 16)</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                IP del Host:
              </label>
              <input
                type="text"
                value={serverHost}
                onChange={(e) => setServerHost(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                Puerto PostgreSQL:
              </label>
              <input
                type="text"
                value={dbPort}
                onChange={(e) => setDbPort(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                Nombre de BD:
              </label>
              <input
                type="text"
                value={dbName}
                onChange={(e) => setDbName(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                Usuario BD:
              </label>
              <input
                type="text"
                value={dbUser}
                onChange={(e) => setDbUser(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-mono font-medium text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>
          </div>
        </div>

        {/* Solver Defaults Section */}
        <div className="space-y-3 pt-3 border-t border-neutral-100">
          <div className="flex items-center gap-2 text-xs font-bold text-neutral-800">
            <Sliders className="w-4 h-4 text-neutral-700" />
            <span>Valores Operativos por Defecto</span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                Presupuesto Semanal (PEN):
              </label>
              <input
                type="number"
                value={defaultBudget}
                onChange={(e) => setDefaultBudget(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>

            <div>
              <label className="text-[11px] font-semibold text-neutral-500 block mb-1">
                Nivel de Servicio Meta (Zα):
              </label>
              <input
                type="number"
                step="0.01"
                min="0.80"
                max="0.99"
                value={defaultServiceLevel}
                onChange={(e) => setDefaultServiceLevel(e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl border border-neutral-200 text-xs font-semibold text-neutral-900 focus:outline-none focus:ring-2 focus:ring-neutral-400/20"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between pt-3 border-t border-neutral-100">
          <div className="flex items-center gap-1.5 text-emerald-700 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Conexión activa y verificada</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 rounded-full bg-neutral-100 text-neutral-700 text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
            >
              Cancelar
            </button>
            <button
              onClick={handleSave}
              className="px-4 py-2 rounded-full bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-bold shadow-xs transition-all cursor-pointer flex items-center gap-1.5"
            >
              {savedSuccess ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardado</span>
                </>
              ) : (
                <span>Guardar Parámetros</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
