// Llamadas a la API de MercadoPago. MP_API_BASE existe para poder apuntar a un MercadoPago
// falso en las pruebas locales (scripts/mp-falso.mjs); en producción no se define.
const base = () => process.env.MP_API_BASE || 'https://api.mercadopago.com';

async function llamar(path, accessToken, opciones = {}) {
  const resp = await fetch(`${base()}${path}`, {
    ...opciones,
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json', ...(opciones.headers || {}) },
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(`MercadoPago ${path} → HTTP ${resp.status}`);
    err.status = resp.status;
    err.detalle = data;
    throw err;
  }
  return data;
}

export const crearPreferencia = (accessToken, preferencia, idempotencyKey) =>
  llamar('/checkout/preferences', accessToken, {
    method: 'POST',
    headers: { 'X-Idempotency-Key': idempotencyKey },
    body: JSON.stringify(preferencia),
  });

export const crearPago = (accessToken, pago, idempotencyKey) =>
  llamar('/v1/payments', accessToken, {
    method: 'POST',
    headers: { 'X-Idempotency-Key': idempotencyKey },
    body: JSON.stringify(pago),
  });

export const obtenerPago = (accessToken, paymentId) => llamar(`/v1/payments/${encodeURIComponent(paymentId)}`, accessToken);
