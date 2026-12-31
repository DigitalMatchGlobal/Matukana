import { describe, it, expect } from 'vitest';
import { mapearEstadoMp, decidirTransicion } from '@/lib/mp/estados';

describe('mapearEstadoMp', () => {
  it('approved → pagado y en preparación', () => {
    expect(mapearEstadoMp('approved')).toEqual({ payment_status: 'completed', order_status: 'processing' });
  });
  it('rechazado/cancelado → pago fallido, pero el PEDIDO NO se cancela (se puede reintentar)', () => {
    expect(mapearEstadoMp('rejected')).toEqual({ payment_status: 'failed', order_status: null });
    expect(mapearEstadoMp('cancelled')).toEqual({ payment_status: 'failed', order_status: null });
  });
  it('reembolso y contracargo → reembolsado y pedido cancelado', () => {
    expect(mapearEstadoMp('refunded')).toEqual({ payment_status: 'refunded', order_status: 'cancelled' });
    expect(mapearEstadoMp('charged_back')).toEqual({ payment_status: 'refunded', order_status: 'cancelled' });
  });
  it('cualquier otro estado (en proceso, pendiente, desconocido) → pendiente, sin tocar el pedido', () => {
    for (const s of ['pending', 'in_process', 'authorized', 'in_mediation', 'algo_nuevo', undefined]) {
      expect(mapearEstadoMp(s)).toEqual({ payment_status: 'pending', order_status: null });
    }
  });
});

describe('decidirTransicion', () => {
  it('mismo estado: no hay nada que hacer', () => {
    expect(decidirTransicion('completed', 'completed')).toBe('igual');
    expect(decidirTransicion('pending', 'pending')).toBe('igual');
  });
  it('pendiente → lo que venga se aplica', () => {
    for (const d of ['completed', 'failed', 'refunded']) expect(decidirTransicion('pending', d)).toBe('aplicar');
  });
  it('un pedido PAGADO no retrocede: un intento rechazado que llega tarde no lo "despaga"', () => {
    expect(decidirTransicion('completed', 'failed')).toBe('ignorar');
    expect(decidirTransicion('completed', 'pending')).toBe('ignorar');
  });
  it('un pedido pagado sí puede reembolsarse', () => {
    expect(decidirTransicion('completed', 'refunded')).toBe('aplicar');
  });
  it('un pago fallido puede terminar aprobándose con otra tarjeta', () => {
    expect(decidirTransicion('failed', 'completed')).toBe('aplicar');
  });
  it('un fallido no vuelve a "pendiente" por un aviso tardío', () => {
    expect(decidirTransicion('failed', 'pending')).toBe('ignorar');
  });
  it('reembolsado es terminal', () => {
    for (const d of ['completed', 'failed', 'pending']) expect(decidirTransicion('refunded', d)).toBe('ignorar');
  });
});
