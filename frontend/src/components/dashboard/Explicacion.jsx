import React, { useState } from 'react';
import { ChevronDown, CircleHelp, Sparkles } from 'lucide-react';

// Bloque que va al pie de cada gráfica o tabla:
//  - "Lectura de IA": lo que Gemini ve en estos datos, en lenguaje sencillo.
//  - "Cómo leer": explicación fija de la gráfica (funciona aunque Gemini no esté activo).
export default function Explicacion({ ayuda, lectura, cargando, className = '' }) {
  const [abierta, setAbierta] = useState(false);

  return (
    <div className={`mt-4 space-y-2 ${className}`}>
      {cargando && !lectura ? (
        <div className="rounded-lg border border-celeste-900/40 bg-celeste-950/20 px-3 py-2.5 animate-pulse space-y-1.5" aria-label="Generando lectura">
          <div className="h-3 bg-celeste-900/40 rounded w-11/12" />
          <div className="h-3 bg-celeste-900/40 rounded w-2/3" />
        </div>
      ) : lectura ? (
        <p className={`rounded-lg border border-celeste-900/40 bg-celeste-950/20 px-3 py-2.5 text-xs leading-relaxed text-marino-300 flex gap-2 ${cargando ? 'opacity-50' : ''}`}>
          <Sparkles className="h-3.5 w-3.5 shrink-0 mt-0.5 text-celeste-300" aria-hidden="true" />
          <span>{lectura}</span>
        </p>
      ) : null}

      {ayuda && (
        <div>
          <button
            type="button"
            onClick={() => setAbierta((a) => !a)}
            aria-expanded={abierta}
            className="inline-flex items-center gap-1 text-[11px] text-marino-500 hover:text-marino-300"
          >
            <CircleHelp className="h-3 w-3" />
            Cómo leer {abierta ? 'esto' : 'esta información'}
            <ChevronDown className={`h-3 w-3 transition-transform ${abierta ? 'rotate-180' : ''}`} />
          </button>
          {abierta && <p className="mt-1.5 text-xs leading-relaxed text-marino-400">{ayuda}</p>}
        </div>
      )}
    </div>
  );
}
