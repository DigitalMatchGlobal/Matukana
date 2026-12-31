import { NextResponse } from 'next/server';
import { sesionAdmin } from '@/lib/adminAuth.server';
import { leerPedido, notificarEnvio } from '@/lib/tienda/notificaciones';

export const dynamic = 'force-dynamic';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });

// El panel llama acá al marcar un pedido como enviado.
export async function POST(request) {
  const { supabase, error, status } = await sesionAdmin(request);
  if (error) return json({ ok: false, error }, status);

  const { orderId } = await request.json().catch(() => ({}));
  if (!UUID_RE.test(String(orderId || ''))) return json({ ok: false, error: 'pedido_no_encontrado' }, 404);
  const pedido = await leerPedido(supabase, orderId);
  if (!pedido) return json({ ok: false, error: 'pedido_no_encontrado' }, 404);
  if (pedido.order_status !== 'shipped' || pedido.payment_status !== 'completed') return json({ ok: false, error: 'no_corresponde' }, 409);

  const r = await notificarEnvio({ pedido });
  return json({ ok: true, enviado: r.enviado });
}
