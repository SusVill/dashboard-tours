import React from 'react';

export default function KpiCards({ reservas = [] }) {
    const totalIngresos = reservas.reduce((acc, item) => acc + Number(item.total_price_with_discount || 0), 0);
    const totalVolumen = reservas.length;
    const totalComisiones = reservas.reduce((acc, item) => acc + Number(item.affiliate_commission || 0), 0);

    const kpis = [
        { 
            title: "Ingresos Netos Totales", 
            value: `$${totalIngresos.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`, 
            change: "Calculado desde BD", 
            positive: true 
        },
        { 
            title: "Volumen de Reservas", 
            value: totalVolumen.toString(), 
            change: "Total de registros cargados", 
            positive: true 
        },
        { 
            title: "Comisiones Afiliados", 
            value: `$${totalComisiones.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN`, 
            change: "Acumulado total", 
            positive: true 
        },
    ];

    return (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full max-w-4xl mx-auto">
            {kpis.map((kpi, index) => (
                <div key={index} className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl space-y-2">
                    <p className="text-xs font-medium uppercase tracking-wider text-slate-400">{kpi.title}</p>
                    <h3 className="text-2xl font-bold text-white">{kpi.value}</h3>
                    <p className={`text-xs font-medium ${kpi.positive ? 'text-emerald-400' : 'text-red-400'}`}>
                        {kpi.change}
                    </p>
                </div>
            ))}
        </div>
    );
}