import { createHmac, timingSafeEqual } from 'node:crypto';

// Verifica la firma que MercadoPago pone en cada aviso de pago (cabecera x-signature).
// Sin esto, cualquiera que conozca la URL del webhook podría mandar un "pago aprobado"
// falso y marcar un pedido como pagado sin pagar. Documentación de MP: "Notificaciones
// Webhooks → Validar origen de la notificación".

const CINCO_MINUTOS = 5 * 60 * 1000;

export function verificarFirmaMp({ signatureHeader, requestIdHeader, dataId, secret, nowMs, toleranceMs }) {
  const ahora = nowMs ?? Date.now();
  const tolerancia = toleranceMs ?? CINCO_MINUTOS;

  if (!signatureHeader) return { ok: false, reason: 'missing_signature' };
  if (!requestIdHeader) return { ok: false, reason: 'missing_request_id' };
  if (!dataId) return { ok: false, reason: 'malformed_signature' };

  const kv = new Map();
  for (const parte of signatureHeader.split(',')) {
    const t = parte.trim();
    const i = t.indexOf('=');
    if (i === -1) continue;
    kv.set(t.slice(0, i).trim(), t.slice(i + 1).trim());
  }
  const ts = kv.get('ts');
  const v1 = kv.get('v1');
  if (!ts || !v1) return { ok: false, reason: 'malformed_signature' };
  const tsNum = Number(ts);
  if (!Number.isFinite(tsNum)) return { ok: false, reason: 'malformed_signature' };

  // Un aviso viejo (o del futuro) se rechaza: evita que alguien reenvíe uno capturado.
  if (Math.abs(ahora - tsNum * 1000) > tolerancia) return { ok: false, reason: 'expired' };

  // MP arma el manifiesto con el id en minúsculas cuando es alfanumérico.
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const manifiesto = `id:${id};request-id:${requestIdHeader};ts:${ts};`;
  const esperado = createHmac('sha256', secret).update(manifiesto).digest('hex');

  if (esperado.length !== v1.length) return { ok: false, reason: 'invalid' };
  const igual = timingSafeEqual(Buffer.from(esperado, 'utf8'), Buffer.from(v1, 'utf8'));
  return igual ? { ok: true } : { ok: false, reason: 'invalid' };
}
