import React, { useEffect, useState } from 'react';
import { LoaderCircle, RefreshCw, Send, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { BASES, nombreMes } from '@/lib/analytics';

const PRIORIDAD = {
  alta: 'bg-red-950/60 text-red-300 border-red-900/60',
  media: 'bg-amber-950/60 text-amber-300 border-amber-900/60',
  baja: 'bg-slate-800 text-slate-300 border-slate-700',
};

// Panel de recomendaciones generadas por Gemini (la llamada se hace desde el backend)
export default function AiInsights({ activo, filtros, hayDatos }) {
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [pregunta, setPregunta] = useState('');

  // Si cambian los filtros, la recomendación anterior ya no corresponde
  useEffect(() => {
    setResultado(null);
    setError('');
  }, [filtros.base, filtros.mes, filtros.tour, filtros.canal]);

  const generar = async (e) => {
    e?.preventDefault();
    setCargando(true);
    setError('');
    try {
      const r = await api('/api/recomendaciones', {
        method: 'POST',
        body: { base: filtros.base, mes: filtros.mes !== 'todos' ? filtros.mes : null, tour: filtros.tour, canal: filtros.canal, pregunta: pregunta.trim() || undefined },
      });
      setResultado(r);
    } catch (err) {
      setError(err.message);
    } finally {
      setCargando(false);
    }
  };

  const alcance = [
    filtros.mes !== 'todos' ? `${nombreMes(filtros.mes)} (${BASES[filtros.base].corto})` : 'todo el archivo',
    filtros.base === 'cancelacion' && 'solo cancelaciones',
    filtros.tour !== 'todos' && filtros.tour,
    filtros.canal !== 'todos' && filtros.canal,
  ].filter(Boolean).join(' · ');

  return (
    <section className="rounded-2xl border border-violet-900/50 bg-gradient-to-br from-violet-950/40 via-slate-900/60 to-slate-900/60 overflow-hidden">
      <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 shrink-0 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center text-violet-300">
            <Sparkles className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold">Recomendaciones con IA</h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Gemini analiza los totales de <span className="text-slate-300">{alcance}</span>. No se envían datos de clientes.
            </p>
          </div>
        </div>

        {activo ? (
          <form onSubmit={generar} className="flex gap-2 w-full md:w-auto">
            <input
              value={pregunta}
              onChange={(e) => setPregunta(e.target.value)}
              maxLength={500}
              placeholder="Pregunta opcional: ¿qué tour promover en temporada baja?"
              className="flex-1 md:w-80 px-3 py-2 bg-slate-950/80 border border-slate-800 rounded-lg text-sm placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={cargando || !hayDatos}
              className="inline-flex items-center gap-2 px-3 py-2 bg-violet-600 hover:bg-violet-500 disabled:opacity-50 rounded-lg text-sm font-medium whitespace-nowrap"
            >
              {cargando ? <LoaderCircle className="h-4 w-4 animate-spin" /> : resultado ? <RefreshCw className="h-4 w-4" /> : pregunta ? <Send className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {cargando ? 'Analizando…' : resultado ? 'Regenerar' : 'Generar'}
            </button>
          </form>
        ) : (
          <p className="text-xs text-slate-400 bg-slate-950/60 border border-slate-800 rounded-lg px-3 py-2">
            Configura <code className="text-violet-300">GEMINI_API_KEY</code> en <code>backend/.env</code> para activar este panel.
          </p>
        )}
      </div>

      {error && <p role="alert" className="mx-5 mb-5 text-sm text-red-300 bg-red-950/50 border border-red-900/60 rounded-lg px-3 py-2">{error}</p>}

      {cargando && !resultado && (
        <div className="px-5 pb-5 space-y-2 animate-pulse">
          <div className="h-4 bg-slate-800/80 rounded w-3/4" />
          <div className="h-4 bg-slate-800/80 rounded w-1/2" />
          <div className="grid md:grid-cols-3 gap-3 pt-2">
            {[0, 1, 2].map((i) => <div key={i} className="h-24 bg-slate-800/60 rounded-xl" />)}
          </div>
        </div>
      )}

      {resultado && (
        <div className={`px-5 pb-5 space-y-4 ${cargando ? 'opacity-50' : ''}`}>
          <p className="text-sm text-slate-200 leading-relaxed">{resultado.resumen}</p>

          {resultado.hallazgos?.length > 0 && (
            <ul className="space-y-1.5">
              {resultado.hallazgos.map((h, i) => (
                <li key={i} className="text-sm text-slate-300 flex gap-2">
                  <span className="text-violet-400 mt-1.5 h-1.5 w-1.5 rounded-full bg-violet-400 shrink-0" />
                  {h}
                </li>
              ))}
            </ul>
          )}

          {resultado.recomendaciones?.length > 0 && (
            <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-3">
              {resultado.recomendaciones.map((r, i) => (
                <article key={i} className="bg-slate-950/60 border border-slate-800 rounded-xl p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="text-sm font-semibold text-slate-100">{r.titulo}</h4>
                    <span className={`text-[10px] uppercase tracking-wider font-semibold px-1.5 py-0.5 rounded border shrink-0 ${PRIORIDAD[r.prioridad] || PRIORIDAD.baja}`}>
                      {r.prioridad}
                    </span>
                  </div>
                  {r.tour && <p className="text-xs text-violet-300">{r.tour}</p>}
                  <p className="text-sm text-slate-400 leading-relaxed">{r.detalle}</p>
                </article>
              ))}
            </div>
          )}

          <p className="text-[11px] text-slate-600">
            Generado por {resultado.modelo} · {new Date(resultado.generado).toLocaleString('es-MX')} · Las recomendaciones de IA pueden contener errores; valídalas con tu criterio.
          </p>
        </div>
      )}
    </section>
  );
}
