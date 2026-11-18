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

function construirResumen(reservas) {
    const activas = reservas.filter((r) => !esCancelada(r.status));
    const ingresos = activas.reduce((a, r) => a + montoMxn(r, 'total_price_with_discount'), 0);
    const fechas = reservas.map((r) => r.start_date).filter(Boolean).sort();

    return {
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
        por_mes: agrupar(reservas, (r) => r.start_date?.slice(0, 7)).sort((a, b) => a.nombre.localeCompare(b.nombre)),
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
    },
    required: ['resumen', 'hallazgos', 'recomendaciones'],
};

async function generarRecomendaciones(reservas, { pregunta } = {}) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
        const err = new Error('Falta GEMINI_API_KEY en backend/.env');
        err.status = 503;
        throw err;
    }
    const modelo = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const resumen = construirResumen(reservas);

    const prompt = `Eres analista de negocio de "Mismaloya Xtreme", empresa de tours en bote en Puerto Vallarta / Bahía de Banderas, México (snorkel en Los Arcos, bioluminiscencia, pesca privada, renta de panga, Yelapa, Quimixto, avistamiento de ballenas).

Con base ÚNICAMENTE en el siguiente resumen de ventas exportado de Bókun (las reservas canceladas no cuentan en ingresos), genera:
- "resumen": 2-3 oraciones sobre el desempeño del periodo.
- "hallazgos": 3 a 5 observaciones concretas citando cifras del resumen.
- "recomendaciones": 4 a 6 acciones concretas y accionables (precios, promoción, canales, horarios/días, paquetes, temporada), indicando el tour al que aplican y prioridad alta/media/baja.

No inventes datos que no estén en el resumen. Escribe en español de México, tono profesional y directo.
${pregunta ? `\nPregunta específica del gerente: ${String(pregunta).slice(0, 500)}\n` : ''}
RESUMEN (JSON):
${JSON.stringify(resumen)}`;

    const resp = await fetch(`${API_URL}/${encodeURIComponent(modelo)}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
                temperature: 0.4,
                responseMimeType: 'application/json',
                responseSchema: esquemaRespuesta,
            },
        }),
        signal: AbortSignal.timeout(60000),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
        const err = new Error(data?.error?.message || `Gemini respondió ${resp.status}`);
        err.status = resp.status === 429 ? 429 : 502;
        throw err;
    }

    const textoRespuesta = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    let resultado;
    try {
        resultado = JSON.parse(textoRespuesta);
    } catch {
        resultado = { resumen: textoRespuesta, hallazgos: [], recomendaciones: [] };
    }
    return { ...resultado, modelo, generado: new Date().toISOString() };
}

module.exports = { generarRecomendaciones, construirResumen };
