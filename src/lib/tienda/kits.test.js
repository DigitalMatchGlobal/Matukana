import { describe, it, expect } from 'vitest';
import { componentesDe, esKit, unidadesDe, detalleKit, contenidoEnTexto } from './kits';

const catalogo = [{ id: 'a', name: 'Aceite', price_ars: 20000 }, { id: 'b', name: 'Ungüento', price_ars: 15000 }];
const kit = { price_ars: 48000, kit_items: [{ product_id: 'a', quantity: 2 }, { product_id: 'b', quantity: 1 }] };

describe('kits', () => {
  it('un producto sin contenido no es kit y cuenta 1', () => {
    expect(esKit({})).toBe(false);
    expect(esKit({ kit_items: [] })).toBe(false);
    expect(unidadesDe({ kit_items: null })).toBe(1);
  });
  it('cuenta lo que trae adentro y descarta lo mal formado', () => {
    expect(unidadesDe(kit)).toBe(3);
    expect(componentesDe({ kit_items: [{ product_id: 'a', quantity: 0 }, null, { quantity: 2 }] })).toEqual([]);
  });
  it('calcula el ahorro contra comprarlo suelto', () => {
    expect(detalleKit(kit, catalogo)).toMatchObject({ completo: true, separado: 55000, ahorro: 7000, unidades: 3 });
  });
  it('si falta un componente no promete ahorro', () => {
    expect(detalleKit(kit, [catalogo[0]])).toMatchObject({ completo: false, ahorro: 0 });
  });
  it('nunca muestra ahorro negativo', () => {
    expect(detalleKit({ ...kit, price_ars: 99000 }, catalogo).ahorro).toBe(0);
  });
  it('arma el texto del contenido', () => {
    expect(contenidoEnTexto(detalleKit(kit, catalogo).lineas)).toBe('2 × Aceite, Ungüento');
    expect(contenidoEnTexto(null)).toBe('');
  });
});
