import { describe, it, expect, vi } from 'vitest';
import { crearAlmacenMemoria, crearAlmacenUpstash, ipDelRequest, limitar } from './rateLimit';

const req = (ip, h = {}) => ({ headers: new Headers({ ...(ip ? { 'x-forwarded-for': ip } : {}), ...h }) });
const reglas = { x: { max: 3, ventanaSeg: 60 } };

describe('ipDelRequest', () => {
  it('toma el primer valor de x-forwarded-for', () => expect(ipDelRequest(req('1.2.3.4, 10.0.0.1'))).toBe('1.2.3.4'));
  it('cae a x-real-ip', () => expect(ipDelRequest(req(null, { 'x-real-ip': '9.9.9.9' }))).toBe('9.9.9.9'));
  it('sin nada, "desconocida"', () => expect(ipDelRequest(req(null))).toBe('desconocida'));
});

describe('limitar (memoria)', () => {
  it('deja pasar hasta el máximo y bloquea el siguiente', async () => {
    const almacenar = crearAlmacenMemoria();
    for (let i = 0; i < 3; i++) expect((await limitar('x', req('1.1.1.1'), { almacenar, reglas })).permitido).toBe(true);
    const r = await limitar('x', req('1.1.1.1'), { almacenar, reglas });
    expect(r.permitido).toBe(false);
    expect(r.restanteSeg).toBeGreaterThan(0);
  });
  it('cada IP tiene su propio contador', async () => {
    const almacenar = crearAlmacenMemoria();
    for (let i = 0; i < 4; i++) await limitar('x', req('1.1.1.1'), { almacenar, reglas });
    expect((await limitar('x', req('2.2.2.2'), { almacenar, reglas })).permitido).toBe(true);
  });
  it('la ventana se reinicia al vencer', async () => {
    let t = 0; const almacenar = crearAlmacenMemoria(() => t);
    for (let i = 0; i < 4; i++) await limitar('x', req('1.1.1.1'), { almacenar, reglas });
    t = 61_000;
    expect((await limitar('x', req('1.1.1.1'), { almacenar, reglas })).permitido).toBe(true);
  });
  it('una regla inexistente no limita', async () => {
    expect((await limitar('nada', req('1.1.1.1'), { almacenar: crearAlmacenMemoria(), reglas })).permitido).toBe(true);
  });
  it('FAIL-OPEN: si el almacén se rompe, deja pasar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const roto = { incrementar: async () => { throw new Error('caído'); } };
    expect((await limitar('x', req('1.1.1.1'), { almacenar: roto, reglas })).permitido).toBe(true);
  });
});

describe('almacén Upstash', () => {
  it('arma INCR + EXPIRE NX + TTL y lee el resultado', async () => {
    const fetchFn = vi.fn(async () => ({ ok: true, json: async () => [{ result: 4 }, { result: 0 }, { result: 37 }] }));
    const a = crearAlmacenUpstash({ url: 'https://u.example/', token: 'T', fetchFn });
    expect(await a.incrementar('k', 60)).toEqual({ n: 4, restanteSeg: 37 });
    const [url, init] = fetchFn.mock.calls[0];
    expect(url).toBe('https://u.example/pipeline');
    expect(init.headers.Authorization).toBe('Bearer T');
    expect(JSON.parse(init.body)).toEqual([['INCR', 'k'], ['EXPIRE', 'k', '60', 'NX'], ['TTL', 'k']]);
  });
  it('un 403 (token de sólo lectura) lanza, y limitar lo deja pasar', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = crearAlmacenUpstash({ url: 'https://u.example', token: 'T', fetchFn: async () => ({ ok: false, status: 403 }) });
    await expect(a.incrementar('k', 60)).rejects.toThrow('403');
    expect((await limitar('x', req('1.1.1.1'), { almacenar: a, reglas })).permitido).toBe(true);
  });
  it('una respuesta rara también lanza', async () => {
    const a = crearAlmacenUpstash({ url: 'https://u.example', token: 'T', fetchFn: async () => ({ ok: true, json: async () => [{ error: 'NOPERM' }] }) });
    await expect(a.incrementar('k', 60)).rejects.toThrow();
  });
});
