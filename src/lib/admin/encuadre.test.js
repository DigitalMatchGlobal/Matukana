import { describe, it, expect } from 'vitest';
import { escalaLlenar, rectanguloDibujo, limitarEscala, limitarCorrimiento } from './encuadre';

describe('encuadre', () => {
  it('a escala 1 la foto entra entera y centrada', () => {
    expect(rectanguloDibujo({ w: 1280, h: 720, escala: 1, x: 0, y: 0 })).toEqual({ dx: 0, dy: 262.5, ancho: 1200, alto: 675 });
  });
  it('"llenar" cubre el cuadro, sea horizontal o vertical', () => {
    for (const [w, h] of [[1280, 720], [900, 1600]]) {
      const r = rectanguloDibujo({ w, h, escala: escalaLlenar(w, h), x: 0, y: 0 });
      expect(Math.min(r.ancho, r.alto)).toBeGreaterThanOrEqual(1199);
    }
  });
  it('el corrimiento es un porcentaje del lado', () => {
    expect(rectanguloDibujo({ w: 100, h: 100, escala: 1, x: 10, y: -5 })).toMatchObject({ dx: 120, dy: -60 });
  });
  it('limita escala y corrimiento', () => {
    expect(limitarEscala(9)).toBe(3);
    expect(limitarEscala(0)).toBe(0.4);
    expect(limitarCorrimiento(-200)).toBe(-60);
    expect(escalaLlenar(0, 0)).toBe(1);
  });
});
