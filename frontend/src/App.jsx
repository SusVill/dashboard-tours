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
import { api, getToken, setToken, setUnauthorizedHandler } from './lib/api';
import { campoFecha, esCancelada } from './lib/analytics';
import { useRecomendaciones } from './lib/useRecomendaciones';

const FILTROS_INICIALES = { base: 'tour', mes: 'todos', tour: 'todos', canal: 'todos', estado: 'todos' };

function App() {
  const [usuario, setUsuario] = useState(null);
  const [verificando, setVerificando] = useState(Boolean(getToken()));
  const [geminiActivo, setGeminiActivo] = useState(false);

  const [reservas, setReservas] = useState([]);
  const [ultimaCarga, setUltimaCarga] = useState(null);
  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [errorDatos, setErrorDatos] = useState('');
  const [filtros, setFiltros] = useState(FILTROS_INICIALES);
  const [subirAbierto, setSubirAbierto] = useState(false);
  const [versionDatos, setVersionDatos] = useState(0); // cambia con cada archivo nuevo

  const cerrarSesion = useCallback(() => {
    setToken(null);
    setUsuario(null);
    setReservas([]);
    setUltimaCarga(null);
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

  const cargarDatos = useCallback(async () => {
    setCargandoDatos(true);
    setErrorDatos('');
    try {
      const [datos, carga] = await Promise.all([api('/api/reservas'), api('/api/cargas/ultima')]);
      setReservas(datos);
      setUltimaCarga(carga);
    } catch (e) {
      setErrorDatos(e.message);
    } finally {
      setCargandoDatos(false);
    }
  }, []);

  useEffect(() => {
    if (usuario) cargarDatos();
  }, [usuario, cargarDatos]);

  const alSubir = async () => {
    setFiltros(FILTROS_INICIALES); // el archivo nuevo puede traer otros meses/tours
    await cargarDatos();
    setVersionDatos((v) => v + 1);
  };

  const filtradas = useMemo(() => {
    const campo = campoFecha(filtros.base);
    return reservas.filter((r) => {
        // En "fecha de cancelación" solo cuentan las canceladas
        if (filtros.base === 'cancelacion' && !esCancelada(r)) return false;
        if (filtros.mes !== 'todos' && !r[campo]?.startsWith(filtros.mes)) return false;
        if (filtros.tour !== 'todos' && r.tour_normalizado !== filtros.tour) return false;
        if (filtros.canal !== 'todos' && r.channel_title !== filtros.canal) return false;
        if (filtros.base !== 'cancelacion') {
          if (filtros.estado === 'activas' && esCancelada(r)) return false;
          if (filtros.estado === 'canceladas' && !esCancelada(r)) return false;
        }
        return true;
      });
  }, [reservas, filtros]);

  // Recomendaciones de Gemini: se generan solas y alimentan el panel, las gráficas y la tabla
  const ia = useRecomendaciones({ activo: geminiActivo, filtros, hayDatos: filtradas.length > 0, version: versionDatos });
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
      <Header usuario={usuario} ultimaCarga={hayDatos ? ultimaCarga : null} onSubir={() => setSubirAbierto(true)} onLogout={cerrarSesion} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {errorDatos && (
          <div role="alert" className="text-sm text-red-300 bg-red-950/40 border border-red-900/60 rounded-xl px-4 py-3 flex justify-between items-center gap-4">
            <span>{errorDatos}</span>
            <button onClick={cargarDatos} className="text-xs font-medium underline underline-offset-2">Reintentar</button>
          </div>
        )}

        {cargandoDatos && !hayDatos ? (
          <Esqueleto />
        ) : !hayDatos ? (
          <EmptyState onSubir={() => setSubirAbierto(true)} />
        ) : (
          <>
            <FiltersBar reservas={reservas} filtros={filtros} setFiltros={setFiltros} total={filtradas.length} onReset={() => setFiltros((f) => ({ ...FILTROS_INICIALES, base: f.base }))} />
            <KpiCards reservas={filtradas} base={filtros.base} />
            <AiInsights activo={geminiActivo} filtros={filtros} hayDatos={filtradas.length > 0} ia={ia} />
            <AnalyticsCharts reservas={filtradas} porDia={filtros.mes !== 'todos'} base={filtros.base} lecturas={lecturas} cargandoIa={cargandoIa} />
            <DashboardTable reservas={filtradas} base={filtros.base} lectura={lecturas?.tabla} cargandoIa={cargandoIa} />
          </>
        )}
      </main>

      <UploadWidget abierto={subirAbierto} onCerrar={() => setSubirAbierto(false)} onUploadSuccess={alSubir} hayDatos={hayDatos} />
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
