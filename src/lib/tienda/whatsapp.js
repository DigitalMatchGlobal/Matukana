import { TIENDA } from '@/config/tienda';

/**
 * Teléfono argentino escrito de cualquier forma → formato de WhatsApp (549 + área + número).
 * La gente lo escribe como "387 4123456", "0387 15-4123456", "+54 9 387 412-3456"... y para
 * wa.me hace falta siempre lo mismo: 54 + 9 + código de área (sin 0) + número (sin el 15).
 * Devuelve null si no se puede armar un número válido, en vez de mandar un link roto.
 */
export function normalizarTelefonoAR(texto) {
  let d = String(texto ?? '').replace(/\D/g, '');
  if (!d) return null;
  if (d.startsWith('00')) d = d.slice(2);
  if (d.startsWith('54')) {
    d = d.slice(2);
    if (d.startsWith('9')) d = d.slice(1);
  }
  d = d.replace(/^0/, '');
  // El "15" de celular que se escribe después del código de área (2, 3 o 4 dígitos).
  if (d.length === 12) {
    for (const a of [2, 3, 4]) {
      if (d.slice(a, a + 2) === '15') { d = d.slice(0, a) + d.slice(a + 2); break; }
    }
  }
  return d.length === 10 ? '549' + d : null;
}

export function linkWhatsApp(telefono, mensaje) {
  const n = normalizarTelefonoAR(telefono);
  return n ? 'https://wa.me/' + n + '?text=' + encodeURIComponent(mensaje) : null;
}

/** El mensaje que Agus le manda al cliente, según en qué punto está el pedido. */
export function mensajeParaCliente(p) {
  const nombre = String(p.customer_name || '').trim().split(/\s+/)[0] || '';
  const hola = nombre ? 'Hola ' + nombre + '!' : 'Hola!';
  const num = p.order_number;
  const pagado = p.payment_status === 'completed';

  if (p.order_status === 'cancelled' || p.payment_status === 'refunded') return hola + ' Te escribo por tu pedido ' + num + '.';
  if (!pagado && p.payment_method === 'transferencia') return hola + ' Recibimos tu pedido ' + num + ' por transferencia y todavía no vimos el pago. Si ya transferiste, mandame el comprobante.';
  if (!pagado) return hola + ' Vi que tu pedido ' + num + ' quedó sin pagar. Si necesitás ayuda para completarlo, escribime.';

  switch (p.order_status) {
    case 'ready':
      return p.delivery_method === 'pickup'
        ? hola + ' Tu pedido ' + num + ' ya está listo para retirar en ' + TIENDA.retiro.direccion + '. Horarios: ' + TIENDA.retiro.horarios + '.'
        : hola + ' Tu pedido ' + num + ' ya está listo y lo despachamos en breve.';
    case 'shipped':
      if (p.delivery_method === 'local_delivery') return hola + ' Tu pedido ' + num + ' va en camino a tu domicilio.';
      return hola + ' Despachamos tu pedido ' + num + (p.carrier ? ' con ' + p.carrier : '') + '.'
        + (p.tracking_number ? ' Número de seguimiento: ' + p.tracking_number + '.' : '');
    case 'completed':
      return hola + ' Tu pedido ' + num + ' figura como entregado. ¡Gracias por elegir Matukana!';
    default:
      return hola + ' Recibimos tu pago y ya estamos preparando tu pedido ' + num + '. Te aviso cuando esté listo.';
  }
}
