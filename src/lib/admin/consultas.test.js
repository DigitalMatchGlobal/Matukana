import { describe, it, expect } from 'vitest';
import { filtrar, masConsultados, viejasSinCerrar } from './consultas';

const ahora = new Date('2026-12-29T12:00:00Z').getTime();
const hace = (d) => new Date(ahora - d * 86400000).toISOString();
const c = (item_name, extra = {}) => ({ id: item_name + Math.random(), type: 'product', item_name, status: 'new', created_at: hace(1), ...extra });

describe('consultas', () => {
  const lista = [c('Aceite'), c('Aceite'), c('Temazcal', { type: 'experience', status: 'completed' }), c('Jarilla', { created_at: hace(45) }), c('Masaje', { type: 'therapy', status: 'contacted', created_at: hace(40) })];

  it('filtra por estado, tipo y texto', () => {
    expect(filtrar(lista, { estado: 'new' })).toHaveLength(3);
    expect(filtrar(lista, { tipo: 'therapy' }).map((x) => x.item_name)).toEqual(['Masaje']);
    expect(filtrar(lista, { busqueda: ' aceit ' })).toHaveLength(2);
    expect(filtrar(lista)).toHaveLength(5);
  });
  it('lo más consultado cuenta sólo el período', () => {
    const r = masConsultados(lista, { ahora });
    expect(r.total).toBe(3);
    expect(r.lista[0]).toEqual({ tipo: 'product', nombre: 'Aceite', veces: 2 });
  });
  it('viejas sin cerrar: más de 30 días y no cerradas', () => {
    expect(viejasSinCerrar(lista, { ahora }).map((x) => x.item_name)).toEqual(['Jarilla', 'Masaje']);
  });
});
