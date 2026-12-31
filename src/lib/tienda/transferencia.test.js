import { describe, it, expect } from 'vitest';
import { descuentoTransferencia } from './transferencia';

describe('descuentoTransferencia', () => {
  it('redondea a pesos', () => {
    expect(descuentoTransferencia(20000, 1, { descuentoPct: 10 })).toBe(2000);
    expect(descuentoTransferencia(7201, 1, { descuentoPct: 5 })).toBe(360);
    expect(descuentoTransferencia(20000, 1, { descuentoPct: 0 })).toBe(0);
  });
  it('se aplica recién desde el mínimo de unidades', () => {
    const regla = { descuentoPct: 10, descuentoMinUnidades: 3 };
    expect(descuentoTransferencia(40000, 2, regla)).toBe(0);
    expect(descuentoTransferencia(60000, 3, regla)).toBe(6000);
    expect(descuentoTransferencia(80000, 4, regla)).toBe(8000);
  });
});
