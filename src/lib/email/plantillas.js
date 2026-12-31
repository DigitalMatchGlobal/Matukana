// Correos de la tienda (HTML + texto). HTML conservador a propósito: tablas y estilos en línea,
// porque los clientes de correo no entienden CSS moderno.
import { formatARS } from '@/lib/tienda/dinero';
import { contenidoEnTexto } from '@/lib/tienda/kits';
import { TIENDA } from '@/config/tienda';

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const primerNombre = (n) => String(n || '').trim().split(/\s+/)[0] || '';

// Encabezado animado (la flor del cactus florece). Se sirve desde el sitio; el nombre lleva versión
// porque se cachea un año: para cambiarlo, generar v2 con scripts/correo-gif.mjs.
export const IMAGEN_ENCABEZADO = `${TIENDA.url}/email/matukana-flor-v1.gif`;

// Colores del logo.
const C = { verde: '#2f4a1c', hoja: '#6d8f2b', flor: '#d9481c', sol: '#f4a62a', crema: '#f4f1e6', borde: '#e6e1cf', texto: '#3f3d36', suave: '#7c786b' };
const SERIF = "Georgia,'Times New Roman',serif";

// Avance del pedido: `hechos` = cuántos pasos ya están cumplidos.
const pasos = (hechos, nombres = ['Pedido recibido', 'Pago confirmado', 'En camino']) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px"><tr>${nombres.map((n, i) => {
    const ok = i < hechos;
    return `<td width="33%" align="center" valign="top" style="border-top:4px solid ${ok ? C.hoja : C.borde};padding-top:8px;font-size:12px;color:${ok ? C.verde : C.suave};font-weight:${ok ? 'bold' : 'normal'}">${ok ? '&#10003; ' : ''}${n}</td>`;
  }).join('')}</tr></table>`;

const envoltura = ({ titulo, cuerpo, boton, avance = '', resumen = '' }) => `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;background:${C.crema};font-family:Arial,Helvetica,sans-serif;color:${C.texto}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(resumen)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.crema}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid ${C.borde};border-radius:18px;overflow:hidden">
<tr><td align="center" bgcolor="${C.verde}" style="background:${C.verde};font-size:0;line-height:0"><img src="${IMAGEN_ENCABEZADO}" width="560" alt="Matukana" style="display:block;width:100%;max-width:560px;height:auto;border:0;font-family:${SERIF};font-size:28px;line-height:80px;color:#f4f1e6"></td></tr>
<tr><td style="padding:24px 28px 26px">
<h1 style="margin:0 0 18px;text-align:center;font-family:${SERIF};font-size:25px;line-height:1.25;color:${C.verde}">${esc(titulo)}</h1>
${avance}
${cuerpo}
${boton ? `<p style="margin:26px 0 4px;text-align:center"><a href="${esc(boton.href)}" style="display:inline-block;background:${C.verde};color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:999px;font-weight:bold;font-size:15px">${esc(boton.texto)}</a></p>` : ''}
</td></tr>
<tr><td align="center" bgcolor="${C.verde}" style="background:${C.verde};padding:20px 24px;font-size:13px;line-height:1.7;color:#e9efd9">
<a href="https://wa.me/${TIENDA.whatsapp}" style="color:#ffffff;font-weight:bold;text-decoration:none">Escribinos por WhatsApp</a><br>
${esc(TIENDA.horario.texto)} &middot; Salta, Argentina<br>
<a href="${TIENDA.url}" style="color:#e9efd9">vivematukana.com</a> &middot; <a href="${TIENDA.url}/arrepentimiento" style="color:#e9efd9">Botón de arrepentimiento</a>
</td></tr></table></td></tr></table></body></html>`;

const p = (t) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.6">${esc(t)}</p>`;
const caja = (contenido) => `<div style="background:${C.crema};border-radius:14px;padding:14px 18px;margin:0 0 18px">${contenido}</div>`;
const dato = (etiqueta, valor, grande) => `<p style="margin:0 0 8px"><span style="display:block;font-size:11px;letter-spacing:.1em;text-transform:uppercase;color:${C.suave}">${esc(etiqueta)}</span><span style="font-size:${grande ? '22px' : '15px'};font-weight:bold;color:${grande ? C.flor : C.texto};word-break:break-all">${esc(valor)}</span></p>`;

const nombreItem = (i) => (i.kit_contents?.length ? `${i.product_name} (${contenidoEnTexto(i.kit_contents)})` : i.product_name);

const tablaItems = (pedido) => {
  const fila = (a, b, fuerte) => `<tr><td style="padding:10px 0;border-top:1px solid ${C.borde};font-size:14px${fuerte ? ';font-weight:bold' : ''}">${esc(a)}</td><td align="right" style="padding:10px 0;border-top:1px solid ${C.borde};font-size:14px${fuerte ? ';font-weight:bold' : ''}">${esc(b)}</td></tr>`;
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${pedido.items.map((i) => fila(`${i.quantity} × ${nombreItem(i)}`, formatARS(i.total_price))).join('')}${Number(pedido.discount) > 0 ? fila('Descuento por transferencia', '-' + formatARS(pedido.discount)) : ''}${fila('Envío', Number(pedido.shipping_cost) > 0 ? formatARS(pedido.shipping_cost) : 'Gratis')}${fila('Total', formatARS(pedido.total), true)}</table>`;
};
const textoItems = (pedido) => [
  ...pedido.items.map((i) => `${i.quantity} x ${nombreItem(i)}: ${formatARS(i.total_price)}`),
  ...(Number(pedido.discount) > 0 ? [`Descuento por transferencia: -${formatARS(pedido.discount)}`] : []),
  `Envío: ${Number(pedido.shipping_cost) > 0 ? formatARS(pedido.shipping_cost) : 'Gratis'}`,
  `Total: ${formatARS(pedido.total)}`,
].join('\n');

const direccion = (o) => (o.delivery_method === 'pickup'
  ? 'Retira en el local'
  : [o.shipping_address, o.shipping_city, o.shipping_province, o.shipping_postal_code].filter(Boolean).join(', '));

const plazo = (o) => (o.delivery_method === 'local_delivery' ? TIENDA.plazos.entregaLocal : TIENDA.plazos.despacho);

export function pagoConfirmado(pedido, linkPedido) {
  const asunto = `Recibimos tu pago · Pedido ${pedido.order_number}`;
  const saludo = `Hola ${primerNombre(pedido.customer_name)}, tu pago se acreditó y ya estamos preparando tu pedido ${pedido.order_number}.`;
  return {
    asunto,
    html: envoltura({ titulo: '¡Gracias por tu compra!', resumen: saludo, avance: pasos(2), cuerpo: p(saludo) + tablaItems(pedido) + '<br>' + caja(p(plazo(pedido))), boton: linkPedido && { href: linkPedido, texto: 'Ver mi pedido' } }),
    texto: [saludo, '', textoItems(pedido), '', plazo(pedido), linkPedido ? `\nVer mi pedido: ${linkPedido}` : ''].join('\n'),
  };
}

export function pedidoEnviado(pedido, linkPedido) {
  const enCiudad = pedido.delivery_method === 'local_delivery';
  const asunto = `${enCiudad ? 'Tu pedido va en camino' : 'Despachamos tu pedido'} · ${pedido.order_number}`;
  const lineas = [
    `Hola ${primerNombre(pedido.customer_name)}, ${enCiudad ? 'tu pedido va en camino' : 'ya despachamos tu pedido'} ${pedido.order_number}.`,
    ...(pedido.carrier ? [`Transportista: ${pedido.carrier}`] : []),
    ...(pedido.tracking_number ? [`Número de seguimiento: ${pedido.tracking_number}`] : []),
  ];
  return {
    asunto,
    html: envoltura({
      titulo: enCiudad ? '¡Tu pedido va en camino!' : '¡Tu pedido ya salió!', resumen: lineas[0], avance: pasos(3),
      cuerpo: p(lineas[0]) + (pedido.tracking_number || pedido.carrier
        ? caja((pedido.carrier ? dato('Transportista', pedido.carrier) : '') + (pedido.tracking_number ? dato('Número de seguimiento', pedido.tracking_number, true) : ''))
        : ''), boton: linkPedido && { href: linkPedido, texto: 'Ver mi pedido' } }),
    texto: [...lineas, linkPedido ? `\nVer mi pedido: ${linkPedido}` : ''].join('\n'),
  };
}

export function transferenciaPendiente(pedido, linkPedido, t) {
  const asunto = `Datos para transferir · Pedido ${pedido.order_number}`;
  const saludo = `Hola ${primerNombre(pedido.customer_name)}, anotamos tu pedido ${pedido.order_number}. Para completarlo, transferí ${formatARS(pedido.total)}.`;
  const datos = [`Alias: ${t.alias}`, ...(t.cbu ? [`CBU/CVU: ${t.cbu}`] : []), `Titular: ${t.titular}`, ...(t.banco ? [`Banco: ${t.banco}`] : [])];
  const despues = 'Después mandanos el comprobante por WhatsApp. Preparamos tu pedido cuando veamos la transferencia.';
  return {
    asunto,
    html: envoltura({
      titulo: 'Falta un pasito: la transferencia', resumen: saludo, avance: pasos(1),
      cuerpo: p(saludo)
        + caja(dato('Total a transferir', formatARS(pedido.total), true) + dato('Alias', t.alias, true) + (t.cbu ? dato('CBU / CVU', t.cbu) : '') + dato('Titular', t.titular) + (t.banco ? dato('Banco', t.banco) : ''))
        + p(despues) + tablaItems(pedido), boton: linkPedido && { href: linkPedido, texto: 'Ver mi pedido' } }),
    texto: [saludo, '', ...datos, '', despues, '', textoItems(pedido), linkPedido ? `\nVer mi pedido: ${linkPedido}` : ''].join('\n'),
  };
}

export function arrepentimientoRecibido(s) {
  const lineas = [`Hola ${primerNombre(s.name)}, recibimos tu solicitud de arrepentimiento.`, `Código de gestión: ${s.code}`, ...(s.order_number ? [`Pedido: ${s.order_number}`] : []), 'Te vamos a contactar para coordinar la devolución y el reintegro.'];
  return { asunto: `Arrepentimiento recibido · ${s.code}`, html: envoltura({ titulo: 'Recibimos tu solicitud', cuerpo: lineas.map(p).join('') }), texto: lineas.join('\n') };
}

export function arrepentimientoNuevo(s) {
  const lineas = [`Código: ${s.code}`, `Cliente: ${s.name}`, `Correo: ${s.email}`, `Pedido: ${s.order_number || '—'}`, ...(s.message ? [`Comentario: ${s.message}`] : []), 'Está en el panel, arriba de los pedidos.'];
  return { asunto: `Arrepentimiento de compra · ${s.code}`, html: envoltura({ titulo: 'Pidieron arrepentirse de una compra', cuerpo: lineas.map(p).join('') }), texto: lineas.join('\n') };
}

/** Aviso de venta para Agus. */
export function ventaNueva(pedido, linkPanel, { esperaTransferencia = false } = {}) {
  const asunto = `${esperaTransferencia ? 'Pedido por transferencia' : 'Venta nueva'}: ${formatARS(pedido.total)} · ${pedido.order_number}`;
  const datos = [
    ...(esperaTransferencia ? ['Todavía NO está pagado: revisá tu banco y, cuando llegue, confirmalo en el panel.'] : []),
    `Cliente: ${pedido.customer_name}`,
    `Teléfono: ${pedido.customer_phone || '—'}`,
    `Correo: ${pedido.customer_email}`,
    `Entrega: ${direccion(pedido)}`,
    ...(pedido.notes ? [`Comentario: ${pedido.notes}`] : []),
  ];
  return {
    asunto,
    html: envoltura({ titulo: esperaTransferencia ? 'Falta que llegue la transferencia' : 'Entró una venta', resumen: `${pedido.customer_name} · ${formatARS(pedido.total)}`, cuerpo: caja(datos.map(p).join('')) + tablaItems(pedido), boton: linkPanel && { href: linkPanel, texto: 'Abrir el panel' } }),
    texto: [...datos, '', textoItems(pedido), linkPanel ? `\nPanel: ${linkPanel}` : ''].join('\n'),
  };
}
