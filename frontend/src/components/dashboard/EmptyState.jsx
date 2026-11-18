import React from 'react';
import { FileSpreadsheet, Upload } from 'lucide-react';

export default function EmptyState({ onSubir }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-24 px-6 border border-dashed border-marino-800 rounded-3xl bg-marino-900/30">
      <div className="h-14 w-14 rounded-2xl bg-marino-900 border border-marino-800 flex items-center justify-center text-marino-400 mb-5">
        <FileSpreadsheet className="h-7 w-7" />
      </div>
      <h2 className="font-display text-lg font-semibold text-marino-50">Aún no hay datos para mostrar</h2>
      <p className="text-sm text-marino-400 mt-2 max-w-md">
        Exporta el reporte de reservaciones desde Bókun (CSV o Excel) y súbelo aquí. El dashboard mostrará
        únicamente lo que venga en ese archivo.
      </p>
      <button
        onClick={onSubir}
        className="mt-6 inline-flex items-center gap-2 px-4 py-2.5 bg-verde-500 hover:bg-verde-400 text-marino-950 rounded-xl text-sm font-semibold transition-colors"
      >
        <Upload className="h-4 w-4" />
        Subir reporte de Bókun
      </button>
    </div>
  );
}
