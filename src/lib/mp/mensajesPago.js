// Por qué se rechazó un pago, en palabras para el cliente (status_detail de MercadoPago).
const DETALLE = {
  cc_rejected_bad_filled_card_number: 'Revisá el número de la tarjeta.',
  cc_rejected_bad_filled_date: 'Revisá la fecha de vencimiento.',
  cc_rejected_bad_filled_security_code: 'Revisá el código de seguridad.',
  cc_rejected_bad_filled_other: 'Revisá los datos de la tarjeta.',
  cc_rejected_insufficient_amount: 'La tarjeta no tiene fondos suficientes.',
  cc_rejected_call_for_authorize: 'Tu banco pide que autorices el pago. Llamalos y volvé a intentar.',
  cc_rejected_card_disabled: 'La tarjeta está inhabilitada. Llamá a tu banco o usá otra.',
  cc_rejected_duplicated_payment: 'Ya hiciste un pago por este monto. Revisá tu resumen antes de reintentar.',
  cc_rejected_high_risk: 'No se pudo aprobar este pago. Probá con otra tarjeta o desde MercadoPago.',
  cc_rejected_max_attempts: 'Superaste los intentos con esta tarjeta. Usá otra.',
  cc_rejected_invalid_installments: 'Esa tarjeta no permite esa cantidad de cuotas.',
};

export const mensajeRechazo = (detalle) =>
  DETALLE[detalle] || 'La tarjeta fue rechazada. Probá con otra o pagá desde MercadoPago.';
