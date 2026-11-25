import React, { useMemo } from 'react';
import { CalendarCheck, CalendarX, RotateCcw, ShoppingCart } from 'lucide-react';
import { BASES, campoFecha, esCancelada, formatoFecha, nombreMes } from '@/lib/analytics';

function Select({ label, value, onChange, children }) {
  return (
    <label className="flex flex-col gap-1 min-w-0 flex-1 sm:flex-none sm:w-48">
      <span className="text-[11px] font-medium uppercase tracking-wider text-marino-500">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full bg-marino-950 border border-marino-800 rounded-lg px-3 py-2 text-sm text-marino-100 focus:outline-none focus:ring-2 focus:ring-verde-500/40 focus:border-verde-500 truncate"
      >
        {children}
      </select>
    </label>
  );
}

const ICONOS = { tour: CalendarCheck, compra: ShoppingCart, cancelacion: CalendarX };
const AYUDA = {
  tour: 'Cuándo sale el tour: ocupación y operación',
  compra: 'Cuándo se vendió: ritmo de ventas',
  cancelacion: 'Cuándo se canceló: solo reservas canceladas',
};

const unicos = (lista) => [...new Set(lista.filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));

export default function FiltersBar({ reservas, filtros, setFiltros, total, onReset, cargas = [], cargaId, comparaId, setComparaId }) {
  const campo = campoFecha(filtros.base);
  const meses = useMemo(
    () => unicos(reservas.filter((r) => filtros.base !== 'cancelacion' || esCancelada(r)).map((r) => r[campo]?.slice(0, 7))).reverse(),
    [reservas, campo, filtros.base]
  );
  const tours = useMemo(() => unicos(reservas.map((r) => r.tour_normalizado)), [reservas]);
  const canales = useMemo(() => unicos(reservas.map((r) => r.channel_title)), [reservas]);

  const set = (k) => (v) => setFiltros((f) => ({ ...f, [k]: v }));
  // Al cambiar de base los meses disponibles cambian, así que se reinicia el periodo
  const cambiarBase = (base) => setFiltros((f) => ({ ...f, base, mes: 'todos' }));
  const activos = ['mes', 'tour', 'canal', 'estado'].some((k) => filtros[k] !== 'todos');

  return (
    <section className="bg-marino-900/60 border border-marino-800 rounded-2xl p-4 space-y-4">
      <div className="flex flex-col md:flex-row md:items-center gap-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-marino-500 shrink-0">Analizar por</span>
        <div role="radiogroup" aria-label="Fecha base del análisis" className="grid grid-cols-3 gap-1 p-1 bg-marino-950 border border-marino-800 rounded-xl md:w-auto">
          {Object.entries(BASES).map(([clave, b]) => {
            const Icono = ICONOS[clave];
            const activo = filtros.base === clave;
            return (
              <button
                key={clave}
                role="radio"
                aria-checked={activo}
                onClick={() => cambiarBase(clave)}
                className={`inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors ${
                  activo ? 'bg-marino-800 text-white shadow' : 'text-marino-400 hover:text-marino-200'
                }`}
              >
                <Icono className="h-4 w-4 shrink-0" />
                <span className="truncate">{b.nombre}</span>
              </button>
            );
          })}
        </div>
        <p className="text-xs text-marino-500">{AYUDA[filtros.base]}</p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <Select label={`Mes de ${BASES[filtros.base].corto}`} value={filtros.mes} onChange={set('mes')}>
          <option value="todos">Todo el archivo</option>
          {meses.map((m) => <option key={m} value={m}>{nombreMes(m)}</option>)}
        </Select>
        <Select label="Tour" value={filtros.tour} onChange={set('tour')}>
          <option value="todos">Todos los tours</option>
          {tours.map((t) => <option key={t} value={t}>{t}</option>)}
        </Select>
        <Select label="Canal de venta" value={filtros.canal} onChange={set('canal')}>
          <option value="todos">Todos los canales</option>
          {canales.map((c) => <option key={c} value={c}>{c}</option>)}
        </Select>
        {filtros.base !== 'cancelacion' && (
          <Select label="Estado" value={filtros.estado} onChange={set('estado')}>
            <option value="todos">Todas</option>
            <option value="activas">Solo activas</option>
            <option value="canceladas">Solo canceladas</option>
          </Select>
        )}
        {cargas.length > 1 && (
          <Select label="Comparar con" value={comparaId ?? ''} onChange={(v) => setComparaId(v ? Number(v) : null)}>
            <option value="">Sin comparar</option>
            {cargas.filter((c) => c.id !== cargaId).map((c) => (
              <option key={c.id} value={c.id}>{c.nombre_archivo} · {formatoFecha(c.creado)}</option>
            ))}
          </Select>
        )}

        <div className="flex items-center gap-3 ml-auto pb-1">
          {activos && (
            <button onClick={onReset} className="inline-flex items-center gap-1.5 text-xs text-marino-400 hover:text-white">
              <RotateCcw className="h-3.5 w-3.5" /> Limpiar filtros
            </button>
          )}
          <span className="text-xs text-marino-400 bg-marino-950 border border-marino-800 rounded-lg px-2.5 py-1.5">
            {total.toLocaleString('es-MX')} de {reservas.length.toLocaleString('es-MX')} reservaciones
          </span>
        </div>
      </div>
    </section>
  );
}
