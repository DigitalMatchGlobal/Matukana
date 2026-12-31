// Qué le pasa al pedido cuando MercadoPago informa un pago. Lo usan los DOS caminos: el cobro
// con tarjeta dentro de la página (que se entera en el momento) y el aviso (webhook). Una sola
// regla, y la confirmación se avisa una sola vez aunque lleguen los dos.
import { mapearEstadoMp, decidirTransicion } from '@/lib/mp/estados';
import { notificarPagoConfirmado } from '@/lib/tienda/notificaciones';
import { TIENDA } from '@/config/tienda';

/** @returns {{ resultado: 'aplicado'|'igual'|'ignorado'|'monto_no_coincide'|'error_db', destino: string }} */
export async function aplicarPago({ supabase, pedido, pago, pagoId }) {
  const { payment_status: destino, order_status: estadoPedido } = mapearEstadoMp(pago.status);
  const accion = decidirTransicion(pedido.payment_status, destino);
  if (accion === 'igual') return { resultado: 'igual', destino };
  if (accion === 'ignorar') return { resultado: 'ignorado', destino };

  // Antes de dar un pedido por pagado, el monto cobrado tiene que ser el del pedido.
  if (destino === 'completed') {
    const cobrado = Number(pago.transaction_amount);
    const moneda = pago.currency_id || TIENDA.moneda;
    if (!Number.isFinite(cobrado) || Math.abs(cobrado - Number(pedido.total)) > 0.01 || moneda !== TIENDA.moneda) {
      console.error('[pago] el monto cobrado no coincide', JSON.stringify({ orderId: pedido.id, cobrado, esperado: Number(pedido.total), moneda }));
      await supabase.from('orders').update({
        payment_id: String(pagoId), mp_status: pago.status,
        mp_status_detail: `monto_no_coincide: cobrado ${cobrado} ${moneda}, esperado ${pedido.total}`,
      }).eq('id', pedido.id);
      return { resultado: 'monto_no_coincide', destino };
    }
  }

  const cambios = {
    payment_status: destino,
    payment_id: String(pagoId),
    mp_status: pago.status,
    mp_status_detail: pago.status_detail ?? null,
  };
  // El pedido pasa a "en preparación" sólo si seguía pendiente: un aviso repetido no debe
  // hacer retroceder uno que Agus ya marcó como enviado.
  if (estadoPedido === 'processing' && pedido.order_status === 'pending') cambios.order_status = 'processing';
  if (estadoPedido === 'cancelled') cambios.order_status = 'cancelled';
  if (destino === 'completed' && !pedido.paid_at) cambios.paid_at = new Date().toISOString();

  // Se actualiza sólo si nadie lo cambió desde que se leyó: si el otro camino llegó primero,
  // no vuelve ninguna fila y no se avisa dos veces.
  const { data, error } = await supabase.from('orders').update(cambios)
    .eq('id', pedido.id).eq('payment_status', pedido.payment_status).select('id');
  if (error) { console.error('[pago] no se pudo actualizar el pedido', pedido.id, error.message); return { resultado: 'error_db', destino }; }
  if (!data?.length) return { resultado: 'igual', destino };

  if (destino === 'completed') {
    try { await notificarPagoConfirmado({ supabase, orderId: pedido.id }); }
    catch (e) { console.error('[pago] falló el aviso de pago confirmado', pedido.id, e.message); } // nunca tumba el cobro
  }
  return { resultado: 'aplicado', destino };
}
