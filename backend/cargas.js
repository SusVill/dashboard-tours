// Guarda un conjunto de filas (del archivo o de la API de Bókun) como una carga nueva del historial.
const { pool } = require('./db');
const { normalizarReservas } = require('./bokun');

const COLUMNAS = [
    'id', 'product_title', 'tour_normalizado', 'modalidad', 'estado_producto', 'start_date', 'status',
    'total_participants', 'total_price_with_discount', 'currency', 'channel_title', 'affiliate_commission',
    'discount_amount', 'precio_original', 'moneda_original', 'seller_title', 'creation_date', 'cancellation_date', 'carga_id',
];

const errorUsuario = (mensaje, status = 400) => Object.assign(new Error(mensaje), { status });

async function guardarCarga({ filas, nombre, usuario, origen = 'archivo' }) {
    const { reservas, sinId, fechasInvalidas, duplicadas, convertidas, sinTipoDeCambio } = normalizarReservas(filas);
    if (!reservas.length) {
        throw errorUsuario(origen === 'api' ? 'Bókun no devolvió reservaciones en ese periodo.' : 'Ninguna fila tiene ID de reservación.');
    }

    const fechas = reservas.map((r) => r.start_date).filter(Boolean).sort();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [carga] = await conn.execute(
            `INSERT INTO cargas (nombre_archivo, usuario, filas_archivo, insertadas, duplicadas, sin_id, fecha_min, fecha_max)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [nombre.slice(0, 255), usuario, filas.length, reservas.length, duplicadas, sinId, fechas[0] || null, fechas.at(-1) || null]
        );

        // La carga y sus reservas se guardan en una transacción: si algo falla, la BD se queda como estaba.
        const LOTE = 500;
        for (let i = 0; i < reservas.length; i += LOTE) {
            const lote = reservas.slice(i, i + LOTE).map((r) => COLUMNAS.map((c) => (c === 'carga_id' ? carga.insertId : r[c])));
            await conn.query(`INSERT INTO reservaciones (${COLUMNAS.join(', ')}) VALUES ?`, [lote]);
        }

        await conn.commit();
        return {
            message: 'Carga guardada en el historial',
            cargaId: carga.insertId,
            archivo: nombre,
            origen,
            filasArchivo: filas.length,
            totalProcesados: reservas.length,
            duplicadasEnArchivo: duplicadas,
            sinId,
            fechasInvalidas,
            convertidas,
            sinTipoDeCambio,
            periodo: { desde: fechas[0] || null, hasta: fechas.at(-1) || null },
        };
    } catch (error) {
        await conn.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            throw errorUsuario('La base de datos todavía no está preparada para el historial. Ejecuta npm run setup-db en la carpeta backend y vuelve a intentar.', 500);
        }
        throw Object.assign(new Error('Error al guardar en la base de datos: ' + error.message), { status: 500, causa: error });
    } finally {
        conn.release();
    }
}

module.exports = { guardarCarga, COLUMNAS };
