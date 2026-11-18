// Recomendaciones con Gemini. Se llama a la API REST directamente (sin SDK extra).
// A Gemini solo se le envían DATOS AGREGADOS (totales por tour, canal, mes...), nunca datos de clientes.

const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const esCancelada = (s) => /CANCEL/.test(String(s || '').toUpperCase());
// Solo se suman montos en MXN (las reservas en otra moneda sin tipo de cambio se excluyen de ingresos)
const montoMxn = (r, campo) => (!r.currency || r.currency === 'MXN' ? Number(r[campo] || 0) : 0);
const redondear = (n) => Math.round(n * 100) / 100;

function agrupar(reservas, clave) {
    const mapa = new Map();
    for (const r of reservas) {
        const k = clave(r) ?? 'Sin dato';
        const g = mapa.get(k) || { nombre: k, reservas: 0, canceladas: 0, participantes: 0, ingresos: 0 };
        if (esCancelada(r.status)) {
            g.canceladas++;
        } else {
            g.reservas++;
            g.participantes += Number(r.total_participants || 0);
            g.ingresos += montoMxn(r, 'total_price_with_discount');
        }
        mapa.set(k, g);
    }
    return [...mapa.values()]
        .map((g) => ({
            ...g,
            ingresos: redondear(g.ingresos),
            ticket_promedio: g.reservas ? redondear(g.ingresos / g.reservas) : 0,
            tasa_cancelacion_pct: g.reservas + g.canceladas ? redondear((g.canceladas / (g.reservas + g.canceladas)) * 100) : 0,
        }))
        .sort((a, b) => b.ingresos - a.ingresos);
}

const diasEntre = (a, b) => {
    if (!a || !b) return null;
    const fa = Date.UTC(...a.slice(0, 10).split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
    const fb = Date.UTC(...b.slice(0, 10).split('-').map((n, i) => (i === 1 ? n - 1 : +n)));
    return Math.round((fb - fa) / 86400000);
};

function distribucionAnticipacion(lista) {
    const rangos = [['mismo dia', 0], ['1-2 dias', 2], ['3-7 dias', 7], ['8-30 dias', 30], ['31-90 dias', 90], ['mas de 90 dias', Infinity]];
    const dias = lista.filter((d) => d !== null && d >= 0);
    const conteo = Object.fromEntries(rangos.map(([n]) => [n, 0]));
    dias.forEach((d) => conteo[rangos.find(([, max]) => d <= max)[0]]++);
    return {
        promedio_dias: dias.length ? Math.round(dias.reduce((a, n) => a + n, 0) / dias.length) : null,
        mediana_dias: dias.length ? [...dias].sort((a, b) => a - b)[Math.floor(dias.length / 2)] : null,
        reservas_por_rango: conteo,
    };
}

function construirResumen(reservas, base = 'tour') {
    const activas = reservas.filter((r) => !esCancelada(r.status));
    const ingresos = activas.reduce((a, r) => a + montoMxn(r, 'total_price_with_discount'), 0);
    const fechas = reservas.map((r) => r.start_date).filter(Boolean).sort();

    return {
        base_de_fechas: { tour: 'fecha de salida del tour', compra: 'fecha de compra', cancelacion: 'fecha de cancelacion (solo canceladas)' }[base],
        periodo: { desde: fechas[0]?.slice(0, 10) || null, hasta: fechas.at(-1)?.slice(0, 10) || null },
        moneda: 'MXN',
        reservas_en_otra_moneda_no_sumadas: reservas.filter((r) => r.currency && r.currency !== 'MXN').length,
        totales: {
            reservas_activas: activas.length,
            canceladas: reservas.length - activas.length,
            participantes: activas.reduce((a, r) => a + Number(r.total_participants || 0), 0),
            ingresos: redondear(ingresos),
            ticket_promedio: activas.length ? redondear(ingresos / activas.length) : 0,
            comisiones_afiliados: redondear(activas.reduce((a, r) => a + montoMxn(r, 'affiliate_commission'), 0)),
        },
        por_tour: agrupar(reservas, (r) => r.tour_normalizado),
        por_modalidad: agrupar(reservas, (r) => r.modalidad),
        por_canal: agrupar(reservas, (r) => r.channel_title),
        por_mes_del_tour: agrupar(reservas, (r) => r.start_date?.slice(0, 7)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
        por_mes_de_compra: agrupar(reservas, (r) => r.creation_date?.slice(0, 7)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
        anticipacion_de_compra: distribucionAnticipacion(activas.map((r) => diasEntre(r.creation_date, r.start_date))),
        aviso_de_cancelacion: distribucionAnticipacion(
            reservas.filter((r) => esCancelada(r.status)).map((r) => diasEntre(r.cancellation_date, r.start_date))
        ),
        por_horario_salida: agrupar(reservas.filter((r) => r.start_date && r.start_date.slice(11, 16) !== '00:00'), (r) => r.start_date.slice(11, 16)),
        por_dia_semana: agrupar(reservas, (r) => {
            if (!r.start_date) return null;
            const [y, m, d] = r.start_date.slice(0, 10).split('-').map(Number);
            return DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
        }),
    };
}

const esquemaRespuesta = {
    type: 'OBJECT',
    properties: {
        resumen: { type: 'STRING' },
        hallazgos: { type: 'ARRAY', items: { type: 'STRING' } },
        recomendaciones: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: {
                    titulo: { type: 'STRING' },
                    detalle: { type: 'STRING' },
                    tour: { type: 'STRING' },
                    prioridad: { type: 'STRING', enum: ['alta', 'media', 'baja'] },
                },
                required: ['titulo', 'detalle', 'prioridad'],
            },
        },
        // Una lectura corta por cada gráfica / tabla del dashboard (mismas claves que usa el frontend)
        lecturas: {
            type: 'OBJECT',
            properties: Object.fromEntries(
                ['tiempo', 'semana', 'tours', 'canales', 'anticipacion', 'horarios', 'tabla'].map((k) => [k, { type: 'STRING' }])
            ),
            required: ['tiempo', 'semana', 'tours', 'canales', 'anticipacion', 'horarios', 'tabla'],
        },
    },
    required: ['resumen', 'hallazgos', 'recomendaciones', 'lecturas'],
};

async function generarRecomendaciones(reservas, { pregunta, base = 'tour' } = {}) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        const err = new Error('Falta GEMINI_API_KEY en backend/.env');
        err.status = 503;
        throw err;
    }
    const modelo = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const resumen = construirResumen(reservas, base);

    const prompt = `Eres analista de negocio de "Mismaloya Xtreme", empresa de tours en bote en Puerto Vallarta / Bahía de Banderas, México (snorkel en Los Arcos, bioluminiscencia, pesca privada, renta de panga, Yelapa, Quimixto, avistamiento de ballenas).

Con base ÚNICAMENTE en el siguiente resumen de ventas exportado de Bókun (las reservas canceladas no cuentan en ingresos; "Venta directa (manual)" son reservas capturadas por el equipo, p. ej. por WhatsApp o teléfono), genera:
- "resumen": 2-3 oraciones sobre el desempeño del periodo.
- "hallazgos": 3 a 5 observaciones concretas citando cifras del resumen.
- "recomendaciones": 4 a 6 acciones concretas y accionables (precios, promoción, canales, horarios/días, anticipación de compra, política de cancelación, paquetes, temporada), indicando el tour al que aplican y prioridad alta/media/baja.
- "lecturas": para cada gráfica del dashboard, 1 o 2 oraciones (máx. 45 palabras) que le expliquen a alguien sin experiencia en datos qué está viendo y qué significa para el negocio, con la cifra clave. Claves:
  - "tiempo": ${base === 'cancelacion' ? 'cancelaciones' : 'ingresos'} por mes (usa por_mes_del_tour o por_mes_de_compra según la base de fechas).
  - "semana": reservaciones por día de la semana (por_dia_semana).
  - "tours": ${base === 'cancelacion' ? 'cancelaciones' : 'ingresos'} por tour (por_tour).
  - "canales": reservaciones por canal de venta (por_canal).
  - "anticipacion": ${base === 'cancelacion' ? 'con cuántos días de aviso cancelan (aviso_de_cancelacion)' : 'con cuántos días de anticipación compran (anticipacion_de_compra)'}.
  - "horarios": reservaciones por hora de salida (por_horario_salida).
  - "tabla": cómo usar la tabla de detalle de reservaciones (buscar, ordenar por columna) y qué conviene revisar en ella según estos datos.

No inventes datos que no estén en el resumen. Escribe en español de México, tono profesional y directo.
${pregunta ? `\nPregunta específica del gerente: ${String(pregunta).slice(0, 500)}\n` : ''}
RESUMEN (JSON):
${JSON.stringify(resumen)}`;

    const cuerpo = JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
            responseSchema: esquemaRespuesta,
        },
    });

    // Si Google está saturado (503/500/429) o tarda demasiado, se reintenta y luego se usa un modelo de respaldo
    // GEMINI_MODEL_RESPALDO admite varios modelos separados por coma, en orden de preferencia
    const respaldos = (process.env.GEMINI_MODEL_RESPALDO || 'gemini-3.5-flash,gemini-flash-lite-latest')
        .split(',').map((m) => m.trim()).filter((m) => m && m !== modelo);
    // Cada modelo tiene su propia cuota en Google:
    //  - 429 (cuota agotada) o tiempo agotado -> pasar al siguiente modelo SIN reintentar (reintentar gasta más cuota)
    //  - 500/503 (saturado) -> un reintento corto del mismo modelo y luego el siguiente
    const modelos = [modelo, ...respaldos];
    const fallas = []; // 'cuota' | 'saturado' | 'tiempo'
    let data = null;
    let usado;
    buscar: for (const m of modelos) {
        for (let intento = 1; intento <= 2; intento++) {
            usado = m;
            let resp;
            try {
                resp = await fetch(`${API_URL}/${encodeURIComponent(m)}:generateContent`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
                    body: cuerpo,
                    signal: AbortSignal.timeout(120000),
                });
            } catch (e) {
                console.warn(`Gemini ${m}: ${e.name === 'TimeoutError' ? 'tiempo agotado' : e.message}`);
                fallas.push('tiempo');
                continue buscar;
            }
            const json = await resp.json().catch(() => ({}));
            if (resp.ok) {
                data = json;
                break buscar;
            }
            console.warn(`Gemini ${m}: ${resp.status} ${json?.error?.message || ''}`.slice(0, 200));
            if (resp.status === 429) {
                fallas.push('cuota');
                continue buscar;
            }
            if (resp.status === 500 || resp.status === 503) {
                fallas.push('saturado');
                if (intento === 1) await new Promise((ok) => setTimeout(ok, 2000));
                continue;
            }
            // Cualquier otro error (llave inválida, modelo inexistente...) no se arregla reintentando
            const err = new Error(json?.error?.message || `Gemini respondió ${resp.status}`);
            err.status = 502;
            throw err;
        }
    }

    if (!data) {
        const sinCuota = fallas.includes('cuota');
        const err = new Error(
            sinCuota
                ? 'Se agotó la cuota gratuita de la API de Gemini (límite por minuto o por día) y los modelos de respaldo están saturados. ' +
                  'Espera unos minutos, o activa la facturación de tu llave en Google AI Studio para tener límites más altos. ' +
                  'Nota: la suscripción Gemini Pro de la app no aplica a la API.'
                : fallas.every((f) => f === 'tiempo')
                  ? 'Gemini tardó demasiado en responder. Intenta de nuevo.'
                  : 'Gemini está saturado en este momento. Intenta de nuevo en unos minutos.'
        );
        err.status = sinCuota ? 429 : 503;
        throw err;
    }

    const textoRespuesta = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    let resultado;
    try {
        resultado = JSON.parse(textoRespuesta);
    } catch {
        resultado = { resumen: textoRespuesta, hallazgos: [], recomendaciones: [] };
    }
    return { ...resultado, modelo: usado, generado: new Date().toISOString() };
}

module.exports = { generarRecomendaciones, construirResumen };
