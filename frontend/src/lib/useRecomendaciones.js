import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';

// Recomendaciones de Gemini compartidas por todo el dashboard (panel de IA, gráficas y tabla).
// Se generan solas al cargar los datos y cada vez que cambian los filtros (con una pausa para no
// llamar a Gemini en cada clic). Cada combinación de filtros se guarda para no repetir la llamada.
const ESPERA_MS = 1200;
const CONSULTA_MS = 3000; // cada cuánto se pregunta al servidor si el análisis ya está listo
const LIMITE_MS = 6 * 60000;

export function useRecomendaciones({ activo, filtros, hayDatos, version, carga }) {
  const [resultado, setResultado] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const cache = useRef(new Map());
  const turno = useRef(0); // descarta respuestas viejas si el usuario ya cambió los filtros

  const cuerpo = {
    carga, // carga del historial que está en pantalla
    base: filtros.base,
    mes: filtros.mes !== 'todos' ? filtros.mes : null,
    tour: filtros.tour,
    canal: filtros.canal,
  };
  const clave = JSON.stringify(cuerpo);

  // Un archivo nuevo invalida todo lo guardado
  useEffect(() => cache.current.clear(), [version]);

  const pedir = useCallback(
    async (pregunta, forzar = false) => {
      const mio = ++turno.current;
      setCargando(true);
      setError('');
      try {
        let r = await api('/api/recomendaciones', { method: 'POST', body: { ...JSON.parse(clave), pregunta: pregunta || undefined, forzar: forzar || undefined } });
        // El análisis corre en segundo plano en el servidor: se consulta hasta que esté listo
        if (r?.trabajo) {
          const id = r.trabajo;
          const inicio = Date.now();
          for (;;) {
            await new Promise((ok) => setTimeout(ok, CONSULTA_MS));
            if (mio !== turno.current) return; // el usuario ya cambió los filtros
            const estado = await api(`/api/recomendaciones/${encodeURIComponent(id)}`);
            if (estado.estado === 'listo') {
              r = estado.resultado;
              break;
            }
            if (Date.now() - inicio > LIMITE_MS) throw new Error('El análisis tardó demasiado. Intenta de nuevo en unos minutos.');
          }
        }
        if (mio !== turno.current) return;
        if (!pregunta) cache.current.set(clave, r);
        setResultado(r);
      } catch (e) {
        if (mio === turno.current) setError(e.message);
      } finally {
        if (mio === turno.current) setCargando(false);
      }
    },
    [clave]
  );

  useEffect(() => {
    if (!activo || !hayDatos) return;
    const guardado = cache.current.get(clave);
    if (guardado) {
      turno.current++;
      setResultado(guardado);
      setError('');
      setCargando(false);
      return;
    }
    turno.current++; // cualquier respuesta en camino ya no corresponde a estos filtros
    setResultado(null);
    setError('');
    setCargando(true);
    const t = setTimeout(() => pedir(), ESPERA_MS);
    return () => clearTimeout(t);
  }, [activo, hayDatos, clave, version, pedir]);

  return { resultado, cargando, error, preguntar: (p) => pedir(p?.trim()), regenerar: () => pedir(undefined, true) };
}
