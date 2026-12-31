import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { verificarToken } from '@/lib/tienda/lookupToken';
import { crearPago } from '@/lib/mp/cliente';
import { mensajeRechazo } from '@/lib/mp/mensajesPago';
import { aplicarPago } from '@/lib/tienda/aplicarPago';
import { TIENDA } from '@/config/tienda';
import { MENSAJES as M } from '@/lib/tienda/mensajes';
import { limitar } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

// Cobro con tarjeta desde el formulario embebido (Card Payment Brick). El navegador manda la
// tarjeta ya convertida en un token de MercadoPago: los datos de la tarjeta no pasan por acá.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200, extra = {}) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store', ...extra } });
const err = (codigo, status, message) => json({ ok: false, error: codigo, message: message || M[codigo] }, status);
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

export async function POST(request) {
  const lim = await limitar('mp-process-payment', request);
  if (!lim.permitido) return json({ ok: false, error: 'demasiados_intentos', message: M.demasiados_intentos }, 429, { 'Retry-After': String(lim.restanteSeg || 60) });

  let body;
  try { body = await request.json(); } catch { return err('json_invalido', 400); }
  const { orderId, token } = body || {};

  const secreto = process.env.ORDER_LOOKUP_SECRET;
  const accessToken = process.env.MP_ACCESS_TOKEN;
  if (!secreto || !accessToken) { console.error('[mp-process-payment] configuración incompleta'); return err('configuracion', 500); }
  if (!UUID_RE.test(String(orderId || '')) || !verificarToken({ orderId, token, secret: secreto })) return err('pedido_no_encontrado', 404);

  const tarjeta = texto(body.cardToken, 200);
  const medio = texto(body.paymentMethodId, 40);
  const cuotas = Number(body.installments ?? 1);
  const email = texto(body.payer?.email, 200);
  if (!tarjeta || !medio || !Number.isInteger(cuotas) || cuotas < 1 || cuotas > 24) return err('error_pago', 400);

  let supabase;
  try { supabase = getSupabaseAdmin(); } catch (e) { console.error('[mp-process-payment]', e.message); return err('configuracion', 500); }

  const { data: pedido, error: eP } = await supabase
    .from('orders')
    .select('id, order_number, total, customer_email, payment_status, order_status, paid_at, mp_status, payment_method')
    .eq('id', orderId)
    .maybeSingle();
  if (eP) { console.error('[mp-process-payment] pedido:', eP.message); return err('error_interno', 500); }
  if (!pedido) return err('pedido_no_encontrado', 404);
  if (pedido.payment_status === 'completed') return err('pedido_pagado', 409);
  if (pedido.payment_status === 'refunded' || pedido.order_status === 'cancelled') return err('pedido_cerrado', 409);
  if (pedido.payment_method === 'transferencia') return err('pedido_por_transferencia', 409);
  // Un pago en revisión puede aprobarse después: cobrar otra vez sería cobrar dos veces.
  if (pedido.mp_status === 'in_process' || pedido.mp_status === 'authorized') {
    return err('pago_en_revision', 409, 'MercadoPago está revisando tu pago anterior. Esperá la respuesta antes de intentar de nuevo.');
  }

  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || '').replace(/\/$/, '');
  const tipoDoc = texto(body.payer?.identification?.type, 10);
  const numeroDoc = texto(body.payer?.identification?.number, 20);
  const cobro = {
    transaction_amount: Number(pedido.total), // el monto sale SIEMPRE de la base, nunca del navegador
    token: tarjeta,
    payment_method_id: medio,
    installments: cuotas,
    ...(body.issuerId ? { issuer_id: texto(body.issuerId, 20) } : {}),
    payer: {
      email: email || pedido.customer_email,
      ...(tipoDoc && numeroDoc ? { identification: { type: tipoDoc, number: numeroDoc } } : {}),
    },
    description: `Pedido ${pedido.order_number} - ${TIENDA.nombre}`,
    external_reference: pedido.id,
    statement_descriptor: TIENDA.descriptorTarjeta,
    metadata: { order_id: pedido.id, order_number: pedido.order_number },
    // MercadoPago rechaza un aviso a localhost.
    ...(siteUrl.startsWith('https://') ? { notification_url: `${siteUrl}/api/mp-webhook` } : {}),
  };

  let pago;
  try {
    const clave = createHash('sha256').update(`${pedido.id}:${tarjeta}`).digest('hex');
    pago = await crearPago(accessToken, cobro, clave);
  } catch (e) {
    console.error('[mp-process-payment] MercadoPago:', e.message, JSON.stringify(e.detalle || {}).slice(0, 300));
    return err('error_pago', 502);
  }

  const base = { orderId: pedido.id, orderNumber: pedido.order_number };
  const r = await aplicarPago({ supabase, pedido, pago, pagoId: pago.id });

  if (pago.status === 'approved') {
    // La plata ya se cobró: aunque la base falle, al cliente no se le dice "rechazado".
    // El aviso de MercadoPago vuelve a intentar actualizar el pedido.
    return json({ ok: true, status: r.resultado === 'aplicado' || r.resultado === 'igual' ? 'approved' : 'pending', ...base });
  }
  if (['pending', 'in_process', 'authorized'].includes(pago.status)) {
    // "pendiente" no cambia payment_status, así que se anota el estado de MP aparte.
    await supabase.from('orders').update({ payment_id: String(pago.id), mp_status: pago.status, mp_status_detail: pago.status_detail ?? null })
      .eq('id', pedido.id).neq('payment_status', 'completed');
    return json({ ok: true, status: 'pending', ...base });
  }
  return json({ ok: false, status: 'rejected', error: 'pago_rechazado', message: mensajeRechazo(pago.status_detail), ...base });
}
