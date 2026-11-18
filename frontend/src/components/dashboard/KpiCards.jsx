import React from 'react';
import { Ban, CalendarClock, DollarSign, Megaphone, Ticket, Users } from 'lucide-react';
import { calcularKpis, crearFormato } from '@/lib/analytics';

const dias = (n) => (n === null ? '—' : `${Math.round(n)} ${Math.round(n) === 1 ? 'día' : 'días'}`);

export default function KpiCards({ reservas = [], base = 'tour' }) {
  const k = calcularKpis(reservas, base);
  const f = crearFormato('MXN');
  const avisoMoneda = k.sinConvertir > 0 ? `${k.sinConvertir} reservas en otra moneda no se suman (falta tipo de cambio)` : null;

  const tarjetas =
    base === 'cancelacion'
      ? [
          { titulo: 'Cancelaciones', valor: f.numero(k.canceladas), detalle: 'Reservas canceladas en el periodo', icono: Ban, destacado: 'rojo' },
          { titulo: 'Participantes perdidos', valor: f.numero(k.paxCancelados), detalle: 'Lugares que se liberaron', icono: Users },
          { titulo: 'Aviso promedio', valor: dias(k.avisoCancelacion), detalle: 'Entre la cancelación y el tour', icono: CalendarClock, alerta: k.avisoCancelacion !== null && k.avisoCancelacion < 2 },
          { titulo: 'Cobrado por cancelación', valor: f.dinero(k.montoCancelado), detalle: `${f.numero(k.conCargo)} cancelaciones conservaron un cargo`, icono: DollarSign },
          { titulo: 'Canal con más cancelaciones', valor: k.canalMasCancela?.nombre || '—', detalle: k.canalMasCancela ? `${f.numero(k.canalMasCancela.reservas)} cancelaciones` : '', icono: Megaphone, texto: true },
        ]
      : [
          { titulo: 'Ingresos netos', valor: f.dinero(k.ingresos), detalle: avisoMoneda || 'Sin canceladas · MXN', icono: DollarSign, destacado: 'verde', alerta: Boolean(avisoMoneda) },
          { titulo: 'Reservaciones', valor: f.numero(k.reservas), detalle: `Ticket promedio ${f.dinero(k.ticket)}`, icono: Ticket },
          { titulo: 'Participantes', valor: f.numero(k.participantes), detalle: `${f.dinero(k.porPersona)} por persona`, icono: Users },
          { titulo: 'Cancelaciones', valor: f.pct(k.tasaCancelacion), detalle: `${f.numero(k.canceladas)} reservas canceladas`, icono: Ban, alerta: k.tasaCancelacion >= 15 },
          { titulo: 'Anticipación de compra', valor: dias(k.anticipacion), detalle: 'Promedio entre la compra y el tour', icono: CalendarClock },
        ];

  const estilos = {
    verde: 'col-span-2 lg:col-span-1 bg-verde-950/40 border-verde-900/60',
    rojo: 'col-span-2 lg:col-span-1 bg-red-950/30 border-red-900/50',
  };

  return (
    <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {tarjetas.map(({ titulo, valor, detalle, icono: Icono, destacado, alerta, texto }) => (
        <div key={titulo} className={`rounded-2xl border p-5 flex flex-col gap-3 min-w-0 ${estilos[destacado] || 'bg-marino-900/60 border-marino-800'}`}>
          <div className="flex items-center justify-between gap-2">
            <p className="font-display text-[10px] font-semibold uppercase tracking-wider text-marino-300 leading-snug">{titulo}</p>
            <Icono className={`h-4 w-4 shrink-0 ${destacado === 'verde' ? 'text-verde-400' : destacado === 'rojo' ? 'text-red-400' : 'text-marino-500'}`} />
          </div>
          <p className={`font-semibold tracking-tight tabular-nums truncate ${texto ? 'text-lg' : 'text-2xl'}`} title={String(valor)}>{valor}</p>
          <p className={`text-xs ${alerta ? 'text-amber-300' : 'text-marino-500'}`}>{detalle}</p>
        </div>
      ))}
    </section>
  );
}
