// Números de venta para el panel. Función pura: recibe los pedidos ya cargados.
// Cuenta como venta un pedido PAGADO y no cancelado; el mes es el de la fecha de pago en Argentina.

const mesArgentina = (fecha) => new Date(new Date(fecha).getTime() - 3 * 3600_000).toISOString().slice(0, 7);

const mesAnterior = (mes) => {
  const [a, m] = mes.split('-').map(Number);
  return new Date(Date.UTC(a, m - 2, 1)).toISOString().slice(0, 7);
};

const esVenta = (o) => o.payment_status === 'completed' && o.order_status !== 'cancelled';

export function resumenVentas(pedidos, ahora = new Date()) {
  const mes = mesArgentina(ahora);
  const delMes = (m) => pedidos.filter((o) => esVenta(o) && mesArgentina(o.paid_at || o.created_at) === m);
  const suma = (lista, campo) => lista.reduce((t, o) => t + Number(o[campo] || 0), 0);

  const actuales = delMes(mes);
  const anteriores = delMes(mesAnterior(mes));

  const unidades = new Map();
  for (const o of actuales) {
    for (const i of o.order_items || []) unidades.set(i.product_name, (unidades.get(i.product_name) || 0) + Number(i.quantity));
  }
  const masVendidos = [...unidades].map(([nombre, cantidad]) => ({ nombre, cantidad }))
    .sort((a, b) => b.cantidad - a.cantidad || a.nombre.localeCompare(b.nombre, 'es')).slice(0, 3);

  const sinPagar = pedidos.filter((o) => ['pending', 'failed'].includes(o.payment_status) && o.order_status !== 'cancelled');

  return {
    productos: suma(actuales, 'subtotal') - suma(actuales, 'discount'),
    envios: suma(actuales, 'shipping_cost'),
    pedidos: actuales.length,
    mesAnterior: { productos: suma(anteriores, 'subtotal') - suma(anteriores, 'discount'), pedidos: anteriores.length },
    sinPagar: { pedidos: sinPagar.length, total: suma(sinPagar, 'total') },
    masVendidos,
  };
}
