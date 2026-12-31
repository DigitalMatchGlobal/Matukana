import { createHmac, timingSafeEqual } from 'node:crypto';

// Quien creó el pedido recibe este token junto con el id. Sin él no se puede ver el pedido ni
// regenerar su link de pago: el id solo (un uuid) alcanza para que sea imposible de adivinar,
// pero no debería ser una llave. Es un HMAC del id con un secreto del servidor.
const LARGO = 32;

export const firmarToken = (orderId, secret) =>
  createHmac('sha256', secret).update(orderId).digest('hex').slice(0, LARGO);

export function verificarToken({ orderId, token, secret }) {
  if (!orderId || !token || !secret) return false;
  const esperado = firmarToken(orderId, secret);
  if (esperado.length !== String(token).length) return false;
  return timingSafeEqual(Buffer.from(esperado, 'utf8'), Buffer.from(String(token), 'utf8'));
}
