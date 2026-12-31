import { describe, it, expect } from 'vitest';
import { calcularEnvio } from '@/lib/tienda/envio';
import { TIENDA } from '@/config/tienda';

describe('calcularEnvio', () => {
  it('retiro por el local: gratis siempre', () => {
    expect(calcularEnvio({ subtotal: 5000, metodo: 'pickup' })).toEqual({ ok: true, costo: 0, gratis: true, motivo: 'retiro' });
  });

  it('envío local en la ciudad de Salta: gratis, sin importar tildes ni mayúsculas', () => {
    for (const ciudad of ['Salta', 'SALTA', ' salta capital ', 'Ciudad de Salta']) {
      const r = calcularEnvio({ subtotal: 1000, metodo: 'local_delivery', provincia: 'Salta', ciudad });
      expect(r).toMatchObject({ ok: true, costo: 0, motivo: 'local' });
    }
  });

  it('el envío "local" NO sirve para otro lado: es lo que evita pedir envío gratis a Cafayate', () => {
    expect(calcularEnvio({ subtotal: 1000, metodo: 'local_delivery', provincia: 'Salta', ciudad: 'Cafayate' }))
      .toEqual({ ok: false, error: 'envio_local_solo_salta' });
    expect(calcularEnvio({ subtotal: 1000, metodo: 'local_delivery', provincia: 'Jujuy', ciudad: 'Salta' }))
      .toEqual({ ok: false, error: 'envio_local_solo_salta' });
  });

  it('envío al interior: tarifa plana por debajo del monto de envío gratis', () => {
    const r = calcularEnvio({ subtotal: TIENDA.envioInterior.gratisDesde - 1, metodo: 'shipping', provincia: 'Córdoba', ciudad: 'Córdoba' });
    expect(r).toMatchObject({ ok: true, costo: TIENDA.envioInterior.tarifaPlana, gratis: false, motivo: 'tarifa' });
  });

  it('envío al interior: gratis desde $300.000 inclusive', () => {
    for (const subtotal of [300000, 300001, 1_000_000]) {
      expect(calcularEnvio({ subtotal, metodo: 'shipping', provincia: 'Mendoza', ciudad: 'Mendoza' }))
        .toMatchObject({ ok: true, costo: 0, gratis: true, motivo: 'monto' });
    }
  });

  it('rechaza un método que no existe', () => {
    expect(calcularEnvio({ subtotal: 100, metodo: 'paloma' })).toEqual({ ok: false, error: 'metodo_invalido' });
    expect(calcularEnvio({ subtotal: 100 })).toEqual({ ok: false, error: 'metodo_invalido' });
  });

  describe('bultos grandes (Agus: "hasta 8 productos 30 mil, y luego se reconfirma según el bulto")', () => {
    const interior = (extra) => calcularEnvio({ subtotal: 100000, metodo: 'shipping', provincia: 'Mendoza', ciudad: 'Mendoza', ...extra });
    it('hasta 8 unidades: tarifa plana', () => {
      for (const unidades of [1, 5, 8]) expect(interior({ unidades }), String(unidades)).toMatchObject({ ok: true, costo: 30000 });
    });
    it('9 unidades o más: NO se cobra online, se cotiza', () => {
      for (const unidades of [9, 12, 50]) expect(interior({ unidades }), String(unidades)).toEqual({ ok: false, error: 'envio_a_cotizar' });
    });
    it('pero desde $300.000 el envío es gratis aunque sean muchas unidades', () => {
      expect(interior({ subtotal: 300000, unidades: 20 })).toMatchObject({ ok: true, costo: 0, motivo: 'monto' });
    });
    it('el tope NO afecta al envío local en Salta', () => {
      expect(calcularEnvio({ subtotal: 5000, unidades: 30, metodo: 'local_delivery', provincia: 'Salta', ciudad: 'Salta' })).toMatchObject({ ok: true, costo: 0 });
    });
    it('sin dato de unidades se comporta como antes (compatibilidad)', () => {
      expect(interior({})).toMatchObject({ ok: true, costo: 30000 });
    });
  });
});
