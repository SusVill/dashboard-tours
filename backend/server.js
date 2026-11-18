const express = require('express');
const multer = require('multer');
const xlsx = require('xlsx');
const mysql = require('mysql2/promise');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// Configurar Multer para guardar el archivo temporalmente en memoria
const upload = multer({ storage: multer.memoryStorage() });

// Configuración de tu base de datos
const dbConfig = {
    host: 'mismaloyaxtreme.com', 
    user: 'u931481749_admin',      
    password: 'MisXtreme1',       
    database: 'u931481749_analitica'
};

// Nuestro catálogo de auditoría para limpiar los nombres de Bókun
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
    "Yelapa Adventure, Los Arcos, Snorkeling and Village Discovery!": { norm: "Yelapa Adventure", mod: "No grupal", est: "Activo/histórico" }
};

// Ruta para recibir el archivo Excel desde React y normalizarlo
app.post('/api/upload', upload.single('file'), async (req, res) => {
    if (!req.file) return res.status(400).send('No se subió ningún archivo.');

    try {
        const workbook = xlsx.read(req.file.buffer, { type: 'buffer' });
        const sheetName = workbook.SheetNames[0];
        const data = xlsx.utils.sheet_to_json(workbook.Sheets[sheetName]);

        const pool = await mysql.createPool(dbConfig);

        for (const row of data) {
            const productTitle = row['PRODUCT_TITLE'] || 'Desconocido';
            const mapping = catalogoTours[productTitle] || { norm: 'Otro', mod: 'Sin clasificar', est: 'Desconocido' };

            const query = `
                INSERT INTO reservaciones (
                    id, product_title, tour_normalizado, modalidad, estado_producto, 
                    start_date, status, total_participants, total_price_with_discount, 
                    currency, channel_title, affiliate_commission
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE 
                    status = VALUES(status), 
                    total_participants = VALUES(total_participants),
                    total_price_with_discount = VALUES(total_price_with_discount),
                    affiliate_commission = VALUES(affiliate_commission)
            `;

            const values = [
                row['ID'], productTitle, mapping.norm, mapping.mod, mapping.est,
                new Date(row['START_DATE']), row['STATUS'], row['TOTAL_PARTICIPANTS'] || 0,
                row['TOTAL_PRICE_WITH_DISCOUNT'] || 0, row['CURRENCY'], row['CHANNEL_TITLE'],
                row['AFFILIATE_COMMISSION'] || 0
            ];

            await pool.execute(query, values);
        }

        res.status(200).json({ message: 'Base de datos sincronizada con éxito', totalProcesados: data.length });

    } catch (error) {
        console.error("Error procesando archivo:", error);
        res.status(500).json({ error: 'Error al procesar el archivo Excel.' });
    }
});

// Ruta para que el frontend lea los datos ya normalizados y los pinte en el dashboard
app.get('/api/reservas', async (req, res) => {
    try {
        const pool = await mysql.createPool(dbConfig);
        const [rows] = await pool.execute('SELECT * FROM reservaciones');
        res.status(200).json(rows);
    } catch (error) {
        console.error("Error al obtener las reservaciones:", error);
        res.status(500).json({ error: 'Error al consultar los datos.' });
    }
});

const PORT = 3001;
app.listen(PORT, () => {
    console.log(`Servidor backend corriendo en http://localhost:${PORT}`);
});