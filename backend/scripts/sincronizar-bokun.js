// Trae reservaciones de Bókun por la API y las guarda como una carga nueva del historial.
//
// Uso (desde la carpeta backend):
//   npm run bokun                         -> tours de los últimos 365 días y próximos 180
//   npm run bokun -- --desde 2026-01-01 --hasta 2026-12-31 --base compra
//   npm run bokun -- --muestra            -> solo imprime la primera reserva tal como llega de Bókun
//                                            (sirve para revisar los nombres de los campos)
//
// Para que corra sola cada noche, en hPanel → Avanzado → Cron Jobs se puede programar:
//   cd ~/RUTA_DE_LA_APP/backend && node scripts/sincronizar-bokun.js
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const bokunApi = require('../bokun-api');

const args = process.argv.slice(2);
const opcion = (nombre) => {
    const i = args.indexOf('--' + nombre);
    return i > -1 ? args[i + 1] : undefined;
};
const dia = (offset) => new Date(Date.now() + offset * 86400000).toISOString().slice(0, 10);

(async () => {
    const est = bokunApi.estado();
    if (!est.disponible) {
        console.error('La conexión con Bókun no está activada.', est.motivo || 'Define BOKUN_MODO=api (o demo) en backend/.env');
        process.exit(1);
    }

    const desde = opcion('desde') || dia(-365);
    const hasta = opcion('hasta') || dia(180);
    const base = opcion('base') || 'tour';
    console.log(`Consultando Bókun (${est.modo}) · ${base} · ${desde} a ${hasta}…`);

    const items = await bokunApi.buscarReservas({ desde, hasta, base });
    console.log(`${items.length} reservas recibidas.`);

    if (args.includes('--muestra')) {
        console.log('\nPrimera reserva sin procesar:\n', JSON.stringify(items[0] ?? null, null, 2));
        console.log('\nCómo queda para el dashboard:\n', bokunApi.aFilas(items.slice(0, 1)));
        process.exit(0);
    }

    const { guardarCarga } = require('../cargas');
    const r = await guardarCarga({
        filas: bokunApi.aFilas(items),
        nombre: `Bókun ${est.modo === 'demo' ? 'DEMO' : 'API'} (automático) · ${base === 'compra' ? 'compras' : 'tours'} ${desde} a ${hasta}`,
        usuario: 'sincronizacion',
        origen: 'api',
    });
    console.log(`Carga #${r.cargaId} guardada: ${r.totalProcesados} reservaciones.`);
    process.exit(0);
})().catch((e) => {
    console.error('Error:', e.message);
    process.exit(1);
});
