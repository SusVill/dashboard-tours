import React, { useMemo } from 'react';
import { RotateCcw } from 'lucide-react';
import { nombreMes } from '@/lib/analytics';

function Select({ label, value, onChange, children }) {
  return (
    <label className="flex flex-col gap-1 min-w-0 flex-1 sm:flex-none sm:w-48">
      <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500 truncate"
      >
        {children}
      </select>
    </label>
  );
}

const unicos = (lista) => [...new Set(lista.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

export default function FiltersBar({ reservas, filtros, setFiltros, total, onReset }) {
  const meses = useMemo(() => unicos(reservas.map((r) => r.start_date?.slice(0, 7))).reverse(), [reservas]);
  const tours = useMemo(() => unicos(reservas.map((r) => r.tour_normalizado)), [reservas]);
  const canales = useMemo(() => unicos(reservas.map((r) => r.channel_title)), [reservas]);

  const set = (k) => (v) => setFiltros((f) => ({ ...f, [k]: v }));
  const activos = Object.values(filtros).some((v) => v !== 'todos');

  return (
    <section className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 flex flex-wrap items-end gap-3">
      <Select label="Periodo" value={filtros.mes} onChange={set('mes')}>
        <option value="todos">Todo el archivo</option>
        {meses.map((m) => (
          <option key={m} value={m} className="capitalize">{nombreMes(m)}</option>
        ))}
      </Select>
      <Select label="Tour" value={filtros.tour} onChange={set('tour')}>
        <option value="todos">Todos los tours</option>
        {tours.map((t) => <option key={t} value={t}>{t}</option>)}
      </Select>
      <Select label="Canal de venta" value={filtros.canal} onChange={set('canal')}>
        <option value="todos">Todos los canales</option>
        {canales.map((c) => <option key={c} value={c}>{c}</option>)}
      </Select>
      <Select label="Estado" value={filtros.estado} onChange={set('estado')}>
        <option value="todos">Todas</option>
        <option value="activas">Solo activas</option>
        <option value="canceladas">Solo canceladas</option>
      </Select>

      <div className="flex items-center gap-3 ml-auto pb-1">
        {activos && (
          <button onClick={onReset} className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white">
            <RotateCcw className="h-3.5 w-3.5" /> Limpiar filtros
          </button>
        )}
        <span className="text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-lg px-2.5 py-1.5">
          {total.toLocaleString('es-MX')} de {reservas.length.toLocaleString('es-MX')} reservaciones
        </span>
      </div>
    </section>
  );
}
