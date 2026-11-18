import React, { useMemo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { BASES, agruparPor, anticipacion, crearFormato, porDiaSemana, porHorario, serieTiempo } from '@/lib/analytics';

// Un solo tono por gráfica (cada gráfica tiene una sola serie); texto y ejes en grises recesivos.
// Verde = ventas activas · rojo = cancelaciones
const COLORES = { normal: '#10b981', cancelacion: '#e66767' };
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

function TooltipCaja({ active, payload, label, f, campoPrincipal, color, unidad = 'reservaciones' }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-slate-100 mb-1">{d.etiqueta || d.nombre || label}</p>
      <p className="text-slate-300">
        <span className="inline-block h-2 w-2 rounded-sm mr-1.5" style={{ background: color }} />
        {campoPrincipal === 'reservas' ? `${f.numero(d.reservas)} ${unidad}` : f.dineroExacto(d.ingresos)}
      </p>
      <p className="text-slate-500 mt-0.5">
        {campoPrincipal === 'reservas' ? f.dinero(d.ingresos) : `${f.numero(d.reservas)} ${unidad}`}
        {d.participantes !== undefined && ` · ${f.numero(d.participantes)} pax`}
      </p>
    </div>
  );
}

const SinDatos = () => <div className="h-full flex items-center justify-center text-sm text-slate-500">Sin datos con estos filtros</div>;

// Recorta nombres largos en el eje para que no se encimen
const recortar = (t, n = 22) => (t && t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default function AnalyticsCharts({ reservas = [], porDia, base = 'tour' }) {
  const f = useMemo(() => crearFormato('MXN'), []);
  const cancel = base === 'cancelacion';
  const COLOR = cancel ? COLORES.cancelacion : COLORES.normal;
  // Las canceladas casi siempre vienen en $0 desde Bókun, así que en ese modo se cuentan reservas
  const medida = cancel ? 'reservas' : 'ingresos';
  const monto = cancel ? 'Cancelaciones' : 'Ingresos';
  const ejeMedida = (v) => (cancel ? f.numero(v) : `$${f.compacto(v)}`);
  const unidad = cancel ? 'cancelaciones' : 'reservaciones';
  const tt = (campoPrincipal) => <TooltipCaja f={f} color={COLOR} unidad={unidad} campoPrincipal={campoPrincipal} />;

  const tiempo = useMemo(() => serieTiempo(reservas, porDia, base), [reservas, porDia, base]);
  const tours = useMemo(() => agruparPor(reservas, (r) => r.tour_normalizado, { limite: 8, base }), [reservas, base]);
  const canales = useMemo(() => agruparPor(reservas, (r) => r.channel_title, { limite: 6, base }).sort((a, b) => b.reservas - a.reservas), [reservas, base]);
  const semana = useMemo(() => porDiaSemana(reservas, base), [reservas, base]);
  const antic = useMemo(() => anticipacion(reservas, base), [reservas, base]);
  const horarios = useMemo(() => porHorario(reservas, base), [reservas, base]);

  const alturaBarras = (n) => Math.max(180, n * 40 + 30);
  const hay = (lista) => lista.some((x) => x.reservas > 0);
  const gradId = `grad-${base}`;

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Tarjeta
        titulo={`${monto} en el tiempo`}
        subtitulo={`Por ${porDia ? 'día' : 'mes'} de ${BASES[base].corto}`}
        className="lg:col-span-2"
      >
        <div className="h-72">
          {tiempo.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={tiempo} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR} stopOpacity={0.35} />
                    <stop offset="100%" stopColor={COLOR} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="etiqueta" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} minTickGap={24} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} width={56} allowDecimals={false} tickFormatter={ejeMedida} />
                <Tooltip content={tt(cancel ? 'reservas' : undefined)} cursor={{ stroke: '#475569', strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey={medida} stroke={COLOR} strokeWidth={2} fill={`url(#${gradId})`} activeDot={{ r: 5, stroke: '#0f172a', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo={`${cancel ? 'Cancelaciones' : 'Reservaciones'} por día de la semana`} subtitulo={`Según el día de ${BASES[base].corto}`}>
        <div className="h-72">
          {hay(semana) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semana} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={tt('reservas')} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo={`${monto} por tour`} subtitulo={cancel ? 'Tours con más cancelaciones' : 'Experiencias ordenadas por ingreso neto'} className="lg:col-span-2">
        <div style={{ height: alturaBarras(tours.length) }}>
          {tours.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tours} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={ejeMedida} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={170} tickFormatter={(t) => recortar(t)} />
                <Tooltip content={tt(cancel ? 'reservas' : undefined)} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey={medida} fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo="Canales de venta" subtitulo={`Número de ${unidad} por canal`}>
        <div style={{ height: alturaBarras(canales.length) }}>
          {canales.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={canales} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={130} tickFormatter={(t) => recortar(t, 18)} />
                <Tooltip content={tt('reservas')} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta
        titulo={cancel ? 'Con cuánta anticipación cancelan' : 'Con cuánta anticipación compran'}
        subtitulo={cancel ? 'Días entre la cancelación y la fecha del tour' : 'Días entre la compra y la fecha del tour'}
        className="lg:col-span-2"
      >
        <div className="h-64">
          {hay(antic) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={antic} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={tt('reservas')} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta titulo="Horarios de salida" subtitulo={`${cancel ? 'Cancelaciones' : 'Reservaciones'} por hora del tour`}>
        <div className="h-64">
          {horarios.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={horarios} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} interval={0} angle={horarios.length > 6 ? -35 : 0} textAnchor={horarios.length > 6 ? 'end' : 'middle'} height={horarios.length > 6 ? 44 : 30} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={tt('reservas')} cursor={{ fill: '#1e293b80' }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>
    </section>
  );
}
