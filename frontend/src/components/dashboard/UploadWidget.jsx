import React, { useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { CircleCheck, CloudDownload, FileSpreadsheet, History, LoaderCircle, Upload, X } from 'lucide-react';
import { api } from '@/lib/api';
import { formatoFecha } from '@/lib/analytics';

// Ventana para subir el reporte de Bókun. Cada archivo se guarda como una carga nueva del historial.
export default function UploadWidget({ abierto, onCerrar, onUploadSuccess, hayDatos }) {
  const [estado, setEstado] = useState('inicio'); // inicio | subiendo | exito | error
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [fuente, setFuente] = useState('archivo'); // archivo | bokun
  const [bokun, setBokun] = useState(null); // { disponible, modo }
  const [periodo, setPeriodo] = useState(() => ({ desde: dia(-365), hasta: dia(180), base: 'tour' }));

  useEffect(() => {
    if (abierto) {
      setEstado('inicio');
      setResultado(null);
      setError('');
      api('/api/bokun/estado').then(setBokun).catch(() => setBokun(null));
    }
  }, [abierto]);

  const sincronizar = async () => {
    setEstado('subiendo');
    setError('');
    try {
      const r = await api('/api/bokun/sincronizar', { method: 'POST', body: periodo });
      setResultado(r);
      setEstado('exito');
      await onUploadSuccess?.(r);
    } catch (e) {
      setError(e.message);
      setEstado('error');
    }
  };

  // Cerrar con Escape
  useEffect(() => {
    if (!abierto) return;
    const fn = (e) => e.key === 'Escape' && estado !== 'subiendo' && onCerrar();
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, [abierto, estado, onCerrar]);

  const subir = async (archivo) => {
    const formData = new FormData();
    formData.append('file', archivo);
    setEstado('subiendo');
    setError('');
    try {
      const r = await api('/api/upload', { method: 'POST', formData });
      setResultado(r);
      setEstado('exito');
      await onUploadSuccess?.(r);
    } catch (e) {
      setError(e.message);
      setEstado('error');
    }
  };

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    multiple: false,
    disabled: estado === 'subiendo',
    accept: {
      'text/csv': ['.csv'],
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'],
      'application/vnd.ms-excel': ['.xls', '.csv'],
    },
    onDropAccepted: (files) => subir(files[0]),
  });

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="titulo-subir">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => estado !== 'subiendo' && onCerrar()} />

      <div className="relative w-full max-w-lg bg-marino-900 border border-marino-800 rounded-2xl shadow-2xl">
        <div className="flex items-start justify-between p-5 border-b border-marino-800">
          <div>
            <h2 id="titulo-subir" className="text-base font-semibold">{fuente === 'bokun' ? 'Traer datos de Bókun' : 'Subir reporte de Bókun'}</h2>
            <p className="text-xs text-marino-400 mt-1">
              {fuente === 'bokun' ? 'Conexión directa con la API de Bókun' : 'CSV o Excel exportado desde Bókun → Reservaciones'}
            </p>
          </div>
          <button onClick={onCerrar} disabled={estado === 'subiendo'} aria-label="Cerrar" className="p-1.5 rounded-lg text-marino-400 hover:text-white hover:bg-marino-800 disabled:opacity-40">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {estado !== 'exito' && bokun?.disponible && (
            <div className="grid grid-cols-2 gap-1 p-1 bg-marino-950/60 border border-marino-800 rounded-lg text-sm" role="tablist">
              {[['archivo', 'Subir archivo', Upload], ['bokun', 'Desde Bókun', CloudDownload]].map(([id, txt, Icono]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={fuente === id}
                  disabled={estado === 'subiendo'}
                  onClick={() => { setFuente(id); setError(''); setEstado('inicio'); }}
                  className={`flex items-center justify-center gap-2 py-1.5 rounded-md ${fuente === id ? 'bg-marino-800 text-white' : 'text-marino-400 hover:text-white'}`}
                >
                  <Icono className="h-4 w-4" /> {txt}
                </button>
              ))}
            </div>
          )}

          {estado !== 'exito' && fuente === 'bokun' && bokun?.disponible && (
            <div className="space-y-3">
              {bokun.modo === 'demo' && (
                <p className="text-xs text-amber-300 bg-amber-950/30 border border-amber-900/50 rounded-lg px-3 py-2">
                  Modo demostración: se generan reservas simuladas. Para traer datos reales se necesitan las llaves de API de la empresa.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <Campo etiqueta="Desde">
                  <input type="date" value={periodo.desde} max={periodo.hasta} onChange={(e) => setPeriodo({ ...periodo, desde: e.target.value })} className={claseCampo} />
                </Campo>
                <Campo etiqueta="Hasta">
                  <input type="date" value={periodo.hasta} min={periodo.desde} onChange={(e) => setPeriodo({ ...periodo, hasta: e.target.value })} className={claseCampo} />
                </Campo>
              </div>
              <Campo etiqueta="El periodo se refiere a">
                <select value={periodo.base} onChange={(e) => setPeriodo({ ...periodo, base: e.target.value })} className={claseCampo}>
                  <option value="tour">Fecha del tour</option>
                  <option value="compra">Fecha de compra</option>
                </select>
              </Campo>
              <button
                onClick={sincronizar}
                disabled={estado === 'subiendo' || !periodo.desde || !periodo.hasta}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold bg-verde-500 hover:bg-verde-400 text-marino-950 disabled:opacity-50"
              >
                {estado === 'subiendo' ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <CloudDownload className="h-4 w-4" />}
                {estado === 'subiendo' ? 'Consultando Bókun…' : 'Actualizar desde Bókun'}
              </button>
            </div>
          )}

          {estado !== 'exito' && (fuente === 'archivo' || !bokun?.disponible) && (
            <>
              <div
                {...getRootProps()}
                className={`rounded-xl border-2 border-dashed p-8 text-center cursor-pointer transition-colors ${
                  isDragActive ? 'border-verde-500 bg-verde-500/5' : 'border-marino-700 hover:border-marino-500 bg-marino-950/50'
                } ${estado === 'subiendo' ? 'cursor-wait opacity-70' : ''}`}
              >
                <input {...getInputProps()} />
                {estado === 'subiendo' ? (
                  <>
                    <LoaderCircle className="h-8 w-8 mx-auto text-verde-400 animate-spin" />
                    <p className="text-sm text-marino-300 mt-3">Procesando y guardando…</p>
                  </>
                ) : (
                  <>
                    <Upload className="h-8 w-8 mx-auto text-marino-500" />
                    <p className="text-sm text-marino-200 mt-3">
                      {isDragActive ? 'Suelta el archivo aquí' : <>Arrastra tu archivo o <span className="text-verde-400 underline underline-offset-2">búscalo</span></>}
                    </p>
                    <p className="text-xs text-marino-500 mt-1">.csv o .xlsx · máximo 15 MB</p>
                  </>
                )}
              </div>

              {hayDatos && (
                <p className="flex gap-2 text-xs text-marino-300 bg-marino-950/60 border border-marino-800 rounded-lg px-3 py-2">
                  <History className="h-4 w-4 shrink-0 text-marino-400" />
                  Los datos se guardan como una carga nueva y el dashboard mostrará solo lo que venga en él. Las cargas anteriores siguen disponibles en el Historial.
                </p>
              )}
            </>
          )}

          {fileRejections.length > 0 && estado !== 'subiendo' && (
            <p className="text-sm text-red-300">Ese tipo de archivo no es válido. Usa .csv o .xlsx.</p>
          )}

          {estado === 'error' && (
            <p role="alert" className="text-sm text-red-300 bg-red-950/50 border border-red-900/60 rounded-lg px-3 py-2">{error}</p>
          )}

          {estado === 'exito' && resultado && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <CircleCheck className="h-8 w-8 text-verde-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-medium">Carga guardada</p>
                  <p className="text-xs text-marino-400 truncate flex items-center gap-1">
                    {resultado.origen === 'api' ? <CloudDownload className="h-3.5 w-3.5" /> : <FileSpreadsheet className="h-3.5 w-3.5" />} {resultado.archivo}
                  </p>
                </div>
              </div>
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <Dato etiqueta="Reservaciones cargadas" valor={resultado.totalProcesados} />
                <Dato etiqueta={resultado.origen === 'api' ? 'Filas recibidas' : 'Filas en el archivo'} valor={resultado.filasArchivo} />
                <Dato etiqueta="Duplicadas omitidas" valor={resultado.duplicadasEnArchivo} aviso={resultado.duplicadasEnArchivo > 0} />
                <Dato etiqueta="Filas sin ID" valor={resultado.sinId} aviso={resultado.sinId > 0} />
              </dl>
              {resultado.periodo?.desde && (
                <p className="text-xs text-marino-400">
                  Periodo de los datos: {formatoFecha(resultado.periodo.desde)} – {formatoFecha(resultado.periodo.hasta)}
                </p>
              )}
              {Object.entries(resultado.convertidas || {}).map(([mon, c]) => (
                <p key={mon} className="text-xs text-marino-400">
                  {c.filas} reservas en {mon} convertidas a MXN (tipo de cambio {c.tipo}).
                </p>
              ))}
              {Object.entries(resultado.sinTipoDeCambio || {}).map(([mon, n]) => (
                <p key={mon} className="text-xs text-amber-300">
                  {n} reservas en {mon} no se suman a los ingresos: define TIPO_CAMBIO_{mon} en backend/.env y vuelve a subir el archivo.
                </p>
              ))}
              {resultado.fechasInvalidas > 0 && (
                <p className="text-xs text-amber-300">{resultado.fechasInvalidas} filas no tienen una fecha válida y no aparecerán en las gráficas por fecha.</p>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 p-5 border-t border-marino-800">
          <span />
          <button
            onClick={onCerrar}
            disabled={estado === 'subiendo'}
            className={`px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-40 ${estado === 'exito' ? 'bg-verde-500 hover:bg-verde-400 text-marino-950 font-semibold' : 'bg-marino-800 hover:bg-marino-700'}`}
          >
            {estado === 'exito' ? 'Ver dashboard' : 'Cancelar'}
          </button>
        </div>
      </div>
    </div>
  );
}

const dia = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);
const claseCampo = 'w-full bg-marino-950 border border-marino-700 rounded-lg px-3 py-2 text-sm text-marino-100 focus:outline-none focus:border-verde-500';

function Campo({ etiqueta, children }) {
  return (
    <label className="block">
      <span className="block text-[11px] text-marino-400 mb-1">{etiqueta}</span>
      {children}
    </label>
  );
}

function Dato({ etiqueta, valor, aviso }) {
  return (
    <div className="bg-marino-950/60 border border-marino-800 rounded-lg px-3 py-2">
      <dt className="text-[11px] text-marino-500">{etiqueta}</dt>
      <dd className={`font-semibold tabular-nums ${aviso ? 'text-amber-300' : 'text-marino-100'}`}>{Number(valor || 0).toLocaleString('es-MX')}</dd>
    </div>
  );
}
