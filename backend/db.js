const mysql = require('mysql2');
require('dotenv').config();

// Creamos la configuración de la conexión leyendo el archivo secreto
const connection = mysql.createConnection({
    host: process.env.DB_HOST,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME
});

// Intentamos conectarnos
connection.connect((err) => {
    if (err) {
        console.error('❌ Error conectando a Hostinger:', err.message);
        return;
    }
    console.log('✅ ¡Conexión exitosa a la base de datos MySQL en Hostinger!');
});

module.exports = connection;