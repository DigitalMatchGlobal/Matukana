import { TIENDA } from '@/config/tienda';
import { provinciaOficial } from '@/lib/tienda/provincias';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CP_RE = /^[A-Za-z]?\d{4}[A-Za-z]{0,3}$/; // 4400 (viejo) o A4400ABC (CPA)
const METODOS = ['pickup', 'local_delivery', 'shipping'];

const texto = (v) => String(v ?? '').trim();
const soloDigitos = (v) => texto(v).replace(/\D/g, '');

/**
 * Valida y normaliza lo que manda el checkout. Función pura.
 * Devuelve `{ ok: true, datos }` o `{ ok: false, errores: { campo: 'mensaje' } }`: los errores
 * van por campo para que el formulario marque exactamente cuál está mal.
 *
 * Nunca se confía en lo que dice el cliente sobre precios: acá no entra ningún precio, sólo
 * qué producto y cuántos. El total lo calcula el servidor desde la base.
 */
export function validarCheckout(body, { retiro = TIENDA.retiro.habilitado } = {}) {
  const errores = {};
  const b = body && typeof body === 'object' ? body : {};
  const c = b.cliente && typeof b.cliente === 'object' ? b.cliente : {};
  const e = b.entrega && typeof b.entrega === 'object' ? b.entrega : {};

  // ── ítems: se juntan los repetidos y se acotan cantidades ──
  const crudos = Array.isArray(b.items) ? b.items : [];
  const porProducto = new Map();
  let itemsOk = true;
  for (const it of crudos) {
    const id = texto(it?.productId);
    const cant = Number(it?.quantity);
    if (!UUID_RE.test(id) || !Number.isInteger(cant) || cant < 1) { itemsOk = false; break; }
    porProducto.set(id, (porProducto.get(id) || 0) + cant);
  }
  if (!itemsOk || porProducto.size === 0) {
    errores.items = 'El carrito está vacío o tiene un producto inválido.';
  } else if (porProducto.size > TIENDA.limites.maxLineas) {
    errores.items = `Un pedido admite hasta ${TIENDA.limites.maxLineas} productos distintos.`;
  } else if ([...porProducto.values()].some((q) => q > TIENDA.limites.maxCantidadPorLinea)) {
    errores.items = `Podés pedir hasta ${TIENDA.limites.maxCantidadPorLinea} unidades de cada producto. Para más, escribinos.`;
  }

  // ── cliente ──
  const nombre = texto(c.fullName);
  if (nombre.length < 2 || nombre.length > 100) errores.fullName = 'Ingresá tu nombre y apellido.';

  const email = texto(c.email).toLowerCase();
  if (!EMAIL_RE.test(email) || email.length > 254) errores.email = 'Ingresá un email válido.';

  const telefono = texto(c.phone);
  const digitosTel = soloDigitos(telefono);
  if (digitosTel.length < 8 || digitosTel.length > 15 || telefono.length > 30) errores.phone = 'Ingresá un teléfono válido, con código de área.';

  const documento = soloDigitos(c.document);
  if (texto(c.document) && (documento.length < 7 || documento.length > 11)) errores.document = 'El DNI o CUIT no parece válido.';

  // ── entrega ──
  const metodo = texto(e.method);
  let direccion = '', ciudad = '', provincia = '', codigoPostal = '';
  if (metodo === 'pickup' && !retiro) {
    // Aunque la interfaz no lo ofrezca, el servidor no lo acepta: no se confía en lo que manda el cliente.
    errores.method = 'Por ahora no hacemos retiro en el local. Elegí envío.';
  } else if (!METODOS.includes(metodo)) {
    errores.method = 'Elegí cómo querés recibir tu pedido.';
  } else if (metodo !== 'pickup') {
    direccion = texto(e.address);
    ciudad = texto(e.city);
    const prov = provinciaOficial(e.province);
    codigoPostal = texto(e.postalCode).toUpperCase();
    if (direccion.length < 3 || direccion.length > 200) errores.address = 'Ingresá la dirección de entrega.';
    if (ciudad.length < 2 || ciudad.length > 100) errores.city = 'Ingresá la ciudad.';
    if (!prov) errores.province = 'Elegí la provincia.'; else provincia = prov;
    if (codigoPostal && !CP_RE.test(codigoPostal)) errores.postalCode = 'El código postal no parece válido.';
  }

  const notas = texto(b.notes);
  if (notas.length > TIENDA.limites.maxNotas) errores.notes = `Las notas admiten hasta ${TIENDA.limites.maxNotas} caracteres.`;

  const idempotencyKey = texto(b.idempotencyKey);
  if (!UUID_RE.test(idempotencyKey)) errores.idempotencyKey = 'Falta la clave del intento de compra.';

  // Cualquier otra cosa que no sea "transferencia" es MercadoPago.
  const medio = texto(b.medio) === 'transferencia' ? 'transferencia' : 'mercadopago';

  if (Object.keys(errores).length) return { ok: false, errores };

  const esperado = b.expectedTotal == null ? null : Number(b.expectedTotal);
  return {
    ok: true,
    datos: {
      items: [...porProducto].map(([productId, quantity]) => ({ productId, quantity })),
      cliente: { nombre, email, telefono, documento: documento || '' },
      entrega: { metodo, direccion, ciudad, provincia, codigoPostal },
      notas,
      idempotencyKey,
      medio,
      totalEsperado: Number.isFinite(esperado) ? esperado : null,
    },
  };
}
