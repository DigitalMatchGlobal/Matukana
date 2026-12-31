import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { validarCheckout } from '@/lib/tienda/validar';
import { calcularEnvio } from '@/lib/tienda/envio';
import { firmarToken } from '@/lib/tienda/lookupToken';
import { descuentoTransferencia } from '@/lib/tienda/transferencia';
import { componentesDe, unidadesDe } from '@/lib/tienda/kits';
import { leerTransferencia } from '@/lib/tienda/ajustes';
import { notificarPedidoPorTransferencia } from '@/lib/tienda/notificaciones';
import { MENSAJES as M } from '@/lib/tienda/mensajes';
import { limitar } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });
const err = (codigo, status, extra = {}) => {
  const m = M[codigo];
  return json({ ok: false, error: codigo, message: typeof m === 'function' ? m(extra.producto) : m, ...extra }, status);
};

// Foto del producto en el momento de la compra. MercadoPago sólo acepta URLs https.
const primeraImagen = (images) => {
  const u = Array.isArray(images) ? images[0] : null;
  return typeof u === 'string' && u.startsWith('https://') ? u : '';
};

const limitado = (lim) => NextResponse.json({ ok: false, error: 'demasiados_intentos', message: M.demasiados_intentos }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(lim.restanteSeg || 60) } });

export async function POST(request) {
  const lim = await limitar('create-order', request);
  if (!lim.permitido) return limitado(lim);
  let body;
  try { body = await request.json(); } catch { return err('json_invalido', 400); }

  const v = validarCheckout(body);
  if (!v.ok) return json({ ok: false, error: 'validacion', message: M.validacion, errores: v.errores }, 400);
  const d = v.datos;

  const secreto = process.env.ORDER_LOOKUP_SECRET;
  if (!secreto) { console.error('[create-order] falta ORDER_LOOKUP_SECRET'); return err('configuracion', 500); }

  let supabase;
  try { supabase = getSupabaseAdmin(); } catch (e) { console.error('[create-order]', e.message); return err('configuracion', 500); }

  const transferencia = d.medio === 'transferencia' ? await leerTransferencia(supabase) : null;
  if (transferencia && !transferencia.habilitada) return err('transferencia_no_disponible', 400);

  // ── Precios: SIEMPRE de la base, nunca del cliente ──
  const { data: productos, error: eProd } = await supabase
    .from('products')
    .select('id, name, price_ars, images, is_active, kit_items')
    .in('id', d.items.map((i) => i.productId));
  if (eProd) { console.error('[create-order] productos:', eProd.message); return err('error_interno', 500); }

  const porId = new Map(productos.map((p) => [p.id, p]));
  // Kits: se necesitan los nombres de lo que traen. Si un componente ya no existe, el kit no se vende.
  const idsDeKits = [...new Set(productos.flatMap((p) => componentesDe(p).map((c) => c.product_id)))];
  const nombres = new Map();
  if (idsDeKits.length) {
    const { data: partes, error: eKit } = await supabase.from('products').select('id, name').in('id', idsDeKits);
    if (eKit) { console.error('[create-order] kits:', eKit.message); return err('error_interno', 500); }
    for (const x of partes) nombres.set(x.id, x.name);
  }

  const lineas = [];
  let unidades = 0, unidadesSueltas = 0, subtotalSuelto = 0;
  for (const it of d.items) {
    const p = porId.get(it.productId);
    if (!p || !p.is_active) return err('producto_no_disponible', 400, { producto: p?.name });
    const precio = Number(p.price_ars);
    if (!Number.isFinite(precio) || precio <= 0) return err('producto_sin_precio', 409);
    const partes = componentesDe(p);
    if (partes.some((c) => !nombres.has(c.product_id))) return err('producto_no_disponible', 400, { producto: p.name });
    unidades += it.quantity * unidadesDe(p);
    if (!partes.length) { unidadesSueltas += it.quantity; subtotalSuelto += precio * it.quantity; }
    lineas.push({
      kit_contents: partes.map((c) => ({ name: nombres.get(c.product_id), quantity: c.quantity })),
      product_id: p.id,
      product_name: p.name,
      product_image_url: primeraImagen(p.images),
      unit_price: precio,
      quantity: it.quantity,
      total_price: precio * it.quantity,
    });
  }

  const subtotal = lineas.reduce((s, l) => s + l.total_price, 0);
  const envio = calcularEnvio({ subtotal, unidades, metodo: d.entrega.metodo, provincia: d.entrega.provincia, ciudad: d.entrega.ciudad });
  if (!envio.ok) return err(envio.error, 400);
  const descuento = transferencia ? descuentoTransferencia(subtotalSuelto, unidadesSueltas, transferencia) : 0;
  const total = subtotal - descuento + envio.costo;

  // El cliente vio un total en pantalla; si lo que cobramos es otro (cambió un precio mientras
  // compraba), no se cobra a escondidas: se le avisa con el total nuevo.
  if (d.totalEsperado != null && Math.abs(d.totalEsperado - total) > 0.01) {
    return err('precio_cambio', 409, { total, subtotal, envio: envio.costo });
  }

  const hash = createHash('sha256').update(JSON.stringify({
    items: [...d.items].sort((a, b) => a.productId.localeCompare(b.productId)),
    cliente: d.cliente, entrega: d.entrega, notas: d.notas, medio: d.medio,
  })).digest('hex');

  const { data, error: eRpc } = await supabase.rpc('create_order_transactional', {
    p_order: {
      customer_name: d.cliente.nombre, customer_email: d.cliente.email, customer_phone: d.cliente.telefono,
      customer_document: d.cliente.documento,
      delivery_method: d.entrega.metodo, shipping_address: d.entrega.direccion, shipping_city: d.entrega.ciudad,
      shipping_province: d.entrega.provincia, shipping_postal_code: d.entrega.codigoPostal,
      subtotal, discount: descuento, shipping_cost: envio.costo, total, payment_method: d.medio,
      notes: d.notas, idempotency_key: d.idempotencyKey, idempotency_payload_hash: hash,
    },
    p_items: lineas,
  });
  const fila = Array.isArray(data) ? data[0] : null;
  if (eRpc || !fila) { console.error('[create-order] rpc:', eRpc?.message); return err('error_interno', 500); }

  if (fila.status === 'payload_mismatch') return err('idempotencia_conflicto', 409);

  // Con transferencia no hay aviso de pago: los datos del banco salen al crear el pedido (una vez).
  if (d.medio === 'transferencia' && fila.status === 'created') {
    try { await notificarPedidoPorTransferencia({ supabase, orderId: fila.order_id }); }
    catch (e) { console.error('[create-order] correos:', e.message); }
  }

  return json({
    ok: true,
    orderId: fila.order_id,
    orderNumber: fila.order_number,
    total: Number(fila.total),
    token: firmarToken(fila.order_id, secreto),
    replay: fila.status === 'idempotent_replay',
  }, fila.status === 'created' ? 201 : 200);
}
