// Qué correos salen de la tienda y cuándo. Sólo servidor. Nunca lanza.
//   · pago acreditado → confirmación al comprador + aviso de venta al correo de /admin → Ajustes
//   · pedido marcado como enviado → aviso al comprador con el seguimiento
import { enviarCorreo } from '@/lib/email/resend';
import { pagoConfirmado, pedidoEnviado, ventaNueva, transferenciaPendiente, arrepentimientoRecibido, arrepentimientoNuevo } from '@/lib/email/plantillas';
import { firmarToken } from '@/lib/tienda/lookupToken';
import { leerTransferencia, leerCorreoAvisos } from '@/lib/tienda/ajustes';

const sitio = () => (process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || '').replace(/\/$/, '');

// Sin secreto o sin URL, el correo sale sin botón: mejor eso que un enlace roto.
const linkPedido = (orderId) => {
  const secret = process.env.ORDER_LOOKUP_SECRET;
  if (!secret || !sitio()) return null;
  return `${sitio()}/pedido?orderId=${orderId}&token=${firmarToken(orderId, secret)}`;
};

export async function leerPedido(supabase, orderId) {
  const { data, error } = await supabase
    .from('orders')
    .select(`id, order_number, customer_name, customer_email, customer_phone, delivery_method, shipping_address,
             shipping_city, shipping_province, shipping_postal_code, discount, shipping_cost, total, notes, order_status,
             payment_status, carrier, tracking_number, order_items ( product_name, quantity, total_price, kit_contents )`)
    .eq('id', orderId)
    .maybeSingle();
  if (error) console.error('[correo] no se pudo leer el pedido', orderId, error.message);
  return data ? { ...data, items: data.order_items || [] } : null;
}

export async function notificarPagoConfirmado({ supabase, orderId }) {
  const pedido = await leerPedido(supabase, orderId);
  if (!pedido) return;
  const avisos = await leerCorreoAvisos(supabase);
  await Promise.all([
    enviarCorreo({ para: pedido.customer_email, ...pagoConfirmado(pedido, linkPedido(orderId)) }),
    avisos
      ? enviarCorreo({ para: avisos, responderA: pedido.customer_email, ...ventaNueva(pedido, sitio() && `${sitio()}/admin`) })
      : console.warn('[correo] sin correo de avisos en Ajustes: nadie recibe el aviso de venta'),
  ]);
}

export async function notificarPedidoPorTransferencia({ supabase, orderId }) {
  const pedido = await leerPedido(supabase, orderId);
  if (!pedido) return;
  const avisos = await leerCorreoAvisos(supabase);
  const transferencia = await leerTransferencia(supabase);
  await Promise.all([
    enviarCorreo({ para: pedido.customer_email, ...transferenciaPendiente(pedido, linkPedido(orderId), transferencia) }),
    avisos
      ? enviarCorreo({ para: avisos, responderA: pedido.customer_email, ...ventaNueva(pedido, sitio() && `${sitio()}/admin`, { esperaTransferencia: true }) })
      : console.warn('[correo] sin correo de avisos en Ajustes: nadie recibe el aviso de venta'),
  ]);
}

export async function notificarTransferenciaRecibida({ supabase, orderId }) {
  const pedido = await leerPedido(supabase, orderId);
  if (!pedido) return { enviado: false };
  return enviarCorreo({ para: pedido.customer_email, ...pagoConfirmado(pedido, linkPedido(orderId)) });
}

export async function notificarEnvio({ pedido }) {
  return enviarCorreo({ para: pedido.customer_email, ...pedidoEnviado(pedido, linkPedido(pedido.id)) });
}

export async function notificarArrepentimiento({ supabase, solicitud }) {
  const avisos = await leerCorreoAvisos(supabase);
  await Promise.all([
    enviarCorreo({ para: solicitud.email, ...arrepentimientoRecibido(solicitud) }),
    ...(avisos ? [enviarCorreo({ para: avisos, responderA: solicitud.email, ...arrepentimientoNuevo(solicitud) })] : []),
  ]);
}
