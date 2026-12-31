// Cuentas del editor de encuadre (cuadro 1:1). Las usan la vista previa y la exportación,
// así lo que se ve es lo que se guarda.
export const LADO_SALIDA = 1200;
export const ESCALA_MIN = 0.4;
export const ESCALA_MAX = 3;
export const CORRIMIENTO_MAX = 60; // % del lado

const entre = (v, min, max) => Math.min(max, Math.max(min, v));

export const limitarEscala = (s) => entre(Number(s.toFixed(2)), ESCALA_MIN, ESCALA_MAX);
export const limitarCorrimiento = (v) => entre(v, -CORRIMIENTO_MAX, CORRIMIENTO_MAX);

// Escala con la que la foto cubre todo el cuadro (1 = entra entera).
export const escalaLlenar = (w, h) => (w > 0 && h > 0 ? limitarEscala(Math.max(w / h, h / w)) : 1);

// Rectángulo donde se dibuja la foto dentro del lienzo.
export function rectanguloDibujo({ w, h, escala, x, y, lado = LADO_SALIDA }) {
  const base = Math.min(lado / w, lado / h) * escala;
  const ancho = w * base;
  const alto = h * base;
  return {
    dx: lado / 2 + (x / 100) * lado - ancho / 2,
    dy: lado / 2 + (y / 100) * lado - alto / 2,
    ancho,
    alto,
  };
}
