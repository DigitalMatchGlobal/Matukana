import { describe, it, expect } from 'vitest';
import { aTransferencia, cbuValido, validarAjustes } from './ajustes';

const CVU = '0000003100000000000000'; // inventado, con dígitos verificadores correctos
const base = { transfer_enabled: true, transfer_alias: 'alias.de.prueba', transfer_holder: 'Titular', transfer_cbu: CVU, transfer_discount_pct: '5' };

describe('aTransferencia', () => {
  it('se habilita sólo si está encendida y tiene alias y titular', () => {
    expect(aTransferencia(base).habilitada).toBe(true);
    expect(aTransferencia({ ...base, transfer_enabled: false }).habilitada).toBe(false);
    expect(aTransferencia({ ...base, transfer_holder: '' }).habilitada).toBe(false);
    expect(aTransferencia(null).habilitada).toBe(false);
  });
});

describe('cbuValido', () => {
  it('acepta uno bien armado y rechaza uno mal copiado', () => {
    expect(cbuValido(CVU)).toBe(true);
    expect(cbuValido('0000003100000000000001')).toBe(false);
    expect(cbuValido('0000004100000000000000')).toBe(false);
    expect(cbuValido('123')).toBe(false);
  });
});

describe('validarAjustes', () => {
  it('limpia y acepta datos correctos', () => {
    const { errores, fila } = validarAjustes({ ...base, transfer_cbu: ' 00000031 00000000000000 ' });
    expect(errores).toEqual({});
    expect(fila.transfer_cbu).toBe(CVU);
    expect(fila.transfer_discount_pct).toBe(5);
  });
  it('no deja encenderla sin alias ni titular', () => {
    const { errores } = validarAjustes({ transfer_enabled: true });
    expect(Object.keys(errores)).toEqual(['transfer_alias', 'transfer_holder']);
  });
  it('rechaza descuento y correo inválidos', () => {
    const { errores } = validarAjustes({ ...base, transfer_discount_pct: '80', sales_email: 'x@y' });
    expect(Object.keys(errores)).toEqual(['transfer_discount_pct', 'sales_email']);
  });
});
