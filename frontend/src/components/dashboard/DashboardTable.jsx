import React from 'react';

export default function DashboardTable({ reservas = [] }) {
  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl w-full max-w-4xl mx-auto overflow-hidden">
      <div className="mb-4">
        <h3 className="text-lg font-bold text-white">Registro Detallado de Reservaciones</h3>
        <p className="text-xs text-slate-400">Listado sincronizado y normalizado desde Bókun</p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-800 text-xs text-slate-400 uppercase tracking-wider">
              <th className="py-3 px-4">ID</th>
              <th className="py-3 px-4">Tour Normalizado</th>
              <th className="py-3 px-4">Modalidad</th>
              <th className="py-3 px-4">Fecha Inicio</th>
              <th className="py-3 px-4">Estado</th>
              <th className="py-3 px-4">Participantes</th>
              <th className="py-3 px-4">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60 text-sm text-slate-300">
            {reservas.length > 0 ? (
              reservas.map((item) => {
                // Validación para evitar fechas erróneas
                let fechaFormateada = 'N/A';
                if (item.start_date) {
                  const fecha = new Date(item.start_date);
                  if (!isNaN(fecha.getTime()) && fecha.getFullYear() > 1970) {
                    fechaFormateada = fecha.toLocaleDateString();
                  }
                }

                return (
                  <tr key={item.id} className="hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs text-slate-400">{item.id}</td>
                    <td className="py-3 px-4 font-medium text-white">{item.tour_normalizado}</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-1 bg-slate-800 border border-slate-700 rounded-lg text-xs text-slate-300">
                        {item.modalidad || 'N/A'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs">{fechaFormateada}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-1 rounded-lg text-xs font-semibold ${
                        item.status === 'ARRIVED' ? 'bg-emerald-950 text-emerald-400 border border-emerald-800/60' : 
                        item.status === 'CANCELLED' ? 'bg-red-950 text-red-400 border border-red-800/60' : 
                        'bg-slate-800 text-slate-300'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-center">{item.total_participants}</td>
                    <td className="py-3 px-4 font-medium text-emerald-400">
                      {item.currency} {Number(item.total_price_with_discount || 0).toFixed(2)}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="7" className="py-8 text-center text-slate-500 text-sm">
                  No hay registros disponibles. Sube un reporte de Bókun para comenzar.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}