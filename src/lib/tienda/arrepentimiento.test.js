import { describe, it, expect } from 'vitest';
import { validarArrepentimiento } from './arrepentimiento';

describe('validarArrepentimiento', () => {
  it('alcanza con nombre y correo: el número de pedido es opcional', () => {
    const r = validarArrepentimiento({ name: ' Ana ', email: 'ana@example.com' });
    expect(r.ok).toBe(true);
    expect(r.datos).toEqual({ name: 'Ana', email: 'ana@example.com', order_number: '', message: '' });
  });
  it('pide un correo al que se pueda contestar', () => {
    expect(Object.keys(validarArrepentimiento({ email: 'x' }).errores)).toEqual(['name', 'email']);
  });
  it('recorta textos enormes', () => {
    expect(validarArrepentimiento({ name: 'a', email: 'a@b.co', message: 'x'.repeat(5000) }).datos.message).toHaveLength(1000);
  });
});
