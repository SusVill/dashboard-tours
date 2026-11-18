import React from 'react';

export default function PeriodBanner({ reservas = [], mesSeleccionado, setMesSeleccionado }) {
    // Extraer meses únicos disponibles en las reservas (Formato YYYY-MM)
    const mesesDisponibles = [...new Set(reservas.map(item => {
        if (!item.start_date) return null;
        return item.start_date.slice(0, 7);
    }))].filter(Boolean).sort().reverse();

    return (
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 shadow-xl flex flex-col sm:flex-row justify-between items-center gap-4 w-full max-w-4xl mx-auto">
            <div className="flex items-center space-x-3">
                <div className="p-2 bg-emerald-950 border border-emerald-800/60 rounded-xl text-emerald-400">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                </div>
                <div>
                    <p className="text-xs text-slate-400">Periodo Analizado</p>
                    <select 
                        value={mesSeleccionado} 
                        onChange={(e) => setMesSeleccionado(e.target.value)}
                        className="bg-slate-950 border border-slate-800 text-white text-sm font-bold rounded-lg px-2 py-1 mt-1 focus:outline-none focus:border-emerald-500"
                    >
                        {mesesDisponibles.length > 0 ? (
                            mesesDisponibles.map(mes => (
                                <option key={mes} value={mes}>
                                    {mes}
                                </option>
                            ))
                        ) : (
                            <option value="">Sin periodos</option>
                        )}
                    </select>
                </div>
            </div>

            <div className="flex items-center space-x-4">
                <div className="text-right hidden sm:block">
                    <p className="text-xs text-slate-400">Estado del Data Warehouse</p>
                    <p className="text-xs font-medium text-emerald-400">Sincronizado y Auditado</p>
                </div>
                <span className="px-3 py-1 bg-slate-950 border border-slate-800 rounded-xl text-xs font-medium text-slate-300">
                    {reservas.length} Totales en BD
                </span>
            </div>
        </div>
    );
}