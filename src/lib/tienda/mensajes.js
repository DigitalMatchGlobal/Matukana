// Mensajes de error de la API, en un solo lugar. Los códigos (las claves) son estables y los
// usa el front para decidir qué hacer; los textos son lo que ve el cliente.
import { TIENDA } from '@/config/tienda';

export const MENSAJES = {
  json_invalido: 'No pudimos leer tu pedido. Probá de nuevo.',
  validacion: 'Revisá los datos del pedido.',
  producto_no_disponible: (nombre) => nombre ? `"${nombre}" ya no está disponible. Sacalo del carrito para continuar.` : 'Uno de los productos ya no está disponible.',
  producto_sin_precio: 'Uno de los productos no se puede comprar por ahora. Escribinos por WhatsApp.',
  envio_local_solo_salta: 'El envío gratis es sólo para la ciudad de Salta. Elegí "Envío a domicilio" para otras localidades.',
  metodo_invalido: 'Elegí cómo querés recibir tu pedido.',
  envio_a_cotizar: 'Para más de ' + TIENDA.envioInterior.maxUnidadesTarifaPlana + ' productos el envío al interior se cotiza según el bulto. Escribinos por WhatsApp y te pasamos el costo.',
  retiro_no_disponible: 'Por ahora no hacemos retiro en el local. Elegí envío.',
  precio_cambio: 'El precio de algún producto cambió. Actualizamos el total, revisalo y confirmá de nuevo.',
  idempotencia_conflicto: 'Este intento de compra ya se había iniciado con otros datos. Probá de nuevo.',
  pedido_no_encontrado: 'No encontramos ese pedido.',
  pedido_pagado: 'Este pedido ya está pagado.',
  pedido_cerrado: 'Este pedido ya no se puede pagar.',
  transferencia_no_disponible: 'El pago por transferencia no está disponible. Elegí otro medio.',
  pedido_por_transferencia: 'Este pedido se paga por transferencia. Si querés cambiar el medio, escribinos.',
  error_pago: 'No pudimos iniciar el pago. Probá de nuevo en un momento.',
  demasiados_intentos: 'Hiciste muchos intentos seguidos. Esperá unos minutos y probá de nuevo.',
  error_interno: 'Algo falló de nuestro lado. Probá de nuevo en un momento.',
  configuracion: 'La tienda no está configurada todavía.',
};
