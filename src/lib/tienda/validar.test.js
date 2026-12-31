import { describe, it, expect } from 'vitest';
import { validarCheckout } from '@/lib/tienda/validar';

// Estos tests ejercitan TODAS las reglas del formulario, incluido el retiro, así que lo habilitan a propósito.
// La configuración real de Matukana (retiro apagado) se prueba más abajo.
const validar = (b) => validarCheckout(b, { retiro: true });

const P1 = '11111111-1111-4111-8111-111111111111';
const P2 = '22222222-2222-4222-8222-222222222222';
const KEY = '33333333-3333-4333-8333-333333333333';

const valido = (extra = {}) => ({
  items: [{ productId: P1, quantity: 2 }],
  cliente: { fullName: 'Ana Pérez', email: 'Ana@Example.com ', phone: '+54 9 387 400-0000', document: '' },
  entrega: { method: 'pickup' },
  idempotencyKey: KEY,
  ...extra,
});
const conEntrega = (e) => valido({ entrega: { method: 'shipping', address: 'Calle 1 234', city: 'Cafayate', province: 'salta', postalCode: '4427', ...e } });
const errores = (body) => { const r = validar(body); expect(r.ok).toBe(false); return r.errores; };

describe('validarCheckout — camino feliz', () => {
  it('normaliza: email en minúsculas, provincia oficial, código postal en mayúsculas', () => {
    const r = validar(conEntrega({ postalCode: 'a4400abc' }));
    expect(r.ok).toBe(true);
    expect(r.datos.cliente.email).toBe('ana@example.com');
    expect(r.datos.entrega).toEqual({ metodo: 'shipping', direccion: 'Calle 1 234', ciudad: 'Cafayate', provincia: 'Salta', codigoPostal: 'A4400ABC' });
  });

  it('retiro en el local: no pide domicilio y lo ignora aunque venga', () => {
    const r = validar(valido({ entrega: { method: 'pickup', address: 'x', city: 'y', province: 'zzz' } }));
    expect(r.ok).toBe(true);
    expect(r.datos.entrega).toEqual({ metodo: 'pickup', direccion: '', ciudad: '', provincia: '', codigoPostal: '' });
  });

  it('junta los productos repetidos sumando cantidades', () => {
    const r = validar(valido({ items: [{ productId: P1, quantity: 1 }, { productId: P2, quantity: 3 }, { productId: P1, quantity: 4 }] }));
    expect(r.datos.items).toEqual([{ productId: P1, quantity: 5 }, { productId: P2, quantity: 3 }]);
  });

  it('el DNI es opcional; si viene, se reduce a dígitos', () => {
    expect(validar(valido()).datos.cliente.documento).toBe('');
    const r = validar(valido({ cliente: { fullName: 'Ana', email: 'a@a.com', phone: '38740000', document: '30.123.456' } }));
    expect(r.datos.cliente.documento).toBe('30123456');
  });

  it('el total esperado por el cliente se conserva sólo si es un número', () => {
    expect(validar(valido({ expectedTotal: 40000 })).datos.totalEsperado).toBe(40000);
    expect(validar(valido({ expectedTotal: 'abc' })).datos.totalEsperado).toBeNull();
    expect(validar(valido()).datos.totalEsperado).toBeNull();
  });
});

describe('validarCheckout — rechazos, por campo', () => {
  it('carrito vacío o malformado', () => {
    expect(errores(valido({ items: [] })).items).toBeTruthy();
    expect(errores(valido({ items: 'x' })).items).toBeTruthy();
    expect(errores(valido({ items: [{ productId: 'no-es-uuid', quantity: 1 }] })).items).toBeTruthy();
  });
  it('cantidades inválidas: cero, negativa, decimal, texto y pasada del tope', () => {
    for (const q of [0, -1, 1.5, 'x', 51]) {
      expect(errores(valido({ items: [{ productId: P1, quantity: q }] })).items, `cantidad ${q}`).toBeTruthy();
    }
  });
  it('el tope se aplica DESPUÉS de juntar repetidos (no se esquiva partiendo la cantidad)', () => {
    expect(errores(valido({ items: [{ productId: P1, quantity: 30 }, { productId: P1, quantity: 30 }] })).items).toBeTruthy();
  });
  it('demasiados productos distintos', () => {
    const muchos = Array.from({ length: 21 }, (_, i) => ({ productId: `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`, quantity: 1 }));
    expect(errores(valido({ items: muchos })).items).toBeTruthy();
  });
  it('nombre, email y teléfono', () => {
    const e = errores(valido({ cliente: { fullName: 'A', email: 'sin-arroba', phone: '123', document: '' } }));
    expect(e).toHaveProperty('fullName');
    expect(e).toHaveProperty('email');
    expect(e).toHaveProperty('phone');
  });
  it('DNI/CUIT con largo imposible', () => {
    expect(errores(valido({ cliente: { fullName: 'Ana', email: 'a@a.com', phone: '38740000', document: '12' } })).document).toBeTruthy();
  });
  it('método de entrega inexistente', () => {
    expect(errores(valido({ entrega: { method: 'paloma' } })).method).toBeTruthy();
    expect(errores(valido({ entrega: {} })).method).toBeTruthy();
  });
  it('envío sin domicilio, ciudad o con provincia inventada', () => {
    const e = errores(conEntrega({ address: '', city: '', province: 'Atlantis' }));
    expect(e).toHaveProperty('address');
    expect(e).toHaveProperty('city');
    expect(e).toHaveProperty('province');
  });
  it('código postal mal formado', () => {
    expect(errores(conEntrega({ postalCode: '12' })).postalCode).toBeTruthy();
  });
  it('clave de idempotencia faltante o inválida', () => {
    expect(errores(valido({ idempotencyKey: undefined })).idempotencyKey).toBeTruthy();
    expect(errores(valido({ idempotencyKey: 'abc' })).idempotencyKey).toBeTruthy();
  });
  it('notas demasiado largas', () => {
    expect(errores(valido({ notes: 'x'.repeat(501) })).notes).toBeTruthy();
  });
  it('un cuerpo que no es un objeto no explota', () => {
    for (const b of [null, undefined, 'texto', 42, []]) expect(validar(b).ok).toBe(false);
  });
  it('NUNCA toma un precio del cliente: aunque lo mande, no aparece en el resultado', () => {
    const r = validar(valido({ items: [{ productId: P1, quantity: 1, price: 1, unit_price: 1 }], total: 1, subtotal: 1 }));
    expect(JSON.stringify(r.datos)).not.toMatch(/price|total":1|subtotal/);
  });
});

describe('validarCheckout — retiro apagado (la configuración real de Matukana)', () => {
  const sinOpciones = (b) => validarCheckout(b);   // usa TIENDA.retiro.habilitado
  const dom = { method: 'local_delivery', address: 'Ameghino 100', city: 'Salta', province: 'Salta' };
  it('rechaza el retiro, con un mensaje claro, aunque alguien lo mande a mano', () => {
    const r = sinOpciones(valido({ entrega: { method: 'pickup' } }));
    expect(r.ok).toBe(false);
    expect(r.errores.method).toMatch(/retiro/i);
  });
  it('el envío a domicilio sigue funcionando', () => {
    expect(sinOpciones(valido({ entrega: dom })).ok).toBe(true);
  });
  it('un método inventado sigue dando el error genérico, no el del retiro', () => {
    expect(sinOpciones(valido({ entrega: { method: 'paloma' } })).errores.method).toMatch(/Elegí/);
  });
});
