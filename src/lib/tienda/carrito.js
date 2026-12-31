import { TIENDA } from '@/config/tienda';
import { esKit, unidadesDe } from '@/lib/tienda/kits';

// Lógica del carrito como funciones PURAS (no tocan el navegador): por eso se pueden probar.
// El carrito vive en localStorage; ver CarritoProvider. Lo que se guarda acá es sólo para
// MOSTRAR (nombre, foto, precio de referencia): el precio que se cobra lo decide el servidor
// al crear el pedido, y lo que el cliente ve se vuelve a conciliar con el catálogo actual.

export const CLAVE_CARRITO = 'matukana:carrito:v1';
const MAX = TIENDA.limites.maxCantidadPorLinea;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const acotar = (n) => Math.max(1, Math.min(MAX, Math.floor(Number(n) || 1)));

/** Datos mínimos de un producto del catálogo, listos para guardar en el carrito. */
export function itemDeProducto(p) {
  const img = Array.isArray(p.images) ? p.images.find((u) => typeof u === 'string') : null;
  return { productId: p.id, slug: p.slug, name: p.name, price: Number(p.price_ars), image: img || null, kit: esKit(p), unidades: unidadesDe(p) };
}

export function agregar(items, producto, cantidad = 1) {
  const base = itemDeProducto(producto);
  const existe = items.find((i) => i.productId === base.productId);
  if (existe) {
    return items.map((i) => (i.productId === base.productId ? { ...i, ...base, quantity: acotar(i.quantity + cantidad) } : i));
  }
  return [...items, { ...base, quantity: acotar(cantidad) }];
}

/** Cantidad 0 o menos saca el producto; el máximo por producto se respeta. */
export function cambiarCantidad(items, productId, cantidad) {
  if (!(Number(cantidad) >= 1)) return quitar(items, productId);
  return items.map((i) => (i.productId === productId ? { ...i, quantity: acotar(cantidad) } : i));
}

export const quitar = (items, productId) => items.filter((i) => i.productId !== productId);
export const subtotal = (items) => items.reduce((s, i) => s + i.price * i.quantity, 0);
export const cantidadTotal = (items) => items.reduce((s, i) => s + i.quantity, 0);
/** Unidades que van en el paquete (un kit cuenta lo que trae): con esto se calcula el envío. */
export const unidadesEnvio = (items) => items.reduce((s, i) => s + i.quantity * (i.unidades || 1), 0);
/** Lo comprado suelto. El descuento por transferencia no alcanza a los kits: su precio ya es la rebaja. */
export const sueltos = (items) => items.filter((i) => !i.kit);

/**
 * Lo que había guardado puede estar viejo (cambió un precio, se dio de baja un producto, o
 * alguien tocó el localStorage). Se lee con desconfianza: lo que no tiene forma válida se tira.
 */
export function deserializar(texto) {
  try {
    const crudo = JSON.parse(texto);
    if (!Array.isArray(crudo)) return [];
    return crudo
      .filter((i) => i && UUID_RE.test(String(i.productId)) && Number.isFinite(Number(i.price)) && Number(i.price) >= 0 && Number(i.quantity) >= 1)
      .slice(0, TIENDA.limites.maxLineas)
      .map((i) => ({
        productId: String(i.productId), slug: String(i.slug || ''), name: String(i.name || '').slice(0, 200),
        price: Number(i.price), image: typeof i.image === 'string' ? i.image : null, quantity: acotar(i.quantity),
        kit: i.kit === true, unidades: Math.max(1, Math.floor(Number(i.unidades) || 1)),
      }));
  } catch {
    return [];
  }
}

/**
 * Compara el carrito con el catálogo ACTUAL. Devuelve los ítems corregidos y qué cambió, para
 * avisarle al cliente en vez de cobrarle algo distinto a lo que vio.
 * @returns {{ items: object[], cambios: { tipo: 'precio'|'quitado', name: string, antes?: number, ahora?: number }[] }}
 */
export function conciliar(items, catalogo) {
  const porId = new Map(catalogo.map((p) => [p.id, p]));
  const cambios = [];
  const nuevos = [];
  for (const i of items) {
    const p = porId.get(i.productId);
    if (!p || !p.is_active || !(Number(p.price_ars) > 0)) { cambios.push({ tipo: 'quitado', name: i.name }); continue; }
    const fresco = { ...i, ...itemDeProducto(p) };
    if (fresco.price !== i.price) cambios.push({ tipo: 'precio', name: fresco.name, antes: i.price, ahora: fresco.price });
    nuevos.push(fresco);
  }
  return { items: nuevos, cambios };
}
