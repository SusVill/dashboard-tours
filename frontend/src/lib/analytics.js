// Cálculos del dashboard (todo en el navegador, a partir de las reservas filtradas)

export const MESES = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const esCancelada = (r) => /CANCEL/.test(String(r.status || '').toUpperCase());
// Solo se suman montos en MXN. Las reservas en otra moneda sin tipo de cambio (ver backend/.env) no se mezclan.
export const enMxn = (r) => !r.currency || r.currency === 'MXN';
export const montoMxn = (r) => (enMxn(r) ? Number(r.total_price_with_discount || 0) : 0);
export const comisionMxn = (r) => (enMxn(r) ? Number(r.affiliate_commission || 0) : 0);

// '2025-03' -> 'marzo 2025'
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

export function calcularKpis(reservas) {
  const activas = reservas.filter((r) => !esCancelada(r));
  const ingresos = activas.reduce((a, r) => a + montoMxn(r), 0);
  const participantes = activas.reduce((a, r) => a + Number(r.total_participants || 0), 0);
  const comisiones = activas.reduce((a, r) => a + comisionMxn(r), 0);
  const canceladas = reservas.length - activas.length;
  return {
    ingresos,
    reservas: activas.length,
    participantes,
    ticket: activas.length ? ingresos / activas.length : 0,
    porPersona: participantes ? ingresos / participantes : 0,
    canceladas,
    tasaCancelacion: reservas.length ? (canceladas / reservas.length) * 100 : 0,
    comisiones,
    sinConvertir: reservas.filter((r) => !enMxn(r)).length,
  };
}

// Agrupa y suma por una clave. Devuelve [{ nombre, ingresos, reservas, participantes }] ordenado por ingresos.
export function agruparPor(reservas, clave, { limite } = {}) {
  const mapa = new Map();
  for (const r of reservas) {
    const k = clave(r) || 'Sin dato';
    const g = mapa.get(k) || { nombre: k, ingresos: 0, reservas: 0, participantes: 0 };
    if (!esCancelada(r)) {
      g.ingresos += montoMxn(r);
      g.reservas += 1;
      g.participantes += Number(r.total_participants || 0);
    }
    mapa.set(k, g);
  }
  let lista = [...mapa.values()].sort((a, b) => b.ingresos - a.ingresos || b.reservas - a.reservas);
  if (limite && lista.length > limite) {
    const resto = lista.slice(limite - 1).reduce(
      (a, g) => ({ nombre: 'Otros', ingresos: a.ingresos + g.ingresos, reservas: a.reservas + g.reservas, participantes: a.participantes + g.participantes }),
      { nombre: 'Otros', ingresos: 0, reservas: 0, participantes: 0 }
    );
    lista = [...lista.slice(0, limite - 1), resto];
  }
  return lista;
}

// Serie de tiempo: por día si hay un solo mes, por mes si hay varios
export function serieTiempo(reservas, porDia) {
  const mapa = new Map();
  for (const r of reservas) {
    if (!r.start_date) continue;
    const k = porDia ? r.start_date.slice(0, 10) : r.start_date.slice(0, 7);
    const g = mapa.get(k) || { clave: k, ingresos: 0, reservas: 0 };
    if (!esCancelada(r)) {
      g.ingresos += montoMxn(r);
      g.reservas += 1;
    }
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

export function porDiaSemana(reservas) {
  const base = DIAS.map((nombre) => ({ nombre, ingresos: 0, reservas: 0 }));
  for (const r of reservas) {
    const f = aFecha(r.start_date);
    if (!f || esCancelada(r)) continue;
    const i = (f.getDay() + 6) % 7; // lunes = 0
    base[i].ingresos += montoMxn(r);
    base[i].reservas += 1;
  }
  return base;
}
