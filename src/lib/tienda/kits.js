// Un KIT es un producto común con precio propio y, además, la lista de lo que trae
// (products.kit_items: [{ product_id, quantity }]). No hay control de stock.

/** Lo que trae un producto, limpio. Vacío = no es un kit. */
export function componentesDe(producto) {
  const lista = Array.isArray(producto?.kit_items) ? producto.kit_items : [];
  return lista
    .map((c) => ({ product_id: String(c?.product_id || ''), quantity: Math.floor(Number(c?.quantity) || 0) }))
    .filter((c) => c.product_id && c.quantity > 0);
}

export const esKit = (producto) => componentesDe(producto).length > 0;

/** Cuántas unidades ocupa en el paquete: un kit cuenta lo que trae adentro. */
export const unidadesDe = (producto) => componentesDe(producto).reduce((s, c) => s + c.quantity, 0) || 1;

/**
 * El kit con nombres y cuánto se ahorra comprándolo armado.
 * `completo` = se encontraron todos los componentes y tienen precio; si no, no se promete ahorro.
 */
export function detalleKit(producto, catalogo) {
  const porId = new Map((catalogo || []).map((p) => [p.id, p]));
  const comps = componentesDe(producto);
  const lineas = comps
    .filter((c) => porId.has(c.product_id))
    .map((c) => ({ id: c.product_id, name: porId.get(c.product_id).name, quantity: c.quantity }));
  const completo = comps.length > 0 && comps.every((c) => Number(porId.get(c.product_id)?.price_ars) > 0);
  const separado = completo ? comps.reduce((s, c) => s + Number(porId.get(c.product_id).price_ars) * c.quantity, 0) : 0;
  const ahorro = completo ? Math.max(0, separado - Number(producto.price_ars || 0)) : 0;
  return { lineas, completo, separado, ahorro, unidades: unidadesDe(producto) };
}

/** "2 × Aceite, Ungüento" — para pedidos, correos y el panel. */
export const contenidoEnTexto = (contenido) =>
  (Array.isArray(contenido) ? contenido : []).map((c) => (c.quantity > 1 ? `${c.quantity} × ${c.name}` : c.name)).join(', ');
