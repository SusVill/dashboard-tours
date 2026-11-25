// Cálculos del dashboard (todo en el navegador, a partir de las reservas filtradas)

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const esCancelada = (r) => /CANCEL/.test(String(r.status || '').toUpperCase());
// Solo se suman montos en MXN. Las reservas en otra moneda sin tipo de cambio (ver backend/.env) no se mezclan.
export const enMxn = (r) => !r.currency || r.currency === 'MXN';
export const montoMxn = (r) => (enMxn(r) ? Number(r.total_price_with_discount || 0) : 0);
export const comisionMxn = (r) => (enMxn(r) ? Number(r.affiliate_commission || 0) : 0);

// ---------- Base de fechas del análisis ----------
// tour: cuándo sale el tour · compra: cuándo se vendió · cancelacion: cuándo se canceló
export const BASES = {
  tour: { campo: 'start_date', nombre: 'Fecha del tour', corto: 'salida del tour' },
  compra: { campo: 'creation_date', nombre: 'Fecha de compra', corto: 'compra' },
  cancelacion: { campo: 'cancellation_date', nombre: 'Fecha de cancelación', corto: 'cancelación' },
};
export const campoFecha = (base) => (BASES[base] || BASES.tour).campo;

// En modo cancelación se miden las canceladas (monto perdido); en los demás, las reservas activas
const cuenta = (r, base) => (base === 'cancelacion' ? esCancelada(r) : !esCancelada(r));

const DIA_MS = 86400000;
// Días entre dos fechas 'YYYY-MM-DD ...' (b - a), sin importar la hora
export function diasEntre(a, b) {
  const fa = aFecha(a?.slice(0, 10));
  const fb = aFecha(b?.slice(0, 10));
  return fa && fb ? Math.round((fb - fa) / DIA_MS) : null;
}

// '2025-03' -> 'Marzo 2025'
export function nombreMes(ym) {
  if (!ym) return '';
  const [y, m] = ym.split('-').map(Number);
  const mes = MESES_LARGOS[m - 1] || '';
  return `${mes.charAt(0).toUpperCase()}${mes.slice(1)} ${y}`;
}

// 'YYYY-MM-DD HH:mm:ss' -> Date local (sin corrimiento de zona horaria)
export function aFecha(s) {
  if (!s) return null;
  const [d, t = '00:00:00'] = String(s).split(/[ T]/);
  const [y, m, day] = d.split('-').map(Number);
  const [hh, mm] = t.split(':').map(Number);
  const f = new Date(y, m - 1, day, hh || 0, mm || 0);
  return isNaN(f) ? null : f;
}

export function formatoFecha(s) {
  const f = aFecha(s);
  return f ? f.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
}

// Los totales siempre son en MXN; `sinConvertir` cuenta reservas en otra moneda que no se sumaron
export function monedaPrincipal(reservas) {
  const sinConvertir = reservas.filter((r) => !enMxn(r)).length;
  return { moneda: 'MXN', mixta: sinConvertir > 0, sinConvertir };
}

export function crearFormato(moneda = 'MXN') {
  const dinero = new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, maximumFractionDigits: 0 });
  const dineroExacto = new Intl.NumberFormat('es-MX', { style: 'currency', currency: moneda, minimumFractionDigits: 2 });
  const compacto = new Intl.NumberFormat('es-MX', { notation: 'compact', maximumFractionDigits: 1 });
  return {
    dinero: (n) => dinero.format(n || 0),
    dineroExacto: (n) => dineroExacto.format(n || 0),
    compacto: (n) => compacto.format(n || 0),
    numero: (n) => (n || 0).toLocaleString('es-MX'),
    pct: (n) => `${(n || 0).toLocaleString('es-MX', { maximumFractionDigits: 1 })}%`,
  };
}

// Aplica los filtros de la barra (base de fechas, mes, tour, canal y estado)
export function aplicarFiltros(reservas, filtros) {
  const campo = campoFecha(filtros.base);
  return reservas.filter((r) => {
    // En "fecha de cancelación" solo cuentan las canceladas
    if (filtros.base === 'cancelacion' && !esCancelada(r)) return false;
    if (filtros.mes !== 'todos' && !r[campo]?.startsWith(filtros.mes)) return false;
    if (filtros.tour !== 'todos' && r.tour_normalizado !== filtros.tour) return false;
    if (filtros.canal !== 'todos' && r.channel_title !== filtros.canal) return false;
    if (filtros.base !== 'cancelacion') {
      if (filtros.estado === 'activas' && esCancelada(r)) return false;
      if (filtros.estado === 'canceladas' && !esCancelada(r)) return false;
    }
    return true;
  });
}

// Variación de un indicador contra la carga de comparación.
// tipo 'pct' -> cambio relativo en %; 'puntos' -> diferencia en puntos porcentuales; 'dias' -> diferencia en días
export function variacion(actual, anterior, tipo = 'pct') {
  if (actual === null || actual === undefined || anterior === null || anterior === undefined) return null;
  if (tipo === 'pct') {
    if (!anterior) return actual ? { valor: null, texto: 'nuevo' } : { valor: 0, texto: '0 %' };
    const v = ((actual - anterior) / Math.abs(anterior)) * 100;
    return { valor: v, texto: `${v > 0 ? '+' : ''}${v.toLocaleString('es-MX', { maximumFractionDigits: 1 })} %` };
  }
  const v = actual - anterior;
  const n = tipo === 'dias' ? Math.round(v) : Math.round(v * 10) / 10;
  const unidad = tipo === 'dias' ? (Math.abs(n) === 1 ? ' día' : ' días') : ' pts';
  return { valor: n, texto: `${n > 0 ? '+' : ''}${n.toLocaleString('es-MX')}${unidad}` };
}

export function calcularKpis(reservas, base = 'tour') {
  const activas = reservas.filter((r) => !esCancelada(r));
  const canceladasLista = reservas.filter(esCancelada);
  const ingresos = activas.reduce((a, r) => a + montoMxn(r), 0);
  const participantes = activas.reduce((a, r) => a + Number(r.total_participants || 0), 0);
  const comisiones = activas.reduce((a, r) => a + comisionMxn(r), 0);

  // Anticipación: días entre la compra y el tour (activas) / entre la cancelación y el tour (canceladas)
  const promedio = (lista) => (lista.length ? lista.reduce((a, n) => a + n, 0) / lista.length : null);
  const anticipacion = promedio(activas.map((r) => diasEntre(r.creation_date, r.start_date)).filter((d) => d !== null && d >= 0));
  const avisoCancelacion = promedio(canceladasLista.map((r) => diasEntre(r.cancellation_date, r.start_date)).filter((d) => d !== null));

  const canalesCancel = agruparPor(canceladasLista, (r) => r.channel_title, { base: 'cancelacion' }).sort((a, b) => b.reservas - a.reservas);

  return {
    base,
    ingresos,
    reservas: activas.length,
    participantes,
    ticket: activas.length ? ingresos / activas.length : 0,
    porPersona: participantes ? ingresos / participantes : 0,
    canceladas: canceladasLista.length,
    // Bókun deja en $0 casi todas las canceladas; lo que queda es el cargo que se conservó
    montoCancelado: canceladasLista.reduce((a, r) => a + montoMxn(r), 0),
    conCargo: canceladasLista.filter((r) => montoMxn(r) > 0).length,
    paxCancelados: canceladasLista.reduce((a, r) => a + Number(r.total_participants || 0), 0),
    tasaCancelacion: reservas.length ? (canceladasLista.length / reservas.length) * 100 : 0,
    comisiones,
    anticipacion,
    avisoCancelacion,
    canalMasCancela: canalesCancel[0] || null,
    sinConvertir: reservas.filter((r) => !enMxn(r)).length,
  };
}

// Agrupa y suma por una clave. Devuelve [{ nombre, ingresos, reservas, participantes }] ordenado por ingresos.
// En base "cancelacion" suma las canceladas (ingresos = monto cancelado).
export function agruparPor(reservas, clave, { limite, base = 'tour' } = {}) {
  const mapa = new Map();
  for (const r of reservas) {
    if (!cuenta(r, base)) continue;
    const k = clave(r) || 'Sin dato';
    const g = mapa.get(k) || { nombre: k, ingresos: 0, reservas: 0, participantes: 0 };
    g.ingresos += montoMxn(r);
    g.reservas += 1;
    g.participantes += Number(r.total_participants || 0);
    mapa.set(k, g);
  }
  let lista = [...mapa.values()].sort((a, b) =>
    base === 'cancelacion' ? b.reservas - a.reservas : b.ingresos - a.ingresos || b.reservas - a.reservas
  );
  if (limite && lista.length > limite) {
    const resto = lista.slice(limite - 1).reduce(
      (a, g) => ({ nombre: 'Otros', ingresos: a.ingresos + g.ingresos, reservas: a.reservas + g.reservas, participantes: a.participantes + g.participantes }),
      { nombre: 'Otros', ingresos: 0, reservas: 0, participantes: 0 }
    );
    lista = [...lista.slice(0, limite - 1), resto];
  }
  return lista;
}

// Serie de tiempo según la base de fechas: por día si hay un solo mes, por mes si hay varios
export function serieTiempo(reservas, porDia, base = 'tour') {
  const campo = campoFecha(base);
  const mapa = new Map();
  for (const r of reservas) {
    const fecha = r[campo];
    if (!fecha || !cuenta(r, base)) continue;
    const k = porDia ? fecha.slice(0, 10) : fecha.slice(0, 7);
    const g = mapa.get(k) || { clave: k, ingresos: 0, reservas: 0 };
    g.ingresos += montoMxn(r);
    g.reservas += 1;
    mapa.set(k, g);
  }
  // Rellenar huecos para que la línea no "salte" días/meses vacíos
  const claves = [...mapa.keys()].sort();
  if (!claves.length) return [];
  const salida = [];
  if (porDia) {
    const ini = aFecha(claves[0]);
    const fin = aFecha(claves.at(-1));
    for (let d = new Date(ini); d <= fin; d.setDate(d.getDate() + 1)) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      salida.push({ ...(mapa.get(k) || { clave: k, ingresos: 0, reservas: 0 }), etiqueta: `${d.getDate()} ${MESES[d.getMonth()]}` });
    }
  } else {
    let [y, m] = claves[0].split('-').map(Number);
    const [yf, mf] = claves.at(-1).split('-').map(Number);
    while (y < yf || (y === yf && m <= mf)) {
      const k = `${y}-${String(m).padStart(2, '0')}`;
      salida.push({ ...(mapa.get(k) || { clave: k, ingresos: 0, reservas: 0 }), etiqueta: `${MESES[m - 1]} ${String(y).slice(2)}` });
      m++;
      if (m > 12) { m = 1; y++; }
    }
  }
  return salida;
}

export function porDiaSemana(reservas, base = 'tour') {
  const campo = campoFecha(base);
  const salida = DIAS.map((nombre) => ({ nombre, ingresos: 0, reservas: 0 }));
  for (const r of reservas) {
    const f = aFecha(r[campo]);
    if (!f || !cuenta(r, base)) continue;
    const i = (f.getDay() + 6) % 7; // lunes = 0
    salida[i].ingresos += montoMxn(r);
    salida[i].reservas += 1;
  }
  return salida;
}

// Rangos de anticipación (días antes del tour en que se compró / se canceló)
const RANGOS = [
  { nombre: 'Mismo día', max: 0 },
  { nombre: '1–2 días', max: 2 },
  { nombre: '3–7 días', max: 7 },
  { nombre: '8–30 días', max: 30 },
  { nombre: '31–90 días', max: 90 },
  { nombre: '+90 días', max: Infinity },
];

export function anticipacion(reservas, base = 'tour') {
  const desde = base === 'cancelacion' ? 'cancellation_date' : 'creation_date';
  const salida = RANGOS.map(({ nombre }) => ({ nombre, ingresos: 0, reservas: 0 }));
  for (const r of reservas) {
    if (!cuenta(r, base)) continue;
    const d = diasEntre(r[desde], r.start_date);
    if (d === null || d < 0) continue;
    const i = RANGOS.findIndex((x) => d <= x.max);
    salida[i].ingresos += montoMxn(r);
    salida[i].reservas += 1;
  }
  return salida;
}

// Horario de salida (HH:mm) más vendido
export function porHorario(reservas, base = 'tour') {
  const mapa = new Map();
  for (const r of reservas) {
    if (!cuenta(r, base) || !r.start_date) continue;
    const h = r.start_date.slice(11, 16);
    if (!h || h === '00:00') continue;
    const g = mapa.get(h) || { nombre: h, ingresos: 0, reservas: 0 };
    g.ingresos += montoMxn(r);
    g.reservas += 1;
    mapa.set(h, g);
  }
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre));
}
