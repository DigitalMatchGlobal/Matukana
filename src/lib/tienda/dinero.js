// $ 50.000 — pesos enteros, formato argentino.
//
// El espacio entre el signo y el número es NO SEPARABLE (es el que pone Intl, y se deja tal
// cual). Con un espacio común, en una pantalla angosta el precio se partía en dos líneas:
// "$" arriba y "24.000" abajo.
const f = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
export const formatARS = (n) => f.format(Number(n) || 0);
