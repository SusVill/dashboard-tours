# Mismaloya Xtreme · Dashboard Analítico

Dashboard de análisis de ventas para Mismaloya Xtreme. Lee el reporte de reservaciones exportado de **Bókun** (CSV o Excel), lo guarda en MySQL (Hostinger), lo muestra en gráficas y genera recomendaciones con **Gemini**.

```
frontend/   React + Vite + Tailwind + Recharts
backend/    Node + Express + MySQL (mysql2)
```

## Puesta en marcha (desarrollo)

### 1. Backend

```bash
cd backend
npm install
cp .env.example .env      # y llena tus valores (BD, JWT_SECRET, GEMINI_API_KEY)
npm run setup-db          # crea/ajusta las tablas
npm run crear-usuario     # crea el usuario con el que vas a entrar
npm run dev               # http://localhost:3001
```

> Hostinger: en **Bases de datos → MySQL remoto** agrega tu IP (o `%`) para poder conectarte desde tu computadora.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173
```

Vite redirige `/api` al backend automáticamente (`vite.config.js`).

## Cómo funciona la carga del CSV

- Cada archivo que subes se guarda como una **carga nueva del historial** (dentro de una transacción: si algo falla, no se pierde nada). Las cargas anteriores no se borran.
- El dashboard muestra una carga a la vez: al subir un archivo se ve solo ese. Con el botón **Historial** se elige otra carga o se elimina una que ya no sirva.
- **Comparar con** (barra de filtros) calcula los indicadores de otra carga con los mismos filtros y muestra la variación en cada tarjeta.
- Si el archivo trae el mismo `ID` repetido, se guarda solo una vez. La llave de `reservaciones` es `(carga_id, id)`.
- Cada carga queda registrada en la tabla `cargas` (archivo, usuario, filas, duplicadas, periodo).
- `npm run setup-db -- --limpiar` vacía `reservaciones` (todo el historial) para empezar de cero.

## Conexión directa con Bókun (opcional)

Además de subir el CSV, el dashboard puede traer las reservaciones directo de la API de Bókun.
Cada consulta se guarda como una carga nueva del historial, igual que un archivo.

- **Modo demo** (`BOKUN_MODO=demo`): genera reservas simuladas con la forma de la API. Sirve para enseñar la función sin llaves.
- **Modo real** (`BOKUN_MODO=api`): necesita `BOKUN_ACCESS_KEY` y `BOKUN_SECRET_KEY`, que crea la empresa en
  Bókun → Settings → Connections → API keys. Las llaves van solo en las variables de entorno, nunca en el código.

Con la conexión activada aparece la pestaña **Desde Bókun** en la ventana de carga. También se puede correr desde la terminal:

```bash
cd backend
npm run bokun                                   # tours del último año y próximos 6 meses
npm run bokun -- --desde 2026-01-01 --hasta 2026-12-31 --base compra
npm run bokun -- --muestra                      # imprime la primera reserva tal como llega (para revisar campos)
```

Para que se actualice sola cada noche, programa `npm run bokun` en hPanel → Avanzado → Cron Jobs.

> **Pendiente antes de producción:** la firma de las peticiones está verificada con el ejemplo oficial de bokun.dev,
> pero la ruta de búsqueda (`/booking.json/booking-search`) y los nombres de los campos de la respuesta no se han probado
> con una cuenta real. Con las llaves de la empresa, corre `npm run bokun -- --muestra` y ajusta `aFilas()` en
> `backend/bokun-api.js` si algún campo se llama distinto.

## Login

- Usuarios en la tabla `usuarios` con contraseña cifrada (scrypt). Se crean con `npm run crear-usuario` (si el usuario ya existe, le cambia la contraseña).
- La sesión es un token firmado con `JWT_SECRET` que dura `SESSION_HOURS` horas y se guarda solo en la pestaña (`sessionStorage`).
- Tras 5 intentos fallidos desde la misma IP se bloquea el login 15 minutos.

## Gemini

- La llave (`GEMINI_API_KEY`) vive solo en `backend/.env`; el navegador nunca la ve.
- A Gemini se le envían únicamente **totales agregados** (por tour, canal, mes, día de la semana), nunca nombres ni correos de clientes.
- El modelo se cambia con `GEMINI_MODEL` (por defecto `gemini-2.5-flash`).

## Variables de entorno (`backend/.env`)

| Variable | Para qué |
|---|---|
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` | Conexión a MySQL en Hostinger |
| `PORT` | Puerto del backend (3001) |
| `FRONTEND_URL` | Origen permitido por CORS |
| `JWT_SECRET` | Firma de las sesiones (mín. 32 caracteres aleatorios) |
| `SESSION_HOURS` | Duración de la sesión |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | Recomendaciones con IA |

**Nunca subas `backend/.env` a GitHub.**

## Publicar en Hostinger (App web de Node.js)

Una sola app sirve la API y el dashboard compilado, en un subdominio (por ejemplo `dashboard.mismaloyaxtreme.com`).

- Comando de compilación: `npm run build` (en la raíz del repositorio)
- Comando de inicio: `npm start` (equivale a `node backend/server.js`)
- Variables de entorno: las mismas de `backend/.env.example`, capturadas en el panel de la app. `FRONTEND_URL` debe ser la dirección del subdominio con `https://`.
- Las tablas se crean o ajustan solas al arrancar. Los usuarios se crean con `npm run crear-usuario` desde un equipo con acceso a la base de datos.
