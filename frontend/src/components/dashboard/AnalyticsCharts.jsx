import React, { useMemo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { agruparPor, crearFormato, monedaPrincipal, porDiaSemana, serieTiempo } from '@/lib/analytics';

// Un solo tono por gráfica (cada gráfica tiene una sola serie); texto y ejes en grises recesivos
const COLOR = '#10b981';
const EJE = { fill: '#94a3b8', fontSize: 12 };
const GRID = '#1e293b';

function Tarjeta({ titulo, subtitulo, children, className = '' }) {
  return (
    <div className={`bg-slate-900/60 border border-slate-800 rounded-2xl p-5 ${className}`}>
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-100">{titulo}</h3>
        {subtitulo && <p className="text-xs text-slate-500 mt-0.5">{subtitulo}</p>}
      </div>
      {children}
    </div>
  );
}

function TooltipCaja({ active, payload, label, f, campoPrincipal }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-slate-100 mb-1">{d.etiqueta || d.nombre || label}</p>
      <p className="text-slate-300">
        <span className="inline-block h-2 w-2 rounded-sm mr-1.5" style={{ background: COLOR }} />
        {campoPrincipal === 'reservas' ? `${f.numero(d.reservas)} reservaciones` : f.dineroExacto(d.ingresos)}
      </p>
      <p className="text-slate-500 mt-0.5">
        {campoPrincipal === 'reservas' ? f.dinero(d.ingresos) : `${f.numero(d.reservas)} reservaciones`}
        {d.participantes !== undefined && ` · ${f.numero(d.participantes)} pax`}
      </p>
    </div>
  );
}

const SinDatos = () => <div className="h-full flex items-center justify-center text-sm text-slate-500">Sin datos con estos filtros</div>;

// Recorta nombres largos en el eje para que no se encimen
const recortar = (t, n = 22) => (t && t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default function AnalyticsCharts({ reservas = [], porDia }) {
  const { moneda } = monedaPrincipal(reservas);
  const f = useMemo(() => crearFormato(moneda), [moneda]);

  const tiempo = useMemo(() => serieTiempo(reservas, porDia), [reservas, porDia]);
  const tours = useMemo(() => agruparPor(reservas, (r) => r.tour_normalizado, { limite: 8 }), [reservas]);
  const canales = useMemo(() => agruparPor(reservas, (r) => r.channel_title, { limite: 6 }).sort((a, b) => b.reservas - a.reservas), [reservas]);
  const semana = useMemo(() => porDiaSemana(reservas), [reservas]);

  const alturaBarras = (n) => Math.max(180, n * 40 + 30);

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Tarjeta
        titulo="Ingresos en el tiempo"
        subtitulo={porDia ? 'Por día de salida del tour' : 'Por mes de salida del tour'}
        className="lg:col-span-2"
      >
        <div className="h-72">
          {tiempo.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tiempo} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="gradIngresos" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={COLOR} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="etiqueta" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} width={56} tickFormatter={(v) => `$${f.compacto(v)}`} />
                <Tooltip content={<TooltipCaja f={f} />} cursor={{ stroke: '#475569', strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey="ingresos" stroke={COLOR} strokeWidth={2} fill="url(#gradIngresos)" activeDot={{ r: 5, stroke: '#0f172a', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo="Reservaciones por día de la semana" subtitulo="Qué días se llenan más">
        <div className="h-72">
          {reservas.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semana} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={<TooltipCaja f={f} campoPrincipal="reservas" />} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo="Ingresos por tour" subtitulo="Experiencias ordenadas por ingreso neto" className="lg:col-span-2">
        <div style={{ height: alturaBarras(tours.length) }}>
          {tours.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tours} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} tickFormatter={(v) => `$${f.compacto(v)}`} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={170} tickFormatter={(t) => recortar(t)} />
                <Tooltip content={<TooltipCaja f={f} />} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="ingresos" fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo="Canales de venta" subtitulo="Número de reservaciones por canal">
        <div style={{ height: alturaBarras(canales.length) }}>
          {canales.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={canales} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={120} tickFormatter={(t) => recortar(t, 16)} />
                <Tooltip content={<TooltipCaja f={f} campoPrincipal="reservas" />} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>
    </section>
  );
}
