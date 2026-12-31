import { describe, it, expect } from 'vitest';
import { PROVINCIAS, provinciaOficial, normalizar } from '@/lib/tienda/provincias';

describe('provincias', () => {
  it('son 24 jurisdicciones, sin repetir', () => {
    expect(PROVINCIAS).toHaveLength(24);
    expect(new Set(PROVINCIAS.map(normalizar)).size).toBe(24);
  });
  it('reconoce la provincia aunque venga sin tilde, en mayúsculas o con espacios', () => {
    expect(provinciaOficial('cordoba')).toBe('Córdoba');
    expect(provinciaOficial('  TUCUMAN ')).toBe('Tucumán');
    expect(provinciaOficial('rio   negro')).toBe('Río Negro');
  });
  it('devuelve null para lo que no existe', () => {
    expect(provinciaOficial('Atlantis')).toBeNull();
    expect(provinciaOficial('')).toBeNull();
    expect(provinciaOficial(undefined)).toBeNull();
  });
});
