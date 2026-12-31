import { describe, it, expect } from 'vitest';
import { normalizarTelefonoAR, linkWhatsApp, mensajeParaCliente } from '@/lib/tienda/whatsapp';
import { TIENDA } from '@/config/tienda';

describe('normalizarTelefonoAR — todas las formas en que la gente escribe un celular argentino', () => {
  const SALTA = '5493874123456';
  it.each([
    ['387 4123456', SALTA],
    ['3874123456', SALTA],
    ['0387 4123456', SALTA],
    ['0387 15 4123456', SALTA],
    ['0387-15-4123456', SALTA],
    ['(0387) 15 412-3456', SALTA],
    ['+54 9 387 412-3456', SALTA],
    ['+5493874123456', SALTA],
    ['5493874123456', SALTA],
    ['543874123456', SALTA],
    ['0054 9 387 4123456', SALTA],
  ])('Salta: %s → %s', (entrada, esperado) => expect(normalizarTelefonoAR(entrada)).toBe(esperado));

  it('código de área corto (CABA, 11) con y sin 15', () => {
    expect(normalizarTelefonoAR('11 5555 4444')).toBe('5491155554444');
    expect(normalizarTelefonoAR('011 15 5555-4444')).toBe('5491155554444');
    expect(normalizarTelefonoAR('+54 9 11 5555-4444')).toBe('5491155554444');
  });
  it('no inventa un número con lo que no alcanza', () => {
    for (const x of ['', '   ', 'abc', '123', '387 41234', null, undefined, '1234567890123456']) expect(normalizarTelefonoAR(x), String(x)).toBeNull();
  });
});

describe('linkWhatsApp', () => {
  it('arma el link con el mensaje codificado', () => {
    const l = linkWhatsApp('387 4123456', 'Hola Lucía! ¿Todo bien?');
    expect(l).toBe('https://wa.me/5493874123456?text=' + encodeURIComponent('Hola Lucía! ¿Todo bien?'));
  });
  it('con un teléfono inservible devuelve null (el botón se oculta, no manda a un link roto)', () => {
    expect(linkWhatsApp('abc', 'hola')).toBeNull();
  });
});

describe('mensajeParaCliente — según en qué punto está el pedido', () => {
  const base = { customer_name: 'Lucía Fernández', order_number: 'MTK-123456', payment_status: 'completed', order_status: 'processing', delivery_method: 'pickup' };
  it('usa sólo el primer nombre', () => expect(mensajeParaCliente(base)).toMatch(/^Hola Lucía!/));
  it('pagado y en preparación', () => expect(mensajeParaCliente(base)).toMatch(/preparando tu pedido MTK-123456/));
  it('listo para retirar: dice dónde y cuándo', () => {
    const m = mensajeParaCliente({ ...base, order_status: 'ready' });
    expect(m).toMatch(/listo para retirar/);
    expect(m).toMatch(/Ameghino 653/);
    expect(m).toContain(TIENDA.retiro.horarios);   // el horario sale de la configuración, no de un texto repetido acá
  });
  it('enviado: con transportista y guía', () => {
    const m = mensajeParaCliente({ ...base, delivery_method: 'shipping', order_status: 'shipped', carrier: 'Andreani', tracking_number: 'AND123' });
    expect(m).toMatch(/con Andreani/);
    expect(m).toMatch(/AND123/);
  });
  it('enviado sin guía: no deja un "undefined" ni un punto colgado', () => {
    const m = mensajeParaCliente({ ...base, delivery_method: 'shipping', order_status: 'shipped' });
    expect(m).not.toMatch(/undefined|null|seguimiento/);
  });
  it('envío local: "va en camino"', () => expect(mensajeParaCliente({ ...base, delivery_method: 'local_delivery', order_status: 'shipped' })).toMatch(/va en camino/));
  it('sin pagar: ofrece ayuda, NO dice que lo está preparando', () => {
    const m = mensajeParaCliente({ ...base, payment_status: 'pending', order_status: 'pending' });
    expect(m).toMatch(/sin pagar/);
    expect(m).not.toMatch(/preparando/);
  });
  it('cancelado o reembolsado: un mensaje neutro', () => {
    expect(mensajeParaCliente({ ...base, order_status: 'cancelled' })).toMatch(/Te escribo por tu pedido/);
    expect(mensajeParaCliente({ ...base, payment_status: 'refunded' })).toMatch(/Te escribo por tu pedido/);
  });
  it('sin nombre: no queda "Hola undefined"', () => expect(mensajeParaCliente({ ...base, customer_name: '' })).toMatch(/^Hola! /));
});
