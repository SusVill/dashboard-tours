import React, { useMemo } from 'react';
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import Explicacion from './Explicacion';
import { BASES, agruparPor, anticipacion, crearFormato, porDiaSemana, porHorario, serieTiempo } from '@/lib/analytics';

// Un solo tono por gráfica (cada gráfica tiene una sola serie); texto y ejes en azules recesivos de la marca.
// Verde de marca (#10B510) = ventas activas · rojo = cancelaciones
const COLORES = { normal: '#10b510', cancelacion: '#e66767' };
const EJE = { fill: '#6c9ca5', fontSize: 12, fontFamily: 'Montserrat Variable, sans-serif' }; // marino-400
const GRID = '#12404c'; // marino-800
const CURSOR = '#12404c80';

function Tarjeta({ titulo, subtitulo, children, className = '', ayuda, lectura, cargandoIa }) {
  return (
    <div className={`bg-marino-900/60 border border-marino-800 rounded-2xl p-5 flex flex-col ${className}`}>
      <div className="mb-4">
        <h3 className="font-display text-[13px] font-semibold text-marino-50">{titulo}</h3>
        {subtitulo && <p className="text-xs text-marino-500 mt-0.5">{subtitulo}</p>}
      </div>
      {children}
      <Explicacion ayuda={ayuda} lectura={lectura} cargando={cargandoIa} className="mt-auto pt-4" />
    </div>
  );
}

// Explicación fija de cada gráfica (no depende de Gemini)
function ayudas(cancel, porDia) {
  const que = cancel ? 'cancelaciones' : 'reservaciones';
  return {
    tiempo: cancel
      ? `Cada punto es cuántas reservas se cancelaron en ese ${porDia ? 'día' : 'mes'}. Los picos te dicen cuándo se pierde más gente; compáralos con la temporada o con cambios de clima.`
      : `Cada punto es el dinero que entró por reservas no canceladas en ese ${porDia ? 'día' : 'mes'}. Si la línea sube, vendes más; los valles muestran la temporada baja, buen momento para promociones.`,
    semana: `Altura de cada barra = número de ${que} según el día de la semana. Te ayuda a decidir qué días reforzar personal y botes, y qué días conviene promover.`,
    tours: cancel
      ? 'Barras más largas = tours que más se cancelan. Si un tour se cancela mucho, revisa su política de cancelación, el clima o lo que se le promete al cliente.'
      : 'Barras más largas = tours que más dinero dejan (sin contar canceladas). Pasa el cursor sobre una barra para ver también reservaciones y personas.',
    canales: `Cuántas ${que} llegan por cada canal (Viator, GetYourGuide, tu sitio, venta directa…). Recuerda que las agencias cobran comisión: la venta directa suele dejar más margen.`,
    anticipacion: cancel
      ? 'Cuántos días antes del tour se cancela. Si la mayoría cancela con 0–2 días, esos lugares son difíciles de revender: una política de cancelación más estricta puede ayudar.'
      : 'Cuántos días antes del tour compra la gente. Te dice cuándo lanzar promociones: si la mayoría compra con 8–30 días, anunciar con un mes de anticipación es lo más efectivo.',
    horarios: `Número de ${que} por hora de salida del tour. Sirve para ver qué horarios llenan y cuáles podrías ajustar o quitar.`,
  };
}

function TooltipCaja({ active, payload, label, f, campoPrincipal, color, unidad = 'reservaciones' }) {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="rounded-lg border border-marino-700 bg-marino-950/95 px-3 py-2 text-xs shadow-xl">
      <p className="font-medium text-marino-100 mb-1">{d.etiqueta || d.nombre || label}</p>
      <p className="text-marino-300">
        <span className="inline-block h-2 w-2 rounded-sm mr-1.5" style={{ background: color }} />
        {campoPrincipal === 'reservas' ? `${f.numero(d.reservas)} ${unidad}` : f.dineroExacto(d.ingresos)}
      </p>
      <p className="text-marino-500 mt-0.5">
        {campoPrincipal === 'reservas' ? f.dinero(d.ingresos) : `${f.numero(d.reservas)} ${unidad}`}
        {d.participantes !== undefined && ` · ${f.numero(d.participantes)} pax`}
      </p>
    </div>
  );
}

const SinDatos = () => <div className="h-full flex items-center justify-center text-sm text-marino-500">Sin datos con estos filtros</div>;

// Recorta nombres largos en el eje para que no se encimen
const recortar = (t, n = 22) => (t && t.length > n ? `${t.slice(0, n - 1)}…` : t);

export default function AnalyticsCharts({ reservas = [], porDia, base = 'tour', lecturas, cargandoIa }) {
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
  const ayuda = ayudas(cancel, porDia);
  // Props de explicación para cada tarjeta
  const exp = (k) => ({ ayuda: ayuda[k], lectura: lecturas?.[k], cargandoIa });

  return (
    <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
      <Tarjeta {...exp('tiempo')}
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
                <Tooltip content={tt(cancel ? 'reservas' : undefined)} cursor={{ stroke: '#3d6a75', strokeDasharray: '4 4' }} />
                <Area type="monotone" dataKey={medida} stroke={COLOR} strokeWidth={2} fill={`url(#${gradId})`} activeDot={{ r: 5, stroke: '#00222c', strokeWidth: 2 }} />
              </AreaChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta {...exp('semana')} titulo={`${cancel ? 'Cancelaciones' : 'Reservaciones'} por día de la semana`} subtitulo={`Según el día de ${BASES[base].corto}`}>
        <div className="h-72">
          {hay(semana) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={semana} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={tt('reservas')} cursor={{ fill: CURSOR }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta {...exp('tours')} titulo={`${monto} por tour`} subtitulo={cancel ? 'Tours con más cancelaciones' : 'Experiencias ordenadas por ingreso neto'} className="lg:col-span-2">
        <div style={{ height: alturaBarras(tours.length) }}>
          {tours.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={tours} layout="vertical" margin={{ top: 0, right: 16, left: 8, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} tickFormatter={ejeMedida} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={170} tickFormatter={(t) => recortar(t)} />
                <Tooltip content={tt(cancel ? 'reservas' : undefined)} cursor={{ fill: CURSOR }} />
                <Bar dataKey={medida} fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta {...exp('canales')} titulo="Canales de venta" subtitulo={`Número de ${unidad} por canal`}>
        <div style={{ height: alturaBarras(canales.length) }}>
          {canales.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={canales} layout="vertical" margin={{ top: 0, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke={GRID} horizontal={false} />
                <XAxis type="number" tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="nombre" tick={EJE} tickLine={false} axisLine={false} width={130} tickFormatter={(t) => recortar(t, 18)} />
                <Tooltip content={tt('reservas')} cursor={{ fill: CURSOR }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[0, 4, 4, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta {...exp('anticipacion')}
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
                <Tooltip content={tt('reservas')} cursor={{ fill: CURSOR }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={56} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>

      <Tarjeta {...exp('horarios')} titulo="Horarios de salida" subtitulo={`${cancel ? 'Cancelaciones' : 'Reservaciones'} por hora del tour`}>
        <div className="h-64">
          {horarios.length ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={horarios} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid stroke={GRID} vertical={false} />
                <XAxis dataKey="nombre" tick={EJE} tickLine={false} axisLine={{ stroke: GRID }} interval={0} angle={horarios.length > 6 ? -35 : 0} textAnchor={horarios.length > 6 ? 'end' : 'middle'} height={horarios.length > 6 ? 44 : 30} />
                <YAxis tick={EJE} tickLine={false} axisLine={false} allowDecimals={false} />
                <Tooltip content={tt('reservas')} cursor={{ fill: CURSOR }} />
                <Bar dataKey="reservas" fill={COLOR} radius={[4, 4, 0, 0]} maxBarSize={36} />
              </BarChart>
            </ResponsiveContainer>
          ) : <SinDatos />}
        </div>
      </Tarjeta>
    </section>
  );
}
