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

const texto = (v, max = 255) => (v === null || v === undefined ? null : String(v).trim().slice(0, max) || null);

// ---------- Lectura del archivo ----------
function leerArchivo(buffer, nombreArchivo = '') {
    const esCsv = /\.csv$/i.test(nombreArchivo);
    // En CSV leemos todo como texto (raw) para interpretar nosotros las fechas día/mes
    const workbook = xlsx.read(buffer, esCsv ? { type: 'buffer', raw: true, codepage: 65001 } : { type: 'buffer', cellDates: true });
    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    const filasCrudas = xlsx.utils.sheet_to_json(hoja, { defval: null, raw: true });

    return filasCrudas.map((fila) => {
        const r = {};
        for (const [k, v] of Object.entries(fila)) r[normalizarEncabezado(k)] = v;
        return r;
    });
}

// Convierte las filas del archivo en registros listos para la BD, sin duplicados.
function normalizarReservas(filas) {
    const porId = new Map();
    let sinId = 0;
    let fechasInvalidas = 0;
    let duplicadas = 0;

    for (const row of filas) {
        const id = texto(row.ID ?? row.BOOKING_ID ?? row.CONFIRMATION_CODE, 100);
        if (!id) { sinId++; continue; }

        const productTitle = texto(row.PRODUCT_TITLE ?? row.PRODUCT, 500) || 'Desconocido';
        const mapping = clasificarTour(productTitle);
        const startDate = parsearFecha(row.START_DATE ?? row.DATE);
        if (!startDate) fechasInvalidas++;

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
            total_price_with_discount: parsearNumero(row.TOTAL_PRICE_WITH_DISCOUNT ?? row.TOTAL_PRICE),
            currency: texto(row.CURRENCY, 10)?.toUpperCase() || null,
            channel_title: texto(row.CHANNEL_TITLE ?? row.CHANNEL, 255),
            affiliate_commission: parsearNumero(row.AFFILIATE_COMMISSION),
        });
    }

    return { reservas: [...porId.values()], sinId, fechasInvalidas, duplicadas };
}

module.exports = { leerArchivo, normalizarReservas, parsearFecha, parsearNumero, clasificarTour, normalizarEncabezado };
