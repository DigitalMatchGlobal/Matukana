// El límite de intentos, probado contra las rutas REALES (sin base ni MercadoPago: el límite se aplica antes).
import { describe, it, expect } from 'vitest';
import { POST as crearPedido } from './create-order/route';
import { POST as mpPref } from './mp-preference/route';
import { GET as detalle } from './order-details/route';

const post = (ip) => new Request('http://x/api', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: 'no es json' });
const get = (ip) => new Request('http://x/api/order-details?orderId=x&token=y', { headers: { 'x-forwarded-for': ip } });

async function hastaBloquear(llamar, max) {
  const estados = [];
  for (let i = 0; i < max + 1; i++) estados.push((await llamar()).status);
  return estados;
}

describe('límite de intentos por IP', () => {
  it('create-order: 20 pasan (400 por JSON inválido) y el 21 recibe 429 con Retry-After', async () => {
    const e = await hastaBloquear(() => crearPedido(post('10.0.0.1')), 20);
    expect(e.slice(0, 20).every((s) => s === 400)).toBe(true);
    expect(e[20]).toBe(429);
    const r = await crearPedido(post('10.0.0.1'));
    expect(r.status).toBe(429);
    expect(Number(r.headers.get('Retry-After'))).toBeGreaterThan(0);
    expect((await r.json()).error).toBe('demasiados_intentos');
  });
  it('otra IP no se ve afectada', async () => {
    expect((await crearPedido(post('10.0.0.2'))).status).toBe(400);
  });
  it('mp-preference: 30 pasan y el 31 se bloquea', async () => {
    const e = await hastaBloquear(() => mpPref(post('10.0.0.3')), 30);
    expect(e[29]).not.toBe(429);
    expect(e[30]).toBe(429);
  });
  it('order-details: 120 pasan y el 121 se bloquea', async () => {
    const e = await hastaBloquear(() => detalle(get('10.0.0.4')), 120);
    expect(e[119]).not.toBe(429);
    expect(e[120]).toBe(429);
  });
});
