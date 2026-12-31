import { describe, it, expect } from 'vitest';
import { resumenVentas } from './resumen';

const ahora = new Date('2026-12-15T12:00:00Z');
const p = (extra) => ({ payment_status: 'completed', order_status: 'processing', paid_at: '2026-12-10T12:00:00Z', subtotal: 1000, shipping_cost: 0, total: 1000, order_items: [], ...extra });

describe('resumenVentas', () => {
  it('suma productos y envíos por separado', () => {
    const r = resumenVentas([p({}), p({ subtotal: 500, shipping_cost: 300 })], ahora);
    expect([r.productos, r.envios, r.pedidos]).toEqual([1500, 300, 2]);
  });
  it('no cuenta lo no pagado, lo cancelado ni lo reembolsado', () => {
    const r = resumenVentas([p({ payment_status: 'pending', paid_at: null }), p({ order_status: 'cancelled' }), p({ payment_status: 'refunded' })], ahora);
    expect([r.productos, r.pedidos]).toEqual([0, 0]);
  });
  it('separa el mes actual del anterior', () => {
    const r = resumenVentas([p({}), p({ paid_at: '2026-11-20T12:00:00Z', subtotal: 700 })], ahora);
    expect(r.productos).toBe(1000);
    expect(r.mesAnterior).toEqual({ productos: 700, pedidos: 1 });
  });
  it('el mes se corta a la medianoche de Argentina, no de UTC', () => {
    // 1 de diciembre 02:00 UTC = 30 de noviembre 23:00 en Salta
    const r = resumenVentas([p({ paid_at: '2026-12-01T02:00:00Z' })], ahora);
    expect([r.pedidos, r.mesAnterior.pedidos]).toEqual([0, 1]);
  });
  it('en enero, el mes anterior es diciembre del año pasado', () => {
    const r = resumenVentas([p({})], new Date('2027-01-05T12:00:00Z'));
    expect(r.mesAnterior.pedidos).toBe(1);
  });
  it('sin pagar: pendientes y fallidos que siguen abiertos', () => {
    const r = resumenVentas([p({ payment_status: 'pending' }), p({ payment_status: 'failed', total: 200 }), p({ payment_status: 'failed', order_status: 'cancelled' })], ahora);
    expect(r.sinPagar).toEqual({ pedidos: 2, total: 1200 });
  });
  it('lo más vendido del mes, hasta 3, por unidades', () => {
    const items = (n, q) => ({ product_name: n, quantity: q });
    const r = resumenVentas([p({ order_items: [items('A', 1), items('B', 3)] }), p({ order_items: [items('A', 4), items('C', 2), items('D', 1)] })], ahora);
    expect(r.masVendidos).toEqual([{ nombre: 'A', cantidad: 5 }, { nombre: 'B', cantidad: 3 }, { nombre: 'C', cantidad: 2 }]);
  });
});
