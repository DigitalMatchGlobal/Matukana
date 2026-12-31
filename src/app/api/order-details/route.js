import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { verificarToken } from '@/lib/tienda/lookupToken';
import { MENSAJES as M } from '@/lib/tienda/mensajes';
import { limitar } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });

// Datos del pedido para la página /pedido. Se protege con el token que recibió quien lo creó:
// el id solo no alcanza. Sólo se devuelve lo que el propio cliente ya conoce; nada interno
// (notas del admin, claves de idempotencia, ids de MercadoPago).
const limitado = (lim) => NextResponse.json({ ok: false, error: 'demasiados_intentos', message: M.demasiados_intentos }, { status: 429, headers: { 'Cache-Control': 'no-store', 'Retry-After': String(lim.restanteSeg || 60) } });

export async function GET(request) {
  const lim = await limitar('order-details', request);
  if (!lim.permitido) return limitado(lim);
  const url = new URL(request.url);
  const orderId = url.searchParams.get('orderId');
  const token = url.searchParams.get('token');

  const secreto = process.env.ORDER_LOOKUP_SECRET;
  if (!secreto) return json({ ok: false, error: 'configuracion', message: M.configuracion }, 500);
  if (!UUID_RE.test(String(orderId || '')) || !verificarToken({ orderId, token, secret: secreto })) {
    return json({ ok: false, error: 'pedido_no_encontrado', message: M.pedido_no_encontrado }, 404);
  }

  let supabase;
  try { supabase = getSupabaseAdmin(); } catch { return json({ ok: false, error: 'configuracion', message: M.configuracion }, 500); }

  const { data: pedido, error } = await supabase
    .from('orders')
    .select(`order_number, customer_name, customer_email, delivery_method, shipping_address, shipping_city,
             shipping_province, subtotal, discount, shipping_cost, total, payment_method, order_status, payment_status, carrier,
             tracking_number, created_at, paid_at, order_items ( product_name, product_image_url, unit_price, quantity, total_price, kit_contents )`)
    .eq('id', orderId)
    .maybeSingle();
  if (error) { console.error('[order-details]', error.message); return json({ ok: false, error: 'error_interno', message: M.error_interno }, 500); }
  if (!pedido) return json({ ok: false, error: 'pedido_no_encontrado', message: M.pedido_no_encontrado }, 404);

  const { order_items, ...resto } = pedido;
  return json({ ok: true, pedido: { ...resto, items: order_items } });
}
