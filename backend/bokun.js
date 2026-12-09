// Lectura y normalización del reporte exportado de Bókun (.csv o .xlsx)
const xlsx = require('xlsx');

// ---------- Catálogo de tours ----------
const catalogoTours = {
    "Los Arcos 5 islands Snorkeling Cliff Jumping and Hidden Beach": { norm: "Los Arcos Snorkeling", mod: "Grupal", est: "Activo/histórico" },
    "Sunset and Bioluminescence Boat Tour at Los Arcos Islands": { norm: "Sunset & Bioluminescence", mod: "Grupal", est: "Activo/histórico" },
    "Snorkeling at Los Arcos 5 islands Hidden Beach and Cliff Jumping": { norm: "Los Arcos Snorkeling", mod: "Grupal", est: "Activo/histórico" },
    "(Group Tour) Sunset & Bioluminescence Adventure at Los Arcos": { norm: "Sunset & Bioluminescence", mod: "Grupal", est: "Activo/histórico" },
    "(Private) Snorkeling at Los Arcos 5 islands Hidden Beach and Cliff Jumping": { norm: "Los Arcos Snorkeling", mod: "Privado", est: "Activo/histórico" },
    "Private Fishing for Lunch Experience in Vallarta Bay": { norm: "Private Fishing Charter", mod: "Privado", est: "Activo" },
    "26ft Panga, Build Your Adventure — Hourly Rental (Minimum 3 Hours)": { norm: "Rent the Boat", mod: "Renta por hora", est: "Activo" },
    "Ocean and Jungle: Snorkel, Quimixto Waterfall and Beach Adventure": { norm: "Ocean & Jungle – Quimixto", mod: "Grupal", est: "Activo/histórico" },
    "(Private) Sunset & Bioluminescence Adventure at Los Arcos": { norm: "Sunset & Bioluminescence", mod: "Privado", est: "Activo" },
    "Whale Watching & Los Arcos Adventure": { norm: "Whale Watching & Los Arcos", mod: "No grupal", est: "Temporada" },
    "Los Arcos Adventure: Snorkeling, Sightseeing & Beach Hopping Bliss": { norm: "Los Arcos y Las Ánimas", mod: "No grupal", est: "Histórico" },
    "Yelapa Adventure, Los Arcos, Snorkeling and Village Discovery!": { norm: "Yelapa Adventure", mod: "No grupal", est: "Activo/histórico" },
    // Agregados con el reporte de noviembre 2026 (revisar modalidad de los marcados "Por confirmar")
    "(Group Tour) Snorkeling at Los Arcos 5 Islands Hidden Beach and Cliff Jumping": { norm: "Los Arcos Snorkeling", mod: "Grupal", est: "Activo" },
    "Los Arcos Snorkeling & 5 Island Adventure": { norm: "Los Arcos Snorkeling", mod: "Por confirmar", est: "Activo" },
    "33 ft Super Panga, Build Your Adventure — Hourly Rental (Minimum 3 Hours)": { norm: "Rent the Boat", mod: "Renta por hora", est: "Activo" },
    "(Private) Yelapa Adventure, Snorkeling, Waterfall and Village Discovery": { norm: "Yelapa Adventure", mod: "Privado", est: "Activo" },
    "Ziplining at El Edén – Jungle Adventure in Mismaloya": { norm: "Ziplining El Edén", mod: "Por confirmar", est: "Activo" },
};

// Compara títulos ignorando mayúsculas, espacios extra y tipos de guion/comillas
const claveTitulo = (t) =>
    String(t || '')
        .toLowerCase()
        .replace(/[–—‒-]+/g, '-')
        .replace(/[‘’“”"']/g, '')
        .replace(/\s+/g, ' ')
        .trim();

const catalogoPorClave = new Map(Object.entries(catalogoTours).map(([k, v]) => [claveTitulo(k), v]));

// Si Bókun cambia ligeramente el nombre de un tour, intentamos clasificarlo por palabras clave
const reglasPalabraClave = [
    { re: /biolumin/, norm: 'Sunset & Bioluminescence' },
    { re: /fishing/, norm: 'Private Fishing Charter' },
    { re: /panga|rental|rent/, norm: 'Rent the Boat' },
    { re: /quimixto/, norm: 'Ocean & Jungle – Quimixto' },
    { re: /whale/, norm: 'Whale Watching & Los Arcos' },
    { re: /yelapa/, norm: 'Yelapa Adventure' },
    { re: /zipline|ziplining|tirolesa/, norm: 'Ziplining El Edén' },
    { re: /animas|ánimas|beach hopping/, norm: 'Los Arcos y Las Ánimas' },
    { re: /snorkel/, norm: 'Los Arcos Snorkeling' },
];

function clasificarTour(titulo) {
    const clave = claveTitulo(titulo);
    const exacto = catalogoPorClave.get(clave);
    if (exacto) return exacto;
    const regla = reglasPalabraClave.find((r) => r.re.test(clave));
    if (!regla) return { norm: 'Otro', mod: 'Sin clasificar', est: 'Desconocido' };
    const mod = /private|privado/.test(clave) ? 'Privado' : /group|grupal/.test(clave) ? 'Grupal' : 'Sin clasificar';
    return { norm: regla.norm, mod, est: 'Sin catálogo' };
}

// ---------- Utilidades de parseo ----------
// "Product title" / "PRODUCT_TITLE" / "product-title" -> "PRODUCT_TITLE"
const normalizarEncabezado = (h) =>
    String(h)
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .replace(/^_|_$/g, '');

const pad = (n) => String(n).padStart(2, '0');
const aMysql = (y, m, d, hh = 0, mm = 0, ss = 0) => `${y}-${pad(m)}-${pad(d)} ${pad(hh)}:${pad(mm)}:${pad(ss)}`;

function fechaValida(y, m, d) {
    const f = new Date(Date.UTC(y, m - 1, d));
    return y > 1990 && y < 2100 && f.getUTCMonth() === m - 1 && f.getUTCDate() === d;
}

// Acepta Date, número de serie de Excel o texto en formatos comunes. Devuelve 'YYYY-MM-DD HH:mm:ss' o null.
function parsearFecha(valor) {
    if (valor === null || valor === undefined || valor === '') return null;

    if (valor instanceof Date) {
        if (isNaN(valor)) return null;
        return aMysql(valor.getFullYear(), valor.getMonth() + 1, valor.getDate(), valor.getHours(), valor.getMinutes(), valor.getSeconds());
    }

    if (typeof valor === 'number') {
        const p = xlsx.SSF.parse_date_code(valor);
        return p && fechaValida(p.y, p.m, p.d) ? aMysql(p.y, p.m, p.d, p.H, p.M, Math.floor(p.S)) : null;
    }

    const s = String(valor).trim();
    let m;

    // 2025-03-14, 2025-03-14 09:00, 2025-03-14T09:00:00
    if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) {
        const [, y, mo, d, hh = 0, mi = 0, ss = 0] = m;
        return fechaValida(+y, +mo, +d) ? aMysql(+y, +mo, +d, +hh || 0, +mi || 0, +ss || 0) : null;
    }

    // 14.03.2025 / 14/03/2025 / 03/14/2025 (+ hora opcional)
    if ((m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/))) {
        let [, a, b, y, hh = 0, mi = 0, ss = 0] = m;
        a = +a; b = +b; y = +y < 100 ? 2000 + +y : +y;
        // Por defecto día/mes (formato de Bókun); si el segundo número es > 12 es mes/día
        let [d, mo] = b > 12 ? [b, a] : [a, b];
        return fechaValida(y, mo, d) ? aMysql(y, mo, d, +hh || 0, +mi || 0, +ss || 0) : null;
    }

    // "Fri, Mar 14 2025", "March 14, 2025 9:00 AM", etc.
    const t = Date.parse(s.replace(/^[A-Za-z]{3},\s*/, ''));
    if (!isNaN(t)) {
        const f = new Date(t);
        return aMysql(f.getFullYear(), f.getMonth() + 1, f.getDate(), f.getHours(), f.getMinutes(), f.getSeconds());
    }
    return null;
}

// "1,234.50", "$1,234.50", "1.234,50", "MXN 950" -> número
function parsearNumero(valor) {
    if (typeof valor === 'number') return isFinite(valor) ? valor : 0;
    if (valor === null || valor === undefined) return 0;
    let s = String(valor).replace(/[^\d.,-]/g, '');
    if (!s) return 0;
    const ultimaComa = s.lastIndexOf(',');
    const ultimoPunto = s.lastIndexOf('.');
    if (ultimaComa > -1 && ultimoPunto > -1) {
        // El separador que aparece al final es el decimal
        s = ultimaComa > ultimoPunto ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    } else if (ultimaComa > -1) {
        s = /,\d{1,2}$/.test(s) ? s.replace(',', '.') : s.replace(/,/g, '');
    }
    const n = parseFloat(s);
    return isFinite(n) ? n : 0;
}

// Nombres de canal más claros para el dashboard
const CANALES = {
    backend: 'Venta directa (manual)', // reservas capturadas a mano en el panel de Bókun (WhatsApp, teléfono, en persona)
};
function nombreCanal(v) {
    const t = String(v ?? '').trim().replace(/\/+$/, ''); // quita "/" final (mismaloyapuertovallarta.com/)
    if (!t) return null;
    return CANALES[t.toLowerCase()] || t;
}

const texto = (v, max = 255) => (v === null || v === undefined ? null : String(v).trim().slice(0, max) || null);

// ---------- Lectura del archivo ----------
function leerArchivo(buffer, nombreArchivo = '') {
    const esCsv = /\.csv$/i.test(nombreArchivo);
    // CSV: todo como texto para interpretar nosotros las fechas día/mes.
    // XLSX: las fechas llegan como número de serie de Excel y se convierten sin corrimiento de zona horaria.
    const workbook = xlsx.read(buffer, esCsv ? { type: 'buffer', raw: true, codepage: 65001 } : { type: 'buffer' });
    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const filasCrudas = xlsx.utils.sheet_to_json(hoja, { defval: null, raw: true });

    return filasCrudas.map((fila) => {
        const r = {};
        for (const [k, v] of Object.entries(fila)) r[normalizarEncabezado(k)] = v;
        return r;
    });
}

// Une la fecha de salida con la hora (Bókun trae START_TIME en otra columna, ej. "18:00")
function unirFechaHora(fecha, hora) {
    if (!fecha) return null;
    const m = String(hora ?? '').trim().match(/^(\d{1,2}):(\d{2})(?:\s*([AaPp])\.?[Mm]\.?)?/);
    if (!m || !fecha.endsWith('00:00:00')) return fecha;
    let hh = Number(m[1]);
    if (m[3]?.toLowerCase() === 'p' && hh < 12) hh += 12;
    if (m[3]?.toLowerCase() === 'a' && hh === 12) hh = 0;
    return `${fecha.slice(0, 10)} ${pad(hh)}:${m[2]}:00`;
}

// Tipos de cambio a MXN desde .env (TIPO_CAMBIO_USD, TIPO_CAMBIO_CAD, TIPO_CAMBIO_EUR...)
function tipoDeCambio(moneda) {
    if (!moneda || moneda === 'MXN') return 1;
    const v = parseFloat(process.env[`TIPO_CAMBIO_${moneda}`]);
    return isFinite(v) && v > 0 ? v : null;
}

const r2 = (n) => Math.round(n * 100) / 100;

// Convierte las filas del archivo en registros listos para la BD, sin duplicados.
function normalizarReservas(filas) {
    const porId = new Map();
    let sinId = 0;
    let fechasInvalidas = 0;
    let duplicadas = 0;
    const convertidas = {}; // { USD: { filas, tipo } }
    const sinTipoDeCambio = {}; // { USD: filas }

    for (const row of filas) {
        const id = texto(row.ID ?? row.BOOKING_ID ?? row.CONFIRMATION_CODE, 100);
        if (!id) { sinId++; continue; }

        const productTitle = texto(row.PRODUCT_TITLE ?? row.PRODUCT, 500) || 'Desconocido';
        const mapping = clasificarTour(productTitle);
        const startDate = unirFechaHora(parsearFecha(row.START_DATE ?? row.DATE), row.START_TIME);
        if (!startDate) fechasInvalidas++;

        const monedaOriginal = texto(row.CURRENCY, 10)?.toUpperCase() || 'MXN';
        const precioOriginal = parsearNumero(row.TOTAL_PRICE_WITH_DISCOUNT ?? row.TOTAL_PRICE);
        const comisionOriginal = parsearNumero(row.AFFILIATE_COMMISSION);
        const descuentoOriginal = parsearNumero(row.DISCOUNT_AMOUNT);
        const tc = tipoDeCambio(monedaOriginal);
        if (monedaOriginal !== 'MXN') {
            if (tc) convertidas[monedaOriginal] = { filas: (convertidas[monedaOriginal]?.filas || 0) + 1, tipo: tc };
            else sinTipoDeCambio[monedaOriginal] = (sinTipoDeCambio[monedaOriginal] || 0) + 1;
        }
        const aMxn = (n) => (tc ? r2(n * tc) : n);

        if (porId.has(id)) duplicadas++;
        // Si el ID se repite dentro del mismo archivo, se queda la última fila
        porId.set(id, {
            id,
            product_title: productTitle,
            tour_normalizado: mapping.norm,
            modalidad: mapping.mod,
            estado_producto: mapping.est,
            start_date: startDate,
            status: texto(row.STATUS, 50)?.toUpperCase() || null,
            total_participants: Math.round(parsearNumero(row.TOTAL_PARTICIPANTS)),
            // Montos en MXN (si hay tipo de cambio); el monto original se guarda aparte
            total_price_with_discount: aMxn(precioOriginal),
            currency: tc ? 'MXN' : monedaOriginal,
            channel_title: texto(nombreCanal(row.CHANNEL_TITLE ?? row.CHANNEL), 255),
            affiliate_commission: aMxn(comisionOriginal),
            discount_amount: aMxn(descuentoOriginal),
            precio_original: precioOriginal,
            moneda_original: monedaOriginal,
            seller_title: texto(row.SELLER_TITLE, 255),
            creation_date: parsearFecha(row.CREATION_DATE),
            cancellation_date: parsearFecha(row.CANCELLATION_DATE),
        });
    }

    return { reservas: [...porId.values()], sinId, fechasInvalidas, duplicadas, convertidas, sinTipoDeCambio };
}

module.exports = { catalogoTours, leerArchivo, normalizarReservas, unirFechaHora, parsearFecha, parsearNumero, clasificarTour, normalizarEncabezado };
