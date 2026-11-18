import React from 'react';
import { Ban, DollarSign, Handshake, Ticket, Users } from 'lucide-react';
import { calcularKpis, crearFormato, monedaPrincipal } from '@/lib/analytics';

export default function KpiCards({ reservas = [] }) {
  const k = calcularKpis(reservas);
  const { moneda, mixta } = monedaPrincipal(reservas);
  const f = crearFormato(moneda);

  const tarjetas = [
    {
      titulo: 'Ingresos netos',
      valor: f.dinero(k.ingresos),
      detalle: mixta ? `${k.sinConvertir} reservas en otra moneda no se suman (falta tipo de cambio)` : 'Sin canceladas · MXN',
      alerta: mixta,
      icono: DollarSign,
      destacado: true,
    },
    { titulo: 'Reservaciones', valor: f.numero(k.reservas), detalle: `Ticket promedio ${f.dinero(k.ticket)}`, icono: Ticket },
    { titulo: 'Participantes', valor: f.numero(k.participantes), detalle: `${f.dinero(k.porPersona)} por persona`, icono: Users },
    {
      titulo: 'Cancelaciones',
      valor: f.pct(k.tasaCancelacion),
      detalle: `${f.numero(k.canceladas)} reservaciones canceladas`,
      icono: Ban,
      alerta: k.tasaCancelacion >= 15,
    },
    { titulo: 'Comisiones afiliados', valor: f.dinero(k.comisiones), detalle: k.ingresos ? `${f.pct((k.comisiones / k.ingresos) * 100)} de los ingresos` : '—', icono: Handshake },
  ];

  return (
    <section className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {tarjetas.map(({ titulo, valor, detalle, icono: Icono, destacado, alerta }) => (
        <div
          key={titulo}
          className={`rounded-2xl border p-5 flex flex-col gap-3 ${
            destacado ? 'col-span-2 lg:col-span-1 bg-emerald-950/40 border-emerald-900/60' : 'bg-slate-900/60 border-slate-800'
          }`}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-400">{titulo}</p>
            <Icono className={`h-4 w-4 ${destacado ? 'text-emerald-400' : 'text-slate-500'}`} />
          </div>
          <p className="text-2xl font-semibold tracking-tight tabular-nums">{valor}</p>
          <p className={`text-xs ${alerta ? 'text-amber-300' : 'text-slate-500'}`}>{detalle}</p>
        </div>
      ))}
    </section>
  );
}
