// Cómo un estado de pago de MercadoPago se traduce al pedido, y qué avisos se ignoran.
//
// Diferencia deliberada con POV Store: allá un pago RECHAZADO cancelaba el pedido. Pero
// MercadoPago deja reintentar el pago con otra tarjeta sobre el mismo pedido (misma
// preferencia), y ese segundo intento llega como OTRO aviso. Si el rechazo cancelara el
// pedido, el pago que sí se aprueba después no encontraría a dónde ir. Acá un rechazo sólo
// marca el pago como fallido; el pedido sigue abierto hasta que se pague o se cancele a mano.

/** @returns {{ payment_status: string, order_status: string | null }} order_status null = no tocarlo */
export function mapearEstadoMp(mpStatus) {
  switch (mpStatus) {
    case 'approved':
      return { payment_status: 'completed', order_status: 'processing' };
    case 'refunded':
    case 'charged_back':
      return { payment_status: 'refunded', order_status: 'cancelled' };
    case 'rejected':
    case 'cancelled':
      return { payment_status: 'failed', order_status: null };
    default: // pending, in_process, authorized, in_mediation…
      return { payment_status: 'pending', order_status: null };
  }
}

/**
 * ¿Aplicar este aviso a un pedido que está en `actual`, o ignorarlo?
 * Los avisos llegan repetidos y desordenados; lo que cierra el circuito no puede retroceder.
 *  - pagado: sólo acepta que se reembolse. Un intento rechazado que llega tarde NO lo "despaga".
 *  - reembolsado: terminal.
 *  - fallido: acepta que un nuevo intento se apruebe (o se reembolse).
 */
export function decidirTransicion(actual, destino) {
  if (actual === destino) return 'igual';
  if (actual === 'refunded') return 'ignorar';
  if (actual === 'completed') return destino === 'refunded' ? 'aplicar' : 'ignorar';
  if (actual === 'failed') return destino === 'completed' || destino === 'refunded' ? 'aplicar' : 'ignorar';
  return 'aplicar'; // pending → cualquier cosa
}
