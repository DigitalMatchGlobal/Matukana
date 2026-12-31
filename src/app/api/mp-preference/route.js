import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { verificarToken } from '@/lib/tienda/lookupToken';
import { crearPreferencia } from '@/lib/mp/cliente';
import { TIENDA } from '@/config/tienda';
import { MENSAJES as M } from '@/lib/tienda/mensajes';
import { limitar } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });
const err = (codigo, status) => json({ ok: false, error: codigo, message: M[codigo] }, status);

const limitado = (lim) => NextResponse.json({ ok: false, error: 'demasiados_intentos', message: M.demasiados_intentos }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(lim.restanteSeg || 60) } });

export async function POST(request) {
  const lim = await limitar('mp-preference', request);
  if (!lim.permitido) return limitado(lim);
  let body;
  try { body = await request.json(); } catch { return err('json_invalido', 400); }
  const { orderId, token } = body || {};

  const secreto = process.env.ORDER_LOOKUP_SECRET;
  const accessToken = process.env.MP_ACCESS_TOKEN;
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || '').replace(/\/$/, '');
  if (!secreto || !accessToken || !siteUrl) {
    console.error('[mp-preference] configuración incompleta', { secreto: !!secreto, accessToken: !!accessToken, siteUrl: !!siteUrl });
    return err('configuracion', 500);
  }

  // Sin el token que recibió quien creó el pedido, no se puede generar un link de pago.
  if (!UUID_RE.test(String(orderId || '')) || !verificarToken({ orderId, token, secret: secreto })) {
    return err('pedido_no_encontrado', 404);
  }

  let supabase;
  try { supabase = getSupabaseAdmin(); } catch (e) { console.error('[mp-preference]', e.message); return err('configuracion', 500); }

  const { data: pedido, error: eP } = await supabase
    .from('orders')
    .select('id, order_number, customer_name, customer_email, customer_phone, customer_document, shipping_cost, order_status, payment_status, payment_method')
    .eq('id', orderId)
    .maybeSingle();
  if (eP) { console.error('[mp-preference] pedido:', eP.message); return err('error_interno', 500); }
  if (!pedido) return err('pedido_no_encontrado', 404);

  // No se genera link de pago para un pedido que ya no corresponde pagar.
  if (pedido.payment_status === 'completed') return err('pedido_pagado', 409);
  if (pedido.payment_status === 'refunded' || pedido.order_status === 'cancelled') return err('pedido_cerrado', 409);

  if (pedido.payment_method === 'transferencia') return err('pedido_por_transferencia', 409);

  const { data: items, error: eI } = await supabase
    .from('order_items')
    .select('product_id, product_name, product_image_url, unit_price, quantity')
    .eq('order_id', orderId);
  if (eI || !items?.length) { console.error('[mp-preference] items:', eI?.message); return err('error_interno', 500); }

  const mpItems = items.map((i) => ({
    id: i.product_id || undefined,
    title: i.product_name,
    quantity: Number(i.quantity),
    unit_price: Number(i.unit_price),
    currency_id: TIENDA.moneda,
    ...(i.product_image_url ? { picture_url: i.product_image_url } : {}),
  }));
  // El envío viaja como un ítem más: funciona igual en todos los medios de pago.
  if (Number(pedido.shipping_cost) > 0) {
    mpItems.push({ title: 'Envío', quantity: 1, unit_price: Number(pedido.shipping_cost), currency_id: TIENDA.moneda });
  }

  // DNI o CUIT, si lo dejó: MercadoPago lo usa y evita pedírselo de nuevo.
  const doc = String(pedido.customer_document || '');
  const identification = doc ? { type: doc.length === 11 ? 'CUIT' : 'DNI', number: doc } : undefined;

  const volver = (estado) => `${siteUrl}/pedido?orderId=${pedido.id}&token=${token}&status=${estado}`;
  const preferencia = {
    items: mpItems,
    payer: {
      name: pedido.customer_name,
      email: pedido.customer_email,
      ...(pedido.customer_phone ? { phone: { number: String(pedido.customer_phone).replace(/\D/g, '') } } : {}),
      ...(identification ? { identification } : {}),
    },
    external_reference: pedido.id,
    notification_url: `${siteUrl}/api/mp-webhook`,
    back_urls: { success: volver('success'), pending: volver('pending'), failure: volver('failure') },
    auto_return: 'approved',
    statement_descriptor: TIENDA.descriptorTarjeta,
    metadata: { order_id: pedido.id, order_number: pedido.order_number },
  };

  let pref;
  try {
    pref = await crearPreferencia(accessToken, preferencia, `pref-${pedido.id}-${Date.now()}`);
  } catch (e) {
    console.error('[mp-preference] MercadoPago:', e.message, JSON.stringify(e.detalle || {}).slice(0, 300));
    return err('error_pago', 502);
  }

  await supabase.from('orders').update({ mp_preference_id: pref.id, mp_init_point: pref.init_point || null }).eq('id', pedido.id);

  // En pruebas con credenciales de test, MP indica el link de sandbox.
  const usarSandbox = process.env.MP_SANDBOX === 'true' && pref.sandbox_init_point;
  return json({ ok: true, initPoint: usarSandbox ? pref.sandbox_init_point : pref.init_point });
}
