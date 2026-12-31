import { NextResponse } from 'next/server';
import { sesionAdmin } from '@/lib/adminAuth.server';
import { notificarTransferenciaRecibida } from '@/lib/tienda/notificaciones';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });

// Agus vio la plata en su banco: el pedido pasa a pagado. El navegador no puede tocar el estado
// del pago (la base sólo le deja cambiar el seguimiento), así que se hace acá y sólo para
// pedidos por transferencia.
export async function POST(request) {
  const { supabase, error, status } = await sesionAdmin(request);
  if (error) return json({ ok: false, error }, status);

  const { orderId } = await request.json().catch(() => ({}));
  if (!UUID_RE.test(String(orderId || ''))) return json({ ok: false, error: 'pedido_no_encontrado' }, 404);

  const { data, error: eUp } = await supabase.from('orders')
    .update({ payment_status: 'completed', order_status: 'processing', paid_at: new Date().toISOString() })
    .eq('id', orderId).eq('payment_method', 'transferencia').eq('payment_status', 'pending').eq('order_status', 'pending')
    .select('id');
  if (eUp) { console.error('[confirmar-transferencia]', eUp.message); return json({ ok: false, error: 'db' }, 500); }
  if (!data.length) return json({ ok: false, error: 'no_corresponde' }, 409);

  const r = await notificarTransferenciaRecibida({ supabase, orderId }).catch(() => null);
  return json({ ok: true, correo: Boolean(r?.enviado) });
}
