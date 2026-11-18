import React, { useState, useEffect } from 'react';
import Login from './components/auth/login';
import UploadWidget from './components/dashboard/UploadWidget';
import KpiCards from './components/dashboard/KpiCards';
import AnalyticsCharts from './components/dashboard/AnalyticsCharts';
import PeriodBanner from './components/dashboard/PeriodBanner';
import DashboardTable from './components/dashboard/DashboardTable';

function App() {
  const [isAutenticated, setIsAutenticated] = useState(false);
  const [reservas, setReservas] = useState([]);
  const [mesSeleccionado, setMesSeleccionado] = useState('');

  const cargarReservas = () => {
    fetch('http://localhost:3001/api/reservas')
      .then(res => res.json())
      .then(data => {
        setReservas(data);
        // Si hay datos, seleccionamos por defecto el mes más reciente disponible
        if (data.length > 0 && !mesSeleccionado) {
          const fechas = data.map(item => item.start_date ? item.start_date.slice(0, 7) : '').filter(Boolean);
          if (fechas.length > 0) {
            setMesSeleccionado(fechas[0]); // Formato 'YYYY-MM'
          }
        }
      })
      .catch(err => console.error("Error al cargar reservas:", err));
  };

  useEffect(() => {
    if (isAutenticated) {
      cargarReservas();
    }
  }, [isAutenticated]);

  // Filtrar las reservas según el mes seleccionado (YYYY-MM)
  const reservasFiltradas = reservas.filter(item => {
    if (!mesSeleccionado || !item.start_date) return true;
    return item.start_date.startsWith(mesSeleccionado);
  });

  if (!isAutenticated) {
    return <Login onLoginSuccess={() => setIsAutenticated(true)} />;
  }

  return (
    <div className="bg-slate-950 text-white min-h-screen p-8">
      <header className="max-w-4xl mx-auto flex justify-between items-center mb-8 pb-4 border-b border-slate-800">
        <div>
          <h1 className="text-2xl font-bold text-white">Mismaloya Xtreme</h1>
          <p className="text-xs text-slate-400">Dashboard Analítico Gerencial</p>
        </div>
        <button 
          onClick={() => setIsAutenticated(false)}
          className="px-4 py-2 bg-slate-900 border border-slate-800 hover:bg-slate-800 text-slate-300 rounded-xl text-xs transition-all">
          Cerrar Sesión
        </button>
      </header>

      <main className="max-w-4xl mx-auto space-y-6">
        <PeriodBanner 
          reservas={reservas} 
          mesSeleccionado={mesSeleccionado} 
          setMesSeleccionado={setMesSeleccionado} 
        />
        <KpiCards reservas={reservasFiltradas} />
        <AnalyticsCharts reservas={reservasFiltradas} />
        <UploadWidget onUploadSuccess={cargarReservas} />
        <DashboardTable reservas={reservasFiltradas} />
      </main>
    </div>
  );
}

export default App;