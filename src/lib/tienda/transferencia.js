// El descuento se calcula sobre los productos, en pesos enteros, y sólo si el pedido llega al mínimo
// de unidades. Lo usan la pantalla y el servidor: por eso ven el mismo total.
export const descuentoTransferencia = (subtotal, unidades, { descuentoPct, descuentoMinUnidades = 1 }) =>
  unidades >= descuentoMinUnidades ? Math.round((Number(subtotal) || 0) * (descuentoPct || 0) / 100) : 0;
