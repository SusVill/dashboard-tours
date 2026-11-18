// Autenticación sin dependencias extra: usa el módulo "crypto" de Node.
// - Contraseñas: scrypt con sal aleatoria (nunca se guarda la contraseña en texto plano)
// - Sesión: token firmado con HMAC-SHA256 (mismo formato que un JWT HS256)
const crypto = require('crypto');

const SECRET = process.env.JWT_SECRET;
const SESSION_HOURS = Number(process.env.SESSION_HOURS || 8);

if (!SECRET || SECRET.length < 32 || SECRET.startsWith('cambia-esto')) {
    console.error('❌ Define JWT_SECRET en backend/.env (mínimo 32 caracteres aleatorios).');
    process.exit(1);
}

// ---------- Contraseñas ----------
const SCRYPT_KEYLEN = 64;

function hashPassword(password) {
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(password, salt, SCRYPT_KEYLEN).toString('hex');
    return `scrypt$${salt}$${hash}`;
}

function verifyPassword(password, stored) {
    if (typeof stored !== 'string') return false;
    const [algo, salt, hash] = stored.split('$');
    if (algo !== 'scrypt' || !salt || !hash) return false;
    const esperado = Buffer.from(hash, 'hex');
    const calculado = crypto.scryptSync(password, salt, esperado.length);
    return crypto.timingSafeEqual(esperado, calculado);
}

// ---------- Tokens ----------
const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');
const firmar = (data) => crypto.createHmac('sha256', SECRET).update(data).digest('base64url');

function crearToken(usuario) {
    const ahora = Math.floor(Date.now() / 1000);
    const header = b64url({ alg: 'HS256', typ: 'JWT' });
    const payload = b64url({
        sub: usuario.id,
        usuario: usuario.usuario,
        nombre: usuario.nombre,
        iat: ahora,
        exp: ahora + SESSION_HOURS * 3600,
    });
    return `${header}.${payload}.${firmar(`${header}.${payload}`)}`;
}

function verificarToken(token) {
    const partes = String(token || '').split('.');
    if (partes.length !== 3) return null;
    const [header, payload, firma] = partes;
    const esperada = Buffer.from(firmar(`${header}.${payload}`));
    const recibida = Buffer.from(firma);
    if (esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return null;
    try {
        const datos = JSON.parse(Buffer.from(payload, 'base64url').toString());
        if (!datos.exp || datos.exp < Math.floor(Date.now() / 1000)) return null;
        return datos;
    } catch {
        return null;
    }
}

// Middleware: exige "Authorization: Bearer <token>"
function requireAuth(req, res, next) {
    const [tipo, token] = (req.headers.authorization || '').split(' ');
    const datos = tipo === 'Bearer' ? verificarToken(token) : null;
    if (!datos) return res.status(401).json({ error: 'Sesión inválida o expirada. Inicia sesión de nuevo.' });
    req.usuario = datos;
    next();
}

// ---------- Límite de intentos de login (en memoria) ----------
const intentos = new Map(); // ip -> { fallos, hasta }
const MAX_FALLOS = 5;
const BLOQUEO_MS = 15 * 60 * 1000;

function loginBloqueado(ip) {
    const r = intentos.get(ip);
    if (!r) return 0;
    if (r.hasta && r.hasta > Date.now()) return Math.ceil((r.hasta - Date.now()) / 60000);
    if (r.hasta && r.hasta <= Date.now()) intentos.delete(ip);
    return 0;
}

function registrarFallo(ip) {
    const r = intentos.get(ip) || { fallos: 0, hasta: 0 };
    r.fallos += 1;
    if (r.fallos >= MAX_FALLOS) r.hasta = Date.now() + BLOQUEO_MS;
    intentos.set(ip, r);
}

const limpiarFallos = (ip) => intentos.delete(ip);

module.exports = {
    hashPassword,
    verifyPassword,
    crearToken,
    verificarToken,
    requireAuth,
    loginBloqueado,
    registrarFallo,
    limpiarFallos,
};
