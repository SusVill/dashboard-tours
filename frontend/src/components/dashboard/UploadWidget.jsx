import React, { useState } from 'react';

export default function UploadWidget({ onUploadSuccess }) {
  const [mensaje, setMensaje] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('file', file);

    setLoading(true);
    setMensaje(null);

    try {
      const response = await fetch('http://localhost:3001/api/upload', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (response.ok) {
        setMensaje(`¡Éxito! ${result.totalProcesados} reservaciones auditadas y guardadas correctamente.`);
        
        // AQUÍ ESTÁ LA CLAVE: Llamamos a la función para recargar los datos en todo el dashboard
        if (onUploadSuccess) {
          onUploadSuccess();
        }
      } else {
        setMensaje(`Error: ${result.error || 'No se pudo procesar el archivo.'}`);
      }
    } catch (err) {
      console.error(err);
      setMensaje('Error de conexión con el servidor backend.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 shadow-xl w-full max-w-4xl mx-auto text-center space-y-4">
      <div>
        <h3 className="text-lg font-bold text-white">Importar Reporte de Bókun</h3>
        <p className="text-xs text-slate-400 mt-1">Arrastra tu archivo mensual en formato .xlsx o .csv para actualizar el Data Warehouse.</p>
      </div>

      <label className="border-2 border-dashed border-slate-700 hover:border-emerald-500 rounded-xl p-8 block cursor-pointer transition-colors bg-slate-950/50">
        <input type="file" accept=".xlsx, .csv" onChange={handleFileUpload} className="hidden" />
        <p className="text-sm text-slate-300">
          {loading ? 'Procesando archivo...' : 'Haz clic para buscar tu reporte de Bókun'}
        </p>
      </label>

      {mensaje && (
        <p className={`text-xs font-medium ${mensaje.includes('¡Éxito!') ? 'text-emerald-400' : 'text-red-400'}`}>
          {mensaje}
        </p>
      )}
    </div>
  );
}