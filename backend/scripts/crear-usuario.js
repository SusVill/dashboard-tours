// Crea o actualiza un usuario del dashboard.
// Uso interactivo:  npm run crear-usuario
// (pregunta usuario, nombre y contraseña; si el usuario existe, le cambia la contraseña)
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const readline = require('readline');
const { pool } = require('../db');
const { hashPassword } = require('../auth');

function preguntar(texto, oculto = false) {
    return new Promise((resolve) => {
        const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
        if (oculto) {
            // No mostrar la contraseña mientras se escribe
            rl._writeToOutput = (s) => rl.output.write(s.includes(texto) ? s : '');
        }
        rl.question(texto, (r) => {
            rl.close();
            if (oculto) process.stdout.write('\n');
            resolve(r.trim());
        });
    });
}

async function main() {
    const usuario = (await preguntar('Usuario (ej. gerencia): ')).toLowerCase();
    if (!/^[a-z0-9._-]{3,60}$/.test(usuario)) throw new Error('Usuario inválido (3-60 caracteres: letras, números, . _ -)');

    const nombre = (await preguntar('Nombre para mostrar: ')) || usuario;
    const pass = await preguntar('Contraseña (mín. 8 caracteres): ', true);
    if (pass.length < 8) throw new Error('La contraseña debe tener al menos 8 caracteres');
    const pass2 = await preguntar('Repite la contraseña: ', true);
    if (pass !== pass2) throw new Error('Las contraseñas no coinciden');

    await pool.query(
        `INSERT INTO usuarios (usuario, nombre, password_hash) VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE nombre = VALUES(nombre), password_hash = VALUES(password_hash), activo = 1`,
        [usuario, nombre, hashPassword(pass)]
    );
    console.log(`✔ Usuario "${usuario}" listo. Ya puedes iniciar sesión en el dashboard.`);
}

main()
    .catch((err) => {
        console.error('❌', err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
