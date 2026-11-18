import React from 'react';
import { FileSpreadsheet, LogOut, Upload, Waves } from 'lucide-react';
import { formatoFecha } from '@/lib/analytics';

export default function Header({ usuario, ultimaCarga, onSubir, onLogout }) {
  const iniciales = (usuario?.nombre || usuario?.usuario || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Waves className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-semibold leading-tight">Mismaloya Xtreme</p>
            <p className="text-xs text-slate-500 leading-tight">Dashboard analítico</p>
          </div>
        </div>

        {ultimaCarga && (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-400 bg-slate-900 border border-slate-800 rounded-lg px-3 py-1.5 min-w-0" title={ultimaCarga.nombre_archivo}>
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-slate-500" />
            <span className="truncate max-w-56">{ultimaCarga.nombre_archivo}</span>
            <span className="text-slate-600">·</span>
            <span className="shrink-0">subido {formatoFecha(ultimaCarga.creado)}</span>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onSubir}
            className="inline-flex items-center gap-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-500 rounded-lg text-sm font-medium transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Subir reporte</span>
          </button>
          <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-slate-800">
            <div className="h-8 w-8 rounded-full bg-slate-800 text-xs font-semibold flex items-center justify-center text-slate-300" title={usuario?.nombre}>
              {iniciales}
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
