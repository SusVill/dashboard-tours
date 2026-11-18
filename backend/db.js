const path = require('path');
const mysql = require('mysql2/promise');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const faltantes = ['DB_HOST', 'DB_USER', 'DB_PASSWORD', 'DB_NAME'].filter((k) => !process.env[k]);
if (faltantes.length) {
    console.error(`❌ Faltan variables en backend/.env: ${faltantes.join(', ')} (usa .env.example como guía)`);
    process.exit(1);
}

// Un solo pool para toda la app (antes se creaba uno nuevo en cada petición)
const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    waitForConnections: true,
    connectionLimit: 5,
    // Las fechas llegan como texto 'YYYY-MM-DD HH:mm:ss' y no se recorren por zona horaria
    dateStrings: true,
    charset: 'utf8mb4',
});

async function probarConexion() {
    try {
        const conn = await pool.getConnection();
        conn.release();
        console.log('✅ Conexión exitosa a MySQL en Hostinger');
    } catch (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        console.error('   Revisa backend/.env y que tu IP esté autorizada en Hostinger (Bases de datos → MySQL remoto).');
    }
}

module.exports = { pool, probarConexion };
