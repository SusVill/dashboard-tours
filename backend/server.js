const crypto = require('crypto');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const multer = require('multer');
const cors = require('cors');

const { pool, probarConexion } = require('./db');
const auth = require('./auth');
const { leerArchivo, normalizarReservas } = require('./bokun');
const { generarRecomendaciones } = require('./gemini');
const { prepararEsquema } = require('./scripts/setup-db');

const app = express();
// En Hostinger la app corre detrás de un proxy: así req.ip es la IP real del usuario
// (la usa el límite de intentos de inicio de sesión)
app.set('trust proxy', 1);
app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173' }));
app.use(express.json({ limit: '100kb' }));

// Archivo en memoria, máximo 15 MB, solo .csv / .xlsx
const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 },
    fileFilter: (req, file, cb) => cb(null, /\.(csv|xlsx|xls)$/i.test(file.originalname)),
});

const COLUMNAS = [
    'id', 'product_title', 'tour_normalizado', 'modalidad', 'estado_producto', 'start_date', 'status',
    'total_participants', 'total_price_with_discount', 'currency', 'channel_title', 'affiliate_commission',
    'discount_amount', 'precio_original', 'moneda_original', 'seller_title', 'creation_date', 'cancellation_date', 'carga_id',
];

// ============ Autenticación ============
app.post('/api/auth/login', async (req, res) => {
    const ip = req.ip;
    const minutos = auth.loginBloqueado(ip);
    if (minutos) return res.status(429).json({ error: `Demasiados intentos. Intenta de nuevo en ${minutos} min.` });

    const usuario = String(req.body?.usuario || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!usuario || !password) return res.status(400).json({ error: 'Escribe tu usuario y contraseña.' });

    const [rows] = await pool.execute(
        'SELECT id, usuario, nombre, password_hash FROM usuarios WHERE usuario = ? AND activo = 1',
        [usuario]
    );
    const u = rows[0];
    if (!u || !auth.verifyPassword(password, u.password_hash)) {
        auth.registrarFallo(ip);
        return res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
    }

    auth.limpiarFallos(ip);
    await pool.execute('UPDATE usuarios SET ultimo_acceso = NOW() WHERE id = ?', [u.id]);
    res.json({ token: auth.crearToken(u), usuario: { usuario: u.usuario, nombre: u.nombre } });
});

app.get('/api/auth/me', auth.requireAuth, (req, res) => {
    res.json({ usuario: { usuario: req.usuario.usuario, nombre: req.usuario.nombre }, gemini: Boolean(process.env.GEMINI_API_KEY) });
});

// Todo lo que sigue requiere sesión
app.use('/api', auth.requireAuth);

// ============ Carga del reporte de Bókun ============
// Cada archivo se guarda como una carga nueva del historial; las cargas anteriores no se tocan.
app.post('/api/upload', upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Selecciona un archivo .csv o .xlsx exportado de Bókun.' });

    let filas;
    try {
        filas = leerArchivo(req.file.buffer, req.file.originalname);
    } catch (e) {
        return res.status(400).json({ error: 'No se pudo leer el archivo. ¿Es un CSV/Excel válido?' });
    }
    if (!filas.length) return res.status(400).json({ error: 'El archivo no tiene filas.' });
    if (!('ID' in filas[0]) && !('BOOKING_ID' in filas[0])) {
        return res.status(400).json({
            error: 'No se encontró la columna ID en el archivo. Columnas detectadas: ' + Object.keys(filas[0]).slice(0, 15).join(', '),
        });
    }

    const { reservas, sinId, fechasInvalidas, duplicadas, convertidas, sinTipoDeCambio } = normalizarReservas(filas);
    if (!reservas.length) return res.status(400).json({ error: 'Ninguna fila tiene ID de reservación.' });

    const fechas = reservas.map((r) => r.start_date).filter(Boolean).sort();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [carga] = await conn.execute(
            `INSERT INTO cargas (nombre_archivo, usuario, filas_archivo, insertadas, duplicadas, sin_id, fecha_min, fecha_max)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [req.file.originalname.slice(0, 255), req.usuario.usuario, filas.length, reservas.length, duplicadas, sinId, fechas[0] || null, fechas.at(-1) || null]
        );

        // La carga y sus reservas se guardan en una transacción: si algo falla, la BD se queda como estaba.
        const LOTE = 500;
        for (let i = 0; i < reservas.length; i += LOTE) {
            const lote = reservas.slice(i, i + LOTE).map((r) => COLUMNAS.map((c) => (c === 'carga_id' ? carga.insertId : r[c])));
            await conn.query(`INSERT INTO reservaciones (${COLUMNAS.join(', ')}) VALUES ?`, [lote]);
        }

        await conn.commit();
        res.json({
            message: 'Carga guardada en el historial',
            cargaId: carga.insertId,
            archivo: req.file.originalname,
            filasArchivo: filas.length,
            totalProcesados: reservas.length,
            duplicadasEnArchivo: duplicadas,
            sinId,
            fechasInvalidas,
            convertidas,
            sinTipoDeCambio,
            periodo: { desde: fechas[0] || null, hasta: fechas.at(-1) || null },
        });
    } catch (error) {
        await conn.rollback();
        console.error('Error guardando el archivo:', error);
        const msg = error.code === 'ER_DUP_ENTRY'
            ? 'La base de datos todavía no está preparada para el historial. Ejecuta npm run setup-db en la carpeta backend y vuelve a intentar.'
            : 'Error al guardar en la base de datos: ' + error.message;
        res.status(500).json({ error: msg });
    } finally {
        conn.release();
    }
});

// ============ Historial de cargas y lectura de datos ============
// Solo se listan las cargas que todavía tienen reservas guardadas
const SQL_CARGAS = `
    SELECT c.id, c.nombre_archivo, c.usuario, c.filas_archivo, c.insertadas, c.duplicadas, c.sin_id,
           c.fecha_min, c.fecha_max, c.creado, x.reservas
    FROM cargas c
    JOIN (SELECT carga_id, COUNT(*) AS reservas FROM reservaciones GROUP BY carga_id) x ON x.carga_id = c.id
    ORDER BY c.id DESC`;

// Valida el id de carga recibido; sin id se usa la carga más reciente
async function resolverCarga(valor) {
    if (valor !== undefined && valor !== null && valor !== '') {
        const id = Number(valor);
        return Number.isInteger(id) && id > 0 ? id : null;
    }
    const [[ultima]] = await pool.query('SELECT MAX(carga_id) AS id FROM reservaciones');
    return ultima?.id || null;
}

app.get('/api/cargas', async (req, res) => {
    const [rows] = await pool.query(SQL_CARGAS);
    res.json(rows);
});

app.get('/api/cargas/ultima', async (req, res) => {
    const [rows] = await pool.query(SQL_CARGAS + ' LIMIT 1');
    res.json(rows[0] || null);
});

// Reservas de una carga (?carga=ID); sin parámetro, las de la carga más reciente
app.get('/api/reservas', async (req, res) => {
    const cargaId = await resolverCarga(req.query.carga);
    if (!cargaId) return res.json([]);
    const [rows] = await pool.query(
        `SELECT ${COLUMNAS.filter((c) => c !== 'carga_id').join(', ')} FROM reservaciones WHERE carga_id = ? ORDER BY start_date DESC`,
        [cargaId]
    );
    res.json(rows);
});

// Quitar una carga del historial (la bitácora en `cargas` se conserva)
app.delete('/api/cargas/:id', async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'Carga no válida.' });
    const [r] = await pool.query('DELETE FROM reservaciones WHERE carga_id = ?', [id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Esa carga ya no está en el historial.' });
    res.json({ eliminadas: r.affectedRows });
});

// Vaciar todo el historial (no borra usuarios ni la bitácora de cargas)
app.delete('/api/reservas', async (req, res) => {
    const [r] = await pool.query('DELETE FROM reservaciones');
    res.json({ eliminadas: r.affectedRows });
});

// ============ Recomendaciones con Gemini ============
// Caché en memoria: la misma consulta sobre los mismos datos no vuelve a gastar cuota de Gemini
// (recargar la página, regresar a un filtro ya visto...). Se invalida sola si cambian los datos.
const cacheIa = new Map();
const CACHE_IA_HORAS = 12;
const CACHE_IA_MAX = 200;

app.post('/api/recomendaciones', async (req, res) => {
    // Se respetan los mismos filtros que el usuario tiene en pantalla
    const { base, mes, tour, canal, pregunta, carga } = req.body || {};
    const cargaId = await resolverCarga(carga);
    if (!cargaId) return res.status(400).json({ error: 'No hay datos para analizar. Sube primero un reporte de Bókun.' });
    // Columna de fecha según la base elegida en el dashboard (lista cerrada: no se arma SQL con texto del usuario)
    const campos = { tour: 'start_date', compra: 'creation_date', cancelacion: 'cancellation_date' };
    const campo = campos[base] || 'start_date';
    let sql = 'SELECT tour_normalizado, modalidad, start_date, creation_date, cancellation_date, status, total_participants, total_price_with_discount, currency, channel_title, affiliate_commission FROM reservaciones';
    const where = ['carga_id = ?'];
    const params = [cargaId];
    if (base === 'cancelacion') where.push("status LIKE '%CANCEL%'");
    if (mes && /^\d{4}-\d{2}$/.test(mes)) {
        where.push(`DATE_FORMAT(${campo}, '%Y-%m') = ?`);
        params.push(mes);
    }
    if (tour && tour !== 'todos') {
        where.push('tour_normalizado = ?');
        params.push(tour);
    }
    if (canal && canal !== 'todos') {
        where.push('channel_title = ?');
        params.push(canal);
    }
    sql += ' WHERE ' + where.join(' AND ');
    const [rows] = await pool.query(sql, params);
    if (!rows.length) return res.status(400).json({ error: 'No hay datos para analizar. Sube primero un reporte de Bókun.' });

    const huella = crypto.createHash('sha1').update(JSON.stringify(rows)).digest('hex');
    const clave = JSON.stringify([huella, base, mes, tour, canal, String(pregunta || '').trim().toLowerCase()]);
    const guardado = cacheIa.get(clave);
    if (guardado && Date.now() - guardado.cuando < CACHE_IA_HORAS * 3600000 && !req.body?.forzar) {
        return res.json({ ...guardado.resultado, desdeCache: true });
    }

    // Gemini puede tardar más de un minuto y el proxy del hosting corta las peticiones largas (error 504).
    // Por eso el análisis corre en segundo plano: se responde al instante con un id de trabajo
    // y el frontend consulta GET /api/recomendaciones/:id hasta que esté listo.
    // Si ya hay un trabajo en curso con la misma consulta, se reutiliza.
    const enCurso = [...trabajosIa.values()].find((t) => t.clave === clave && t.estado === 'pendiente');
    if (enCurso) return res.status(202).json({ trabajo: enCurso.id });

    const trabajo = { id: crypto.randomUUID(), clave, estado: 'pendiente', creado: Date.now() };
    trabajosIa.set(trabajo.id, trabajo);
    limpiarTrabajos();
    generarRecomendaciones(rows, { pregunta, base: campos[base] ? base : 'tour' })
        .then((resultado) => {
            if (cacheIa.size >= CACHE_IA_MAX) cacheIa.delete(cacheIa.keys().next().value);
            cacheIa.set(clave, { resultado, cuando: Date.now() });
            Object.assign(trabajo, { estado: 'listo', resultado });
        })
        .catch((e) => {
            console.error('Gemini:', e.message);
            Object.assign(trabajo, { estado: 'error', status: e.status || 502, error: 'No se pudieron generar recomendaciones: ' + e.message });
        });
    res.status(202).json({ trabajo: trabajo.id });
});

// Trabajos de IA en memoria; se borran 15 minutos después de crearse
const trabajosIa = new Map();
function limpiarTrabajos() {
    const limite = Date.now() - 15 * 60000;
    for (const [id, t] of trabajosIa) if (t.creado < limite) trabajosIa.delete(id);
}

app.get('/api/recomendaciones/:id', (req, res) => {
    const t = trabajosIa.get(req.params.id);
    if (!t) return res.status(404).json({ error: 'El análisis ya no está disponible. Vuelve a generarlo.' });
    if (t.estado === 'pendiente') return res.json({ estado: 'pendiente' });
    if (t.estado === 'error') return res.status(t.status).json({ error: t.error });
    res.json({ estado: 'listo', resultado: t.resultado });
});

// ============ Frontend compilado (producción) ============
// Si existe frontend/dist (npm run build en la raíz), esta misma app sirve el dashboard:
// un solo subdominio para la página y la API, sin configurar CORS.
const DIST = path.join(__dirname, '..', 'frontend', 'dist');
if (require('fs').existsSync(path.join(DIST, 'index.html'))) {
    app.use(express.static(DIST, { index: false, maxAge: '1h' }));
    app.use((req, res, next) => {
        if (req.method !== 'GET' || req.path.startsWith('/api')) return next();
        res.sendFile(path.join(DIST, 'index.html'));
    });
}

// Manejo de errores (Express 5 captura los errores de funciones async)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        return res.status(400).json({ error: err.code === 'LIMIT_FILE_SIZE' ? 'El archivo pesa más de 15 MB.' : err.message });
    }
    console.error(err);
    res.status(500).json({ error: 'Error interno del servidor.' });
});

const PORT = Number(process.env.PORT || 3001);
app.listen(PORT, async () => {
    console.log(`🚀 Backend en http://localhost:${PORT}`);
    await probarConexion();
    // Crea/ajusta las tablas automáticamente al arrancar (no borra datos)
    try {
        // Solo se muestran los avisos (⚠) para no llenar la consola
        await prepararEsquema({ log: (m) => m.startsWith('⚠') && console.warn(m) });
    } catch (e) {
        console.error('⚠ No se pudo preparar el esquema de la BD:', e.message);
    }
    if (!process.env.GEMINI_API_KEY) console.warn('ℹ GEMINI_API_KEY no está definida: el panel de IA quedará deshabilitado.');
});
