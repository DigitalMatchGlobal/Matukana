// Límite de intentos por IP, sin dependencias. Ventana fija: "N pedidos cada X segundos".
//
// Dos almacenes:
//  - memoria: sirve en desarrollo y como red de seguridad. En Vercel cada instancia tiene la suya, así que
//    NO alcanza como defensa real.
//  - Upstash (REST, con fetch): contador compartido entre instancias. Se activa con UPSTASH_REDIS_REST_URL y
//    UPSTASH_REDIS_REST_TOKEN. ⚠ El token tiene que ser el de LECTURA Y ESCRITURA (no el read-only).
//
// Si el almacén falla, se DEJA PASAR (fail-open): un problema del limitador nunca tiene que impedir una compra.

export const REGLAS = {
  'create-order': { max: 20, ventanaSeg: 600 },
  'mp-preference': { max: 30, ventanaSeg: 600 },
  // Cada intento es un cobro contra una tarjeta: tope bajo para que no sirva de probador de tarjetas.
  'mp-process-payment': { max: 10, ventanaSeg: 600 },
  arrepentimiento: { max: 5, ventanaSeg: 600 },
  'order-details': { max: 120, ventanaSeg: 600 },
};

export function crearAlmacenMemoria(ahora = () => Date.now()) {
  const mapa = new Map();
  return {
    async incrementar(clave, ventanaSeg) {
      const t = ahora();
      if (mapa.size > 5000) for (const [k, v] of mapa) if (v.vence <= t) mapa.delete(k);
      const e = mapa.get(clave);
      if (!e || e.vence <= t) { mapa.set(clave, { n: 1, vence: t + ventanaSeg * 1000 }); return { n: 1, restanteSeg: ventanaSeg }; }
      e.n += 1;
      return { n: e.n, restanteSeg: Math.max(1, Math.ceil((e.vence - t) / 1000)) };
    },
  };
}

export function crearAlmacenUpstash({ url, token, fetchFn = fetch, timeoutMs = 1500 }) {
  const base = url.replace(/\/$/, '');
  return {
    async incrementar(clave, ventanaSeg) {
      // INCR y, sólo si es el primero de la ventana, EXPIRE. TTL para saber cuánto falta.
      const r = await fetchFn(base + '/pipeline', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify([['INCR', clave], ['EXPIRE', clave, String(ventanaSeg), 'NX'], ['TTL', clave]]),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!r.ok) throw new Error('upstash ' + r.status);
      const res = await r.json();
      const n = Number(res?.[0]?.result);
      const ttl = Number(res?.[2]?.result);
      if (!Number.isFinite(n)) throw new Error('upstash respuesta inválida');
      return { n, restanteSeg: ttl > 0 ? ttl : ventanaSeg };
    },
  };
}

let almacenPorDefecto;
function almacen() {
  if (!almacenPorDefecto) {
    const url = process.env.UPSTASH_REDIS_REST_URL, token = process.env.UPSTASH_REDIS_REST_TOKEN;
    almacenPorDefecto = url && token ? crearAlmacenUpstash({ url, token }) : crearAlmacenMemoria();
  }
  return almacenPorDefecto;
}

// En Vercel, x-forwarded-for lo pone la plataforma (el primer valor es el cliente real).
export function ipDelRequest(request) {
  const xff = request.headers.get('x-forwarded-for');
  const ip = (xff ? xff.split(',')[0] : request.headers.get('x-real-ip') || '').trim();
  return ip || 'desconocida';
}

// Devuelve { permitido, restanteSeg }. Nunca lanza.
export async function limitar(nombre, request, { almacenar = almacen(), reglas = REGLAS } = {}) {
  const regla = reglas[nombre];
  if (!regla || process.env.RATE_LIMIT_OFF === '1') return { permitido: true, restanteSeg: 0 };
  try {
    const clave = `rl:${nombre}:${ipDelRequest(request)}`;
    const { n, restanteSeg } = await almacenar.incrementar(clave, regla.ventanaSeg);
    return { permitido: n <= regla.max, restanteSeg };
  } catch (e) {
    console.error('[rateLimit] falló el almacén, se deja pasar:', e.message);
    return { permitido: true, restanteSeg: 0 };
  }
}
