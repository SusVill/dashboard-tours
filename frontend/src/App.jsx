import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { LoaderCircle } from 'lucide-react';
import Login from './components/auth/login';
import Header from './components/layout/Header';
import FiltersBar from './components/dashboard/FiltersBar';
import KpiCards from './components/dashboard/KpiCards';
import AnalyticsCharts from './components/dashboard/AnalyticsCharts';
import AiInsights from './components/dashboard/AiInsights';
import DashboardTable from './components/dashboard/DashboardTable';
import UploadWidget from './components/dashboard/UploadWidget';
import EmptyState from './components/dashboard/EmptyState';
import HistorialCargas from './components/dashboard/HistorialCargas';
import { api, getToken, setToken, setUnauthorizedHandler } from './lib/api';
import { aplicarFiltros } from './lib/analytics';
import { useRecomendaciones } from './lib/useRecomendaciones';

const FILTROS_INICIALES = { base: 'tour', mes: 'todos', tour: 'todos', canal: 'todos', estado: 'todos' };

function App() {
  const [usuario, setUsuario] = useState(null);
  const [verificando, setVerificando] = useState(Boolean(getToken()));
  const [geminiActivo, setGeminiActivo] = useState(false);

  // Historial: cada reporte subido es una carga; se ve una a la vez y se puede comparar con otra
  const [cargas, setCargas] = useState([]);
  const [cargaId, setCargaId] = useState(null);
  const [reservas, setReservas] = useState([]);
  const [comparaId, setComparaId] = useState(null);
  const [reservasCompara, setReservasCompara] = useState([]);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [errorDatos, setErrorDatos] = useState('');
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [subirAbierto, setSubirAbierto] = useState(false);
  const [historialAbierto, setHistorialAbierto] = useState(false);
  const [versionDatos, setVersionDatos] = useState(0); // cambia con cada archivo nuevo o carga borrada

  const cerrarSesion = useCallback(() => {
    setToken(null);
    setUsuario(null);
    setCargas([]);
    setCargaId(null);
    setReservas([]);
    setComparaId(null);
    setReservasCompara([]);
    setFiltros(FILTROS_INICIALES);
  }, []);

  // Si el token expira, el cliente de API nos regresa al login
  useEffect(() => setUnauthorizedHandler(cerrarSesion), [cerrarSesion]);

  // ¿Hay una sesión guardada en esta pestaña?
  useEffect(() => {
    if (!getToken()) return;
    api('/api/auth/me')
      .then((d) => {
        setUsuario(d.usuario);
        setGeminiActivo(d.gemini);
      })
      .catch(() => setToken(null))
      .finally(() => setVerificando(false));
  }, []);

  // Carga la lista del historial y muestra la carga pedida (o la más reciente)
  const cargarDatos = useCallback(async (preferida) => {
    setCargandoDatos(true);
    setErrorDatos('');
    try {
      const lista = await api('/api/cargas');
      setCargas(lista);
      const id = lista.some((c) => c.id === preferida) ? preferida : lista[0]?.id ?? null;
      setCargaId(id);
      setReservas(id ? await api(`/api/reservas?carga=${id}`) : []);
    } catch (e) {
      setErrorDatos(e.message);
    } finally {
      setCargandoDatos(false);
    }
  }, []);

  useEffect(() => {
    if (usuario) cargarDatos();
  }, [usuario, cargarDatos]);

  // Reservas de la carga elegida en "Comparar con"
  useEffect(() => {
    if (!comparaId) {
      setReservasCompara([]);
      return;
    }
    let vigente = true;
    api(`/api/reservas?carga=${comparaId}`)
      .then((d) => vigente && setReservasCompara(d))
      .catch((e) => vigente && setErrorDatos(e.message));
    return () => {
      vigente = false;
    };
  }, [comparaId]);

  // Cambiar de carga reinicia filtros y comparación, porque cada archivo trae otros meses y tours
  const verCarga = async (id) => {
    setFiltros(FILTROS_INICIALES);
    setComparaId(null);
    setHistorialAbierto(false);
    await cargarDatos(id);
  };

  const alSubir = async (resultado) => {
    setFiltros(FILTROS_INICIALES); // el archivo nuevo puede traer otros meses/tours
    setComparaId(null);
    await cargarDatos(resultado?.cargaId);
    setVersionDatos((v) => v + 1);
  };

  // Después de borrar una carga (o todo el historial) se recarga la lista
  const alCambiarHistorial = async (borrada) => {
    if (borrada === 'todo' || borrada === comparaId) setComparaId(null);
    if (borrada === 'todo' || borrada === cargaId) setFiltros(FILTROS_INICIALES);
    await cargarDatos(borrada === cargaId || borrada === 'todo' ? null : cargaId);
    setVersionDatos((v) => v + 1);
  };

  const filtradas = useMemo(() => aplicarFiltros(reservas, filtros), [reservas, filtros]);
  const cargaActual = cargas.find((c) => c.id === cargaId) || null;
  const cargaCompara = cargas.find((c) => c.id === comparaId) || null;
  const comparacion = useMemo(
    () => (cargaCompara ? { nombre: cargaCompara.nombre_archivo, reservas: aplicarFiltros(reservasCompara, filtros) } : null),
    [cargaCompara, reservasCompara, filtros]
  );

  // Recomendaciones de Gemini: se generan solas y alimentan el panel, las gráficas y la tabla
  const ia = useRecomendaciones({ activo: geminiActivo, filtros, hayDatos: filtradas.length > 0, version: versionDatos, carga: cargaId });
  const lecturas = geminiActivo ? ia.resultado?.lecturas : null;
  const cargandoIa = geminiActivo && ia.cargando;

  if (verificando) {
    return (
      <div className="min-h-screen bg-marino-950 flex items-center justify-center text-marino-400">
        <LoaderCircle className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (!usuario) {
    return (
      <Login
        onLoginSuccess={async (u) => {
          setUsuario(u);
          try {
            const d = await api('/api/auth/me');
            setGeminiActivo(d.gemini);
          } catch { /* sin efecto */ }
        }}
      />
    );
  }

  const hayDatos = reservas.length > 0;

  return (
    <div className="min-h-screen bg-marino-950 text-marino-100">
      <Header
        usuario={usuario}
        cargaActual={hayDatos ? cargaActual : null}
        totalCargas={cargas.length}
        onSubir={() => setSubirAbierto(true)}
        onHistorial={() => setHistorialAbierto(true)}
        onLogout={cerrarSesion}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {errorDatos && (
          <div role="alert" className="text-sm text-red-300 bg-red-950/40 border border-red-900/60 rounded-xl px-4 py-3 flex justify-between items-center gap-4">
            <span>{errorDatos}</span>
            <button onClick={() => cargarDatos(cargaId)} className="text-xs font-medium underline underline-offset-2">Reintentar</button>
          </div>
        )}

        {cargandoDatos && !hayDatos ? (
          <Esqueleto />
        ) : !hayDatos ? (
          <EmptyState onSubir={() => setSubirAbierto(true)} />
        ) : (
          <>
            <FiltersBar
              reservas={reservas}
              filtros={filtros}
              setFiltros={setFiltros}
              total={filtradas.length}
              onReset={() => setFiltros((f) => ({ ...FILTROS_INICIALES, base: f.base }))}
              cargas={cargas}
              cargaId={cargaId}
              comparaId={comparaId}
              setComparaId={setComparaId}
            />
            <KpiCards reservas={filtradas} base={filtros.base} comparacion={comparacion} />
            <AiInsights activo={geminiActivo} filtros={filtros} hayDatos={filtradas.length > 0} ia={ia} />
            <AnalyticsCharts reservas={filtradas} porDia={filtros.mes !== 'todos'} base={filtros.base} lecturas={lecturas} cargandoIa={cargandoIa} />
            <DashboardTable reservas={filtradas} base={filtros.base} lectura={lecturas?.tabla} cargandoIa={cargandoIa} />
          </>
        )}
      </main>

      <UploadWidget abierto={subirAbierto} onCerrar={() => setSubirAbierto(false)} onUploadSuccess={alSubir} hayDatos={hayDatos} />
      <HistorialCargas
        abierto={historialAbierto}
        cargas={cargas}
        cargaId={cargaId}
        onCerrar={() => setHistorialAbierto(false)}
        onVer={verCarga}
        onCambio={alCambiarHistorial}
      />
    </div>
  );
}

function Esqueleto() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-16 rounded-2xl bg-marino-900" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="h-28 rounded-2xl bg-marino-900" />)}
      </div>
      <div className="h-80 rounded-2xl bg-marino-900" />
    </div>
  );
}

export default App;
