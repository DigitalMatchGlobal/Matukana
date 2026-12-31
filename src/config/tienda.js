// Reglas de negocio de la tienda de Matukana, TODAS en un solo lugar.
// Si Agus cambia algo (la tarifa de envío, el monto de envío gratis, la dirección), se
// cambia acá y nada más. Respuestas de Agus del 2026-11-04, ver docs/PLAN-TIENDA.md.

// Horario de atención de TODO el sitio. Agus (2026-11-10): "Estandarizar todo en ese horario por favor".
const HORARIO = 'Todos los días de 8 a 20 hs';

export const TIENDA = {
  // Los datos para transferir, el descuento y el correo de avisos NO van acá: se editan en /admin
  // → Ajustes (tabla store_settings).
  moneda: 'ARS',
  nombre: 'Matukana',
  url: 'https://vivematukana.com',

  // Número de WhatsApp del negocio (formato wa.me: 54 + 9 + área + número).
  whatsapp: '5493874833177',

  // Aparece en el resumen de la tarjeta del cliente. MercadoPago admite hasta 22 caracteres.
  descriptorTarjeta: 'MATUKANA',

  horario: { texto: HORARIO, abre: '08:00', cierra: '20:00' },

  // Retiro en el local: Agus lo SACÓ (2026-11-10: "Sí, sacamos la opción"). El código lo sigue
  // soportando —otros clientes lo van a querer—: acá se enciende o apaga. Con `false`, ni el
  // checkout lo ofrece ni el servidor lo acepta aunque alguien lo mande a mano.
  retiro: {
    habilitado: false,
    direccion: 'Ameghino 653 (Hotel Inkai, 2° piso), Salta',
    horarios: HORARIO,
  },

  // "En la ciudad únicamente. Lo entrego yo." Gratis, de lunes a viernes de 8 a 21 hs, el mismo día
  // o dentro de las 48 hs, previa coordinación con él y según disponibilidad.
  envioLocal: {
    provincia: 'Salta',
    ciudades: ['salta', 'salta capital', 'ciudad de salta'], // ya normalizadas (sin tildes ni mayúsculas)
  },

  // "Hasta 8 productos, 30 mil, ok. Y luego se reconfirma según el bulto."
  envioInterior: {
    tarifaPlana: 30000,
    // Hasta esta cantidad de UNIDADES la tarifa es plana. Más allá, el bulto cambia y el costo lo
    // confirma Agus por WhatsApp: NO se cobra online (no se puede cobrar un número que no se sabe).
    // ⚠ Supuesto: "8 productos" son 8 unidades, no 8 productos distintos. Falta confirmarlo.
    maxUnidadesTarifaPlana: 8,
    // Agus: "compras mayores a 300 mil, envío gratis". Vale para cualquier cantidad de unidades.
    // Supuesto: se aplica desde $300.000 inclusive (más simple de explicar).
    gratisDesde: 300000,
  },

  // Lo que el cliente ve sobre cuándo le llega. Palabras de Agus, sin prometer más.
  plazos: {
    despacho: 'Despachamos tu pedido entre 24 y 48 horas después de acreditado el pago.',
    entregaLocal: 'Entregamos en Salta el mismo día o dentro de las 48 hs, de lunes a viernes de 8 a 21 hs, previa coordinación con nosotros por WhatsApp y según disponibilidad.',
  },

  // Tope por pedido: evita pedidos absurdos o armados para abusar de la API.
  limites: { maxLineas: 20, maxCantidadPorLinea: 50, maxNotas: 500 },

  transportistas: ['Correo Argentino', 'Andreani'],
};
