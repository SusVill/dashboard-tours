import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import { crearFormato, formatoFecha } from '@/lib/analytics';

const POR_PAGINA = 15;

const COLUMNAS = [
  { clave: 'id', titulo: 'ID' },
  { clave: 'tour_normalizado', titulo: 'Experiencia' },
  { clave: 'modalidad', titulo: 'Modalidad' },
  { clave: 'channel_title', titulo: 'Canal' },
  { clave: 'start_date', titulo: 'Tour' },
  { clave: 'segunda_fecha', titulo: 'Compra' },
  { clave: 'status', titulo: 'Estado' },
  { clave: 'total_participants', titulo: 'Pax', numero: true },
  { clave: 'total_price_with_discount', titulo: 'Total', numero: true },
];

const ESTADOS = {
  ARRIVED: { texto: 'Llegó', clase: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60' },
  CONFIRMED: { texto: 'Confirmada', clase: 'bg-sky-950/60 text-sky-300 border-sky-800/60' },
  CANCELLED: { texto: 'Cancelada', clase: 'bg-red-950/60 text-red-300 border-red-800/60' },
  NO_SHOW: { texto: 'No se presentó', clase: 'bg-amber-950/60 text-amber-300 border-amber-800/60' },
};

export default function DashboardTable({ reservas = [], base = 'tour' }) {
  // La segunda columna de fecha muestra la compra o, en modo cancelación, la fecha de cancelación
  const segunda = base === 'cancelacion' ? 'cancellation_date' : 'creation_date';
  const columnas = useMemo(
    () => COLUMNAS.map((c) => (c.clave === 'segunda_fecha' ? { clave: segunda, titulo: base === 'cancelacion' ? 'Cancelación' : 'Compra' } : c)),
    [base, segunda]
  );
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState({ clave: 'start_date', dir: 'desc' });
  const [pagina, setPagina] = useState(1);
  const f = crearFormato('MXN');

  useEffect(() => setPagina(1), [busqueda, reservas]);

  const filas = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    const lista = q
      ? reservas.filter((r) =>
          [r.id, r.tour_normalizado, r.product_title, r.channel_title, r.status, r.modalidad].some((v) => String(v ?? '').toLowerCase().includes(q))
        )
      : [...reservas];
    const col = columnas.find((c) => c.clave === orden.clave);
    lista.sort((a, b) => {
      const va = a[orden.clave];
      const vb = b[orden.clave];
      const cmp = col?.numero ? Number(va || 0) - Number(vb || 0) : String(va ?? '').localeCompare(String(vb ?? ''), 'es', { numeric: true });
      return orden.dir === 'asc' ? cmp : -cmp;
    });
    return lista;
  }, [reservas, busqueda, orden, columnas]);

  const totalPaginas = Math.max(1, Math.ceil(filas.length / POR_PAGINA));
  const visibles = filas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);

  const ordenarPor = (clave) =>
    setOrden((o) => ({ clave, dir: o.clave === clave && o.dir === 'desc' ? 'asc' : 'desc' }));

  return (
    <section className="bg-slate-900/60 border border-slate-800 rounded-2xl overflow-hidden">
      <div className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800">
        <div>
          <h3 className="text-sm font-semibold">Detalle de reservaciones</h3>
          <p className="text-xs text-slate-500 mt-0.5">{filas.length.toLocaleString('es-MX')} registros del archivo de Bókun</p>
        </div>
        <div className="relative sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por ID, tour, canal…"
            className="w-full pl-9 pr-3 py-2 bg-slate-950 border border-slate-800 rounded-lg text-sm placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:border-emerald-500"
          />
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-950/40">
            <tr className="text-[11px] uppercase tracking-wider text-slate-500">
              {columnas.map((c) => {
                const activa = orden.clave === c.clave;
                const Icono = !activa ? ArrowUpDown : orden.dir === 'asc' ? ArrowUp : ArrowDown;
                return (
                  <th key={c.clave} className={`px-4 py-3 font-medium whitespace-nowrap ${c.numero ? 'text-right' : ''}`}>
                    <button onClick={() => ordenarPor(c.clave)} className={`inline-flex items-center gap-1 hover:text-slate-200 ${activa ? 'text-slate-200' : ''}`}>
                      {c.titulo}
                      <Icono className="h-3 w-3" />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {visibles.length ? (
              visibles.map((r) => {
                const est = ESTADOS[r.status] || { texto: r.status || '—', clase: 'bg-slate-800 text-slate-300 border-slate-700' };
                return (
                  <tr key={r.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs text-slate-500 whitespace-nowrap">{r.id}</td>
                    <td className="px-4 py-3 font-medium text-slate-100 max-w-64 truncate" title={r.product_title}>{r.tour_normalizado}</td>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap">{r.modalidad || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 max-w-44 truncate" title={r.channel_title}>{r.channel_title || '—'}</td>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap tabular-nums">
                      {formatoFecha(r.start_date)}
                      {r.start_date && r.start_date.slice(11, 16) !== '00:00' && <span className="block text-[11px] text-slate-500">{r.start_date.slice(11, 16)} h</span>}
                    </td>
                    <td className="px-4 py-3 text-slate-400 whitespace-nowrap tabular-nums">{formatoFecha(r[segunda])}</td>
                    <td className="px-4 py-3">
                      <span className={`inline-block px-2 py-0.5 rounded-md border text-xs font-medium whitespace-nowrap ${est.clase}`}>{est.texto}</span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-slate-300">{r.total_participants}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-medium text-slate-100 whitespace-nowrap">
                      {r.currency && r.currency !== 'MXN'
                        ? `${Number(r.total_price_with_discount || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} ${r.currency}`
                        : f.dineroExacto(Number(r.total_price_with_discount || 0))}
                      {r.moneda_original && r.moneda_original !== 'MXN' && r.currency === 'MXN' && (
                        <span className="block text-[11px] font-normal text-slate-500">
                          {Number(r.precio_original || 0).toLocaleString('es-MX', { minimumFractionDigits: 2 })} {r.moneda_original}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={columnas.length} className="px-4 py-12 text-center text-sm text-slate-500">
                  No hay reservaciones que coincidan con la búsqueda.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {totalPaginas > 1 && (
        <div className="px-5 py-3 flex items-center justify-between border-t border-slate-800 text-xs text-slate-400">
          <span>Página {pagina} de {totalPaginas}</span>
          <div className="flex gap-1">
            <button disabled={pagina === 1} onClick={() => setPagina((p) => p - 1)} aria-label="Página anterior" className="p-1.5 rounded-md hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button disabled={pagina === totalPaginas} onClick={() => setPagina((p) => p + 1)} aria-label="Página siguiente" className="p-1.5 rounded-md hover:bg-slate-800 disabled:opacity-30 disabled:hover:bg-transparent">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
