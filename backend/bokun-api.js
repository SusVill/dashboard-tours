// Conexión directa con la API REST de Bókun (alternativa a subir el CSV a mano).
//
// Autenticación (verificada con el ejemplo oficial de bokun.dev):
//   X-Bokun-Date      fecha UTC "yyyy-MM-dd HH:mm:ss"
//   X-Bokun-AccessKey llave de acceso
//   X-Bokun-Signature Base64( HMAC-SHA1( llaveSecreta, fecha + accessKey + MÉTODO + ruta?query ) )
//
// Modos (BOKUN_MODO en .env):
//   demo  -> genera reservas simuladas con la misma forma que la API. No necesita llaves.
//   api   -> consulta la cuenta real de Bókun con BOKUN_ACCESS_KEY y BOKUN_SECRET_KEY.
//
// IMPORTANTE: la ruta de búsqueda y los nombres de campos de la respuesta se tomaron de la
// referencia pública de Bókun, pero no se han probado con una cuenta real. Antes de usarlo
// en producción, ejecuta "npm run bokun -- --muestra" con llaves reales y ajusta aFilas()
// si algún campo se llama distinto.
const crypto = require('crypto');
const { catalogoTours } = require('./bokun');

const URL_PRUEBAS = 'https://api.bokuntest.com';
const TAMANO_PAGINA = 100;
const MAX_PAGINAS = 200;
const ZONA = process.env.BOKUN_ZONA_HORARIA || 'America/Mexico_City';

const modo = () => (process.env.BOKUN_MODO || '').toLowerCase();
const tieneLlaves = () => Boolean(process.env.BOKUN_ACCESS_KEY && process.env.BOKUN_SECRET_KEY);

function estado() {
    const m = modo();
    if (m === 'demo') return { disponible: true, modo: 'demo' };
    if (m === 'api' && tieneLlaves()) return { disponible: true, modo: 'api' };
    if (m === 'api') return { disponible: false, modo: 'api', motivo: 'Faltan BOKUN_ACCESS_KEY y BOKUN_SECRET_KEY.' };
    return { disponible: false, modo: null };
}

// ---------- Firma ----------
const fechaUtc = (d = new Date()) => d.toISOString().slice(0, 19).replace('T', ' ');

function firmar({ fecha, accessKey, secretKey, metodo, ruta }) {
    return crypto.createHmac('sha1', secretKey).update(fecha + accessKey + metodo.toUpperCase() + ruta, 'utf8').digest('base64');
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

async function peticion(metodo, ruta, cuerpo, intento = 1) {
    const base = (process.env.BOKUN_API_URL || URL_PRUEBAS).replace(/\/+$/, '');
    const accessKey = process.env.BOKUN_ACCESS_KEY;
    const fecha = fechaUtc();
    let res;
    try {
        res = await fetch(base + ruta, {
            method: metodo,
            headers: {
                'X-Bokun-Date': fecha,
                'X-Bokun-AccessKey': accessKey,
                'X-Bokun-Signature': firmar({ fecha, accessKey, secretKey: process.env.BOKUN_SECRET_KEY, metodo, ruta }),
                'Content-Type': 'application/json;charset=UTF-8',
                Accept: 'application/json',
            },
            body: cuerpo ? JSON.stringify(cuerpo) : undefined,
            signal: AbortSignal.timeout(30000),
        });
    } catch (e) {
        const err = new Error(e.name === 'TimeoutError' ? 'Bókun tardó demasiado en responder.' : `No se pudo conectar con ${base}.`);
        err.status = 504;
        throw err;
    }

    // Límite de Bókun: 400 peticiones por minuto. Si se pasa, responde 429 con Retry-After.
    if (res.status === 429 && intento <= 3) {
        const segundos = Number(res.headers.get('retry-after')) || 5;
        await esperar(Math.min(segundos, 60) * 1000);
        return peticion(metodo, ruta, cuerpo, intento + 1);
    }
    const texto = await res.text();
    if (!res.ok) {
        const err = new Error(
            res.status === 401 || res.status === 403
                ? 'Bókun rechazó las llaves. Revisa BOKUN_ACCESS_KEY, BOKUN_SECRET_KEY y la hora del servidor.'
                : `Bókun respondió ${res.status}: ${texto.slice(0, 200)}`
        );
        err.status = 502;
        throw err;
    }
    try {
        return JSON.parse(texto);
    } catch {
        const err = new Error('Bókun respondió algo que no es JSON.');
        err.status = 502;
        throw err;
    }
}

// ---------- Búsqueda de reservas ----------
// base: 'tour' filtra por fecha del tour; 'compra' por fecha de creación de la reserva
function cuerpoBusqueda({ desde, hasta, base, pagina }) {
    const rango = { from: desde, to: hasta, includeLower: true, includeUpper: true };
    return {
        bookingRole: process.env.BOKUN_ROL || 'SUPPLIER',
        [base === 'compra' ? 'creationDateRange' : 'startDateRange']: rango,
        page: pagina,
        pageSize: TAMANO_PAGINA,
    };
}

async function buscarReservas({ desde, hasta, base = 'tour' }) {
    if (modo() === 'demo') return reservasDemo({ desde, hasta, base });

    const ruta = process.env.BOKUN_RUTA_BUSQUEDA || '/booking.json/booking-search';
    const items = [];
    for (let pagina = 1; pagina <= MAX_PAGINAS; pagina++) {
        const r = await peticion('POST', ruta, cuerpoBusqueda({ desde, hasta, base, pagina }));
        const lote = r.items || r.results || [];
        items.push(...lote);
        const total = Number(r.totalHits ?? r.total ?? 0);
        if (!lote.length || lote.length < TAMANO_PAGINA || (total && items.length >= total)) break;
    }
    return items;
}

// ---------- Conversión a las mismas columnas del reporte CSV ----------
// Así se reutiliza normalizarReservas() sin tocar la limpieza existente.
const partes = (d) =>
    Object.fromEntries(
        new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
            .formatToParts(d)
            .map((p) => [p.type, p.value])
    );

// Bókun puede mandar fechas como milisegundos o como texto ISO. Devuelve texto local de Puerto Vallarta.
function fechaLocal(v) {
    if (v === null || v === undefined || v === '') return null;
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)) return v;
    const d = new Date(typeof v === 'number' || /^\d+$/.test(v) ? Number(v) : v);
    if (isNaN(d)) return null;
    const p = partes(d);
    return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second}`;
}

const monto = (v) => (v && typeof v === 'object' ? v.amount ?? v.value ?? 0 : v ?? 0);
const titulo = (v) => (v && typeof v === 'object' ? v.title ?? v.name ?? null : v ?? null);

function participantes(pb) {
    if (pb.totalParticipants !== undefined) return pb.totalParticipants;
    if (Array.isArray(pb.fields?.priceCategoryBookings)) return pb.fields.priceCategoryBookings.reduce((s, c) => s + (c.quantity ?? 1), 0);
    if (Array.isArray(pb.participants)) return pb.participants.length;
    return pb.passengers ?? 0;
}

// Una fila por producto reservado (una reserva puede incluir varios tours)
function aFilas(items) {
    const filas = [];
    for (const b of items) {
        const productos = b.productBookings?.length ? b.productBookings : [b];
        productos.forEach((pb, i) => {
            filas.push({
                ID: pb.productConfirmationCode || pb.confirmationCode || (productos.length > 1 ? `${b.confirmationCode}-${i + 1}` : b.confirmationCode) || b.id,
                PRODUCT_TITLE: titulo(pb.product) || pb.title || b.productTitle,
                START_DATE: fechaLocal(pb.startDate ?? pb.date ?? b.startDate),
                START_TIME: pb.startTime ?? pb.startTimeStr ?? null,
                STATUS: pb.status || b.status,
                TOTAL_PARTICIPANTS: participantes(pb),
                TOTAL_PRICE: monto(pb.totalPrice ?? b.totalPrice),
                CURRENCY: pb.currency || b.currency,
                CHANNEL_TITLE: titulo(b.channel) || titulo(b.bookingChannel),
                SELLER_TITLE: titulo(b.seller) || titulo(b.agent),
                AFFILIATE_COMMISSION: monto(pb.affiliateCommission ?? b.affiliateCommission),
                DISCOUNT_AMOUNT: monto(pb.discountAmount ?? b.discountAmount),
                CREATION_DATE: fechaLocal(b.creationDate),
                CANCELLATION_DATE: fechaLocal(pb.cancellationDate ?? b.cancellationDate),
        });
        });
    }
    return filas;
}

// ---------- Modo demo ----------
// Datos inventados con la forma de la API, para enseñar la función sin llaves reales.
function aleatorio(semilla) {
    let s = semilla >>> 0;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
}

function reservasDemo({ desde, hasta, base }) {
    const ini = Date.parse(desde + 'T12:00:00Z');
    const fin = Date.parse(hasta + 'T12:00:00Z');
    const rnd = aleatorio(ini / 86400000 + fin / 86400000);
    const tours = Object.keys(catalogoTours);
    const canales = ['Viator', 'GetYourGuide', 'mismaloyaxtreme.com', 'backend', 'Airbnb Experiences'];
    const precios = { USD: [65, 95, 120, 450], MXN: [1200, 1800, 2400, 8500] };
    const items = [];
    let n = 1;
    for (let t = ini; t <= fin; t += 86400000) {
        const porDia = Math.floor(rnd() * 5);
        for (let k = 0; k < porDia; k++) {
            const moneda = rnd() < 0.8 ? 'USD' : 'MXN';
            const personas = 1 + Math.floor(rnd() * 6);
            const anticipo = Math.floor(rnd() * 30) * 86400000;
            const fechaTour = base === 'compra' ? t + anticipo : t;
            const creada = base === 'compra' ? t : t - anticipo;
            const cancelada = rnd() < 0.08;
            items.push({
                confirmationCode: `DEMO-${n++}`,
                status: cancelada ? 'CANCELLED' : 'CONFIRMED',
                creationDate: creada,
                cancellationDate: cancelada ? creada + 86400000 : null,
                currency: moneda,
                totalPrice: precios[moneda][Math.floor(rnd() * 4)] * personas,
                channel: { title: canales[Math.floor(rnd() * canales.length)] },
                productBookings: [{
                    product: { title: tours[Math.floor(rnd() * tours.length)] },
                    startDate: new Date(fechaTour).toISOString().slice(0, 10),
                    startTime: ['09:00', '11:30', '17:30'][Math.floor(rnd() * 3)],
                    totalParticipants: personas,
                }],
        });
        }
    }
    return items;
}

module.exports = { estado, buscarReservas, aFilas, firmar, fechaUtc, fechaLocal };
