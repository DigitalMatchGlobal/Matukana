// Las 24 jurisdicciones de la Argentina (23 provincias + CABA).
export const PROVINCIAS = [
  'Ciudad Autónoma de Buenos Aires', 'Buenos Aires', 'Catamarca', 'Chaco', 'Chubut', 'Córdoba',
  'Corrientes', 'Entre Ríos', 'Formosa', 'Jujuy', 'La Pampa', 'La Rioja', 'Mendoza', 'Misiones',
  'Neuquén', 'Río Negro', 'Salta', 'San Juan', 'San Luis', 'Santa Cruz', 'Santa Fe',
  'Santiago del Estero', 'Tierra del Fuego', 'Tucumán',
];

// "Córdoba " y "cordoba" son la misma provincia.
export const normalizar = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

/** Devuelve el nombre oficial de la provincia, o null si no existe. */
export function provinciaOficial(valor) {
  const n = normalizar(valor);
  return PROVINCIAS.find((p) => normalizar(p) === n) ?? null;
}
