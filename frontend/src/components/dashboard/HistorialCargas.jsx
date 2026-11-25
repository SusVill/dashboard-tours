import React, { useEffect, useState } from 'react';
import { Eye, FileSpreadsheet, History, LoaderCircle, Trash2, X } from 'lucide-react';
import { api } from '@/lib/api';
import { formatoFecha } from '@/lib/analytics';

// Ventana con el historial de reportes subidos: permite ver cualquier carga o quitarla del historial.
export default function HistorialCargas({ abierto, cargas, cargaId, onCerrar, onVer, onCambio }) {
  const [confirmar, setConfirmar] = useState(null); // id de la carga a borrar, o 'todo'
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (abierto) {
      setConfirmar(null);
      setError('');
    }
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const fn = (e) => e.key === 'Escape' && !borrando && onCerrar();
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [abierto, borrando, onCerrar]);

  const borrar = async (objetivo) => {
    setBorrando(true);
    setError('');
    try {
      await api(objetivo === 'todo' ? '/api/reservas' : `/api/cargas/${objetivo}`, { method: 'DELETE' });
      setConfirmar(null);
      await onCambio?.(objetivo);
    } catch (e) {
      setError(e.message);
    } finally {
      setBorrando(false);
    }
  };

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-historial">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => !borrando && onCerrar()} />

      <div className="relative w-full max-w-2xl max-h-[85vh] flex flex-col bg-marino-900 border border-marino-800 rounded-2xl shadow-2xl">
        <div className="flex items-start justify-between p-5 border-b border-marino-800">
          <div>
            <h2 id="titulo-historial" className="text-base font-semibold flex items-center gap-2">
              <History className="h-4 w-4 text-marino-400" /> Historial de cargas
            </h2>
            <p className="text-xs text-marino-400 mt-1">Cada reporte de Bókun que se sube queda guardado aquí. Elige cuál ver en el dashboard.</p>
          </div>
          <button onClick={onCerrar} disabled={borrando} aria-label="Cerrar" className="p-1.5 rounded-lg text-marino-400 hover:text-white hover:bg-marino-800 disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-2">
          {error && <p role="alert" className="text-sm text-red-300 bg-red-950/50 border border-red-900/60 rounded-lg px-3 py-2">{error}</p>}
          {!cargas.length && <p className="text-sm text-marino-400 text-center py-8">Todavía no hay cargas guardadas.</p>}

          {cargas.map((c) => {
            const actual = c.id === cargaId;
            return (
              <div key={c.id} className={`rounded-xl border p-4 ${actual ? 'border-verde-700/60 bg-verde-950/20' : 'border-marino-800 bg-marino-950/40'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium flex items-center gap-1.5 min-w-0">
                      <FileSpreadsheet className="h-4 w-4 shrink-0 text-marino-500" />
                      <span className="truncate" title={c.nombre_archivo}>{c.nombre_archivo}</span>
                      {actual && <span className="shrink-0 text-[10px] uppercase tracking-wider font-semibold text-verde-300 bg-verde-950/60 border border-verde-800/60 rounded px-1.5 py-0.5">En pantalla</span>}
                    </p>
                    <p className="text-xs text-marino-400 mt-1">
                      Subido el {formatoFecha(c.creado)}{c.usuario ? ` por ${c.usuario}` : ''} · {Number(c.reservas).toLocaleString('es-MX')} reservas
                    </p>
                    {c.fecha_min && (
                      <p className="text-xs text-marino-500 mt-0.5">Tours del {formatoFecha(c.fecha_min)} al {formatoFecha(c.fecha_max)}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {!actual && (
                      <button onClick={() => onVer(c.id)} disabled={borrando} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-marino-800 hover:bg-marino-700 disabled:opacity-40">
                        <Eye className="h-3.5 w-3.5" /> Ver
                      </button>
                    )}
                    <button onClick={() => setConfirmar(c.id)} disabled={borrando} aria-label={`Eliminar ${c.nombre_archivo}`} title="Eliminar del historial" className="p-1.5 rounded-lg text-marino-500 hover:text-red-300 hover:bg-marino-800 disabled:opacity-40">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {confirmar === c.id && (
                  <Confirmacion texto="¿Eliminar esta carga del historial? Sus reservas se borran y no se puede deshacer." borrando={borrando} onSi={() => borrar(c.id)} onNo={() => setConfirmar(null)} />
                )}
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 p-5 border-t border-marino-800">
          {cargas.length > 0 ? (
            confirmar === 'todo' ? (
              <Confirmacion texto="¿Borrar todo el historial?" borrando={borrando} onSi={() => borrar('todo')} onNo={() => setConfirmar(null)} />
            ) : (
              <button onClick={() => setConfirmar('todo')} disabled={borrando} className="inline-flex items-center gap-1.5 text-xs text-marino-400 hover:text-red-300 disabled:opacity-40">
                <Trash2 className="h-3.5 w-3.5" /> Borrar todo el historial
              </button>
            )
          ) : <span />}
          <button onClick={onCerrar} disabled={borrando} className="px-4 py-2 rounded-lg text-sm font-medium bg-marino-800 hover:bg-marino-700 disabled:opacity-40">Cerrar</button>
        </div>
      </div>
    </div>
  );
}

function Confirmacion({ texto, borrando, onSi, onNo }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
      <span className="text-marino-300">{texto}</span>
      <button onClick={onSi} disabled={borrando} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-red-600 hover:bg-red-500 font-medium disabled:opacity-60">
        {borrando && <LoaderCircle className="h-3.5 w-3.5 animate-spin" />} Sí, borrar
      </button>
      <button onClick={onNo} disabled={borrando} className="px-2.5 py-1.5 rounded-md hover:bg-marino-800">No</button>
    </div>
  );
}
