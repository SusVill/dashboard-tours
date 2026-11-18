import React from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';

export default function EmptyState({ onSubir }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24 px-6 border border-dashed border-slate-800 rounded-3xl bg-slate-900/30">
      <div className="h-14 w-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mb-5">
        <FileSpreadsheet className="h-7 w-7" />
      </div>
      <h2 className="text-lg font-semibold">Aún no hay datos para mostrar</h2>
      <p className="text-sm text-slate-400 mt-2 max-w-md">
        Exporta el reporte de reservaciones desde Bókun (CSV o Excel) y súbelo aquí. El dashboard mostrará
        únicamente lo que venga en ese archivo.
      </p>
      <button
        onClick={onSubir}
        className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 rounded-xl text-sm font-medium transition-colors"
      >
        <Upload className="h-4 w-4" />
        Subir reporte de Bókun
      </button>
    </div>
  );
}
