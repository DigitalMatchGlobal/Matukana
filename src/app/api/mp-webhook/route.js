import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { verificarFirmaMp } from '@/lib/mp/verifyWebhookSignature';
import { obtenerPago } from '@/lib/mp/cliente';
import { aplicarPago } from '@/lib/tienda/aplicarPago';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status });
const log = (nivel, msg, extra = {}) => console[nivel](`[mp-webhook] ${msg}`, JSON.stringify(extra));

// Convención de respuestas, porque MercadoPago REINTENTA durante horas ante un 5xx:
//   · 200 cuando reintentar no arregla nada (aviso ajeno, pedido inexistente, monto que no cierra)
//   · 401 firma inválida
//   · 500 sólo cuando el problema es nuestro y transitorio (base caída), para que reintente
export async function POST(request) {
  const accessToken = process.env.MP_ACCESS_TOKEN;
  const secretoWebhook = process.env.MP_WEBHOOK_SECRET;
  if (!accessToken || !secretoWebhook) { log('error', 'configuración incompleta'); return json({ ok: false, error: 'configuracion' }, 500); }

  const url = new URL(request.url);
  const dataId = url.searchParams.get('data.id') || url.searchParams.get('id');

  const firma = verificarFirmaMp({
    signatureHeader: request.headers.get('x-signature'),
    requestIdHeader: request.headers.get('x-request-id'),
    dataId,
    secret: secretoWebhook,
  });
  if (!firma.ok) { log('warn', 'firma rechazada', { motivo: firma.reason }); return json({ ok: false, error: 'firma_invalida', motivo: firma.reason }, 401); }

  // MercadoPago manda también avisos que no son de pago (merchant_order…). Consultarlos como si
  // fueran un pago daría 404 → 500 → reintentos sin fin.
  const tipo = url.searchParams.get('type') || url.searchParams.get('topic');
  if (tipo && tipo !== 'payment') return json({ ok: true, ignorado: 'no_es_pago', tipo });

  let pago;
  try {
    pago = await obtenerPago(accessToken, dataId);
  } catch (e) {
    // 123456 es el id fijo del "Simular notificación" del panel de MP: no existe de verdad.
    if (e.status === 404 && dataId === '123456') return json({ ok: true, ignorado: 'notificacion_de_prueba' });
    log('error', 'no se pudo consultar el pago', { pagoId: dataId, status: e.status });
    return json({ ok: false, error: 'consulta_pago_fallida' }, 500);
  }

  const orderId = pago.external_reference || pago.metadata?.order_id;
  if (!UUID_RE.test(String(orderId || ''))) { log('warn', 'pago sin pedido asociado', { pagoId: dataId }); return json({ ok: true, ignorado: 'sin_pedido' }); }

  let supabase;
  try { supabase = getSupabaseAdmin(); } catch (e) { log('error', e.message); return json({ ok: false, error: 'configuracion' }, 500); }

  const { data: pedido, error: eGet } = await supabase
    .from('orders')
    .select('id, order_number, total, payment_status, order_status, paid_at')
    .eq('id', orderId)
    .maybeSingle();
  if (eGet) { log('error', 'no se pudo leer el pedido', { orderId, msg: eGet.message }); return json({ ok: false, error: 'db' }, 500); }
  if (!pedido) { log('warn', 'pedido inexistente', { orderId, pagoId: dataId }); return json({ ok: true, ignorado: 'pedido_inexistente' }); }

  const { resultado, destino } = await aplicarPago({ supabase, pedido, pago, pagoId: dataId });
  if (resultado === 'igual') return json({ ok: true, no_op: true, motivo: 'mismo_estado' });
  if (resultado === 'monto_no_coincide') return json({ ok: true, ignorado: 'monto_no_coincide' });
  if (resultado === 'error_db') return json({ ok: false, error: 'db' }, 500);
  if (resultado === 'ignorado') {
    log('warn', 'aviso ignorado: no corresponde la transición', { orderId, de: pedido.payment_status, a: destino, pagoId: dataId });
    return json({ ok: true, ignorado: 'transicion_no_valida' });
  }

  return json({ ok: true, pedido: pedido.order_number, payment_status: destino });
}
