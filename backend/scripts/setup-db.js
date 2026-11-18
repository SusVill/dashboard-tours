// Prepara la base de datos: crea tablas que falten y corrige `reservaciones`.
// Uso:  npm run setup-db             -> crea/ajusta sin borrar datos
//       npm run setup-db -- --limpiar -> además VACÍA reservaciones (quita los duplicados viejos)
const fs = require('fs');
const path = require('path');
const { pool } = require('../db');


async function columnas(tabla) {
    const [rows] = await pool.query(
        'SELECT COLUMN_NAME AS c FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ?',
        [tabla]
    );
    return new Set(rows.map((r) => r.c));
}

async function tienePrimaryKey(tabla) {
    const [rows] = await pool.query(
        "SELECT 1 FROM information_schema.TABLE_CONSTRAINTS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_TYPE = 'PRIMARY KEY'",
        [tabla]
    );
    return rows.length > 0;
}

async function prepararEsquema({ limpiar = false, log = console.log } = {}) {
    const sql = fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8');
    const sentencias = sql
        .split(';')
        .map((s) => s.replace(/--.*$/gm, '').trim())
        .filter(Boolean);
    for (const s of sentencias) await pool.query(s);
    log('✔ Tablas usuarios, cargas y reservaciones listas');

    // Ajustes para una tabla reservaciones que ya existía antes
    const cols = await columnas('reservaciones');
    const esperadas = {
        product_title: 'VARCHAR(500) NULL',
        tour_normalizado: 'VARCHAR(120) NULL',
        modalidad: 'VARCHAR(60) NULL',
        estado_producto: 'VARCHAR(60) NULL',
        start_date: 'DATETIME NULL',
        status: 'VARCHAR(50) NULL',
        total_participants: 'INT NOT NULL DEFAULT 0',
        total_price_with_discount: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
        currency: 'VARCHAR(10) NULL',
        channel_title: 'VARCHAR(255) NULL',
        affiliate_commission: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
        discount_amount: 'DECIMAL(12,2) NOT NULL DEFAULT 0',
        precio_original: 'DECIMAL(12,2) NULL',
        moneda_original: 'VARCHAR(10) NULL',
        seller_title: 'VARCHAR(255) NULL',
        creation_date: 'DATETIME NULL',
        cancellation_date: 'DATETIME NULL',
        carga_id: 'INT NULL',
    };
    for (const [col, def] of Object.entries(esperadas)) {
        if (!cols.has(col)) {
            await pool.query(`ALTER TABLE reservaciones ADD COLUMN \`${col}\` ${def}`);
            log(`✔ Columna ${col} agregada`);
        }
    }

    // Los IDs de Bókun pueden traer letras: el id debe ser texto, no número
    const [[tipoId]] = await pool.query(
        "SELECT DATA_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservaciones' AND COLUMN_NAME = 'id'"
    );
    if (tipoId && !/char/i.test(tipoId.t)) {
        try {
            await pool.query('ALTER TABLE reservaciones MODIFY id VARCHAR(100) NOT NULL');
            log('✔ Columna id convertida a texto');
        } catch (e) {
            log(`⚠ No se pudo convertir id a texto: ${e.message}`);
        }
    }

    // Tablas creadas con la primera versión guardaban las fechas como DATE (sin hora):
    // se pierde el horario de salida del tour. Se convierten a DATETIME.
    const [tiposFecha] = await pool.query(
        "SELECT COLUMN_NAME AS c, DATA_TYPE AS t FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'reservaciones' AND COLUMN_NAME IN ('start_date', 'creation_date', 'cancellation_date')"
    );
    for (const { c, t } of tiposFecha) {
        if (t.toLowerCase() === 'date') {
            await pool.query(`ALTER TABLE reservaciones MODIFY \`${c}\` DATETIME NULL`);
            log(`✔ Columna ${c} ahora guarda también la hora (vuelve a subir tu archivo para recuperar los horarios)`);
        }
    }

    if (limpiar) {
        await pool.query('DELETE FROM reservaciones');
        log('✔ Tabla reservaciones vaciada. Sube de nuevo tu CSV de Bókun desde el dashboard.');
    }

    if (!(await tienePrimaryKey('reservaciones'))) {
        const [[{ dup }]] = await pool.query(
            'SELECT COUNT(*) - COUNT(DISTINCT id) AS dup FROM reservaciones'
        );
        if (Number(dup) > 0) {
            log(`⚠ reservaciones no tiene llave primaria y hay ${dup} filas duplicadas (esta era la causa de la duplicación).`);
            log('  Corre:  npm run setup-db -- --limpiar   y vuelve a subir el CSV.');
        } else {
            try {
                await pool.query('ALTER TABLE reservaciones ADD PRIMARY KEY (id)');
                log('✔ Llave primaria agregada a reservaciones.id (ya no se podrán duplicar)');
            } catch (e) {
                log(`⚠ No se pudo agregar la llave primaria (${e.message}). La carga del CSV igual evita duplicados.`);
            }
        }
    } else {
        log('✔ reservaciones ya tiene llave primaria');
    }

    const [[{ n }]] = await pool.query('SELECT COUNT(*) AS n FROM usuarios');
    if (Number(n) === 0) log('ℹ No hay usuarios todavía. Crea uno con:  npm run crear-usuario');
}

module.exports = { prepararEsquema };

// Ejecutado directamente desde la terminal
if (require.main === module) {
    prepararEsquema({ limpiar: process.argv.includes('--limpiar') })
    .catch((err) => {
        console.error('❌ Error:', err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
}
