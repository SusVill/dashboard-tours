import React from 'react';
import { FileSpreadsheet, History, LogOut, Upload } from 'lucide-react';
import { formatoFecha } from '@/lib/analytics';

export default function Header({ usuario, cargaActual, totalCargas = 0, onSubir, onHistorial, onLogout }) {
  const iniciales = (usuario?.nombre || usuario?.usuario || '?')
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <header className="sticky top-0 z-30 border-b border-marino-800/80 bg-marino-900/90 backdrop-blur">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          {/* Fonograma oficial (variante para fondo azul profundo, X en verde) */}
          <img src="/marca/logo-fonograma.svg" alt="Mismaloya Xtreme" className="h-9 w-auto shrink-0" />
          <p className="hidden sm:block pl-3 border-l border-marino-700 font-display text-[11px] font-semibold uppercase tracking-[0.18em] text-marino-300 leading-tight">
            Dashboard
            <span className="block text-marino-500">analítico</span>
          </p>
        </div>

        {cargaActual && (
          <div className="hidden md:flex items-center gap-2 text-xs text-marino-400 bg-marino-900 border border-marino-800 rounded-lg px-3 py-1.5 min-w-0" title={cargaActual.nombre_archivo}>
            <FileSpreadsheet className="h-3.5 w-3.5 shrink-0 text-marino-500" />
            <span className="truncate max-w-56">{cargaActual.nombre_archivo}</span>
            <span className="text-marino-600">·</span>
            <span className="shrink-0">subido {formatoFecha(cargaActual.creado)}</span>
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {totalCargas > 0 && (
            <button
              onClick={onHistorial}
              className="inline-flex items-center gap-2 px-3 py-2 bg-marino-800 hover:bg-marino-700 rounded-lg text-sm font-medium transition-colors"
            >
              <History className="h-4 w-4" />
              <span className="hidden sm:inline">Historial</span>
              <span className="text-xs text-marino-400 tabular-nums">{totalCargas}</span>
            </button>
          )}
          <button
            onClick={onSubir}
            className="inline-flex items-center gap-2 px-3 py-2 bg-verde-500 hover:bg-verde-400 text-marino-950 rounded-lg text-sm font-semibold transition-colors"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden sm:inline">Subir reporte</span>
          </button>
          <div className="hidden sm:flex items-center gap-2 pl-2 ml-1 border-l border-marino-800">
            <div className="h-8 w-8 rounded-full bg-marino-800 text-xs font-semibold flex items-center justify-center text-marino-300" title={usuario?.nombre}>
              {iniciales}
            </div>
          </div>
          <button
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
            className="p-2 rounded-lg text-marino-400 hover:text-white hover:bg-marino-800 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </header>
  );
}
