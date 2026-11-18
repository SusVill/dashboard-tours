import React from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement,
} from 'chart.js';
import { Bar, Doughnut } from 'react-chartjs-2';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
  ArcElement
);

export default function AnalyticsCharts({ reservas = [] }) {
  // Procesar ingresos por tour normalizado
  const ingresosPorTour = {};
  reservas.forEach(item => {
    const tour = item.tour_normalizado || 'Sin clasificar';
    const precio = Number(item.total_price_with_discount || 0);
    ingresosPorTour[tour] = (ingresosPorTour[tour] || 0) + precio;
  });

  const labelsBar = Object.keys(ingresosPorTour);
  const dataBarValues = Object.values(ingresosPorTour);

  const barData = {
    labels: labelsBar.length > 0 ? labelsBar : ['Sin datos'],
    datasets: [
      {
        label: 'Ingresos por Actividad (MXN)',
        data: dataBarValues.length > 0 ? dataBarValues : [0],
        backgroundColor: '#10b981',
        borderRadius: 8,
      },
    ],
  };

  const barOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'top', labels: { color: '#94a3b8' } },
      title: { display: true, text: 'Rendimiento de Experiencias', color: '#f8fafc' },
    },
    scales: {
      x: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
      y: { ticks: { color: '#94a3b8' }, grid: { color: '#1e293b' } },
    }
  };

  // Procesar canales de venta
  const canalesCount = {};
  reservas.forEach(item => {
    const canal = item.channel_title || 'Desconocido';
    canalesCount[canal] = (canalesCount[canal] || 0) + 1;
  });

  const labelsDoughnut = Object.keys(canalesCount);
  const dataDoughnutValues = Object.values(canalesCount);

  const doughnutData = {
    labels: labelsDoughnut.length > 0 ? labelsDoughnut : ['Sin datos'],
    datasets: [
      {
        data: dataDoughnutValues.length > 0 ? dataDoughnutValues : [1],
        backgroundColor: ['#10b981', '#3b82f6', '#f59e0b', '#6366f1', '#ec4899', '#8b5cf6'],
        borderWidth: 0,
      },
    ],
  };

  const doughnutOptions = {
    responsive: true,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#94a3b8' } },
      title: { display: true, text: 'Distribución por Canal de Venta', color: '#f8fafc' },
    },
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 w-full max-w-4xl mx-auto">
      <div className="lg:col-span-2 bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl">
        <Bar data={barData} options={barOptions} />
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl flex flex-col items-center justify-center">
        <Doughnut data={doughnutData} options={doughnutOptions} />
      </div>
    </div>
  );
}