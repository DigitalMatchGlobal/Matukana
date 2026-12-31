import { describe, it, expect } from 'vitest';
import { createHmac } from 'node:crypto';
import { verificarFirmaMp } from '@/lib/mp/verifyWebhookSignature';

const SECRETO = 'clave-secreta-del-webhook';
const AHORA = 1_800_000_000_000;

// Arma una firma VÁLIDA, igual a como lo hace MercadoPago.
function firmar({ dataId, requestId, ts, secret = SECRETO }) {
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  const v1 = createHmac('sha256', secret).update(`id:${id};request-id:${requestId};ts:${ts};`).digest('hex');
  return `ts=${ts},v1=${v1}`;
}
const base = () => ({
  dataId: '123456789', requestId: 'req-abc', secret: SECRETO, nowMs: AHORA,
});
const tsOk = Math.floor(AHORA / 1000);

describe('verificarFirmaMp', () => {
  it('acepta una firma válida', () => {
    const p = base();
    expect(verificarFirmaMp({ ...p, signatureHeader: firmar({ ...p, ts: tsOk }), requestIdHeader: p.requestId })).toEqual({ ok: true });
  });

  it('rechaza si cambia el id del pago (alguien intenta reusar la firma para otro pago)', () => {
    const p = base();
    const h = firmar({ ...p, ts: tsOk });
    expect(verificarFirmaMp({ ...p, dataId: '999', signatureHeader: h, requestIdHeader: p.requestId })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rechaza una firma hecha con otro secreto (un aviso falso)', () => {
    const p = base();
    const h = firmar({ ...p, ts: tsOk, secret: 'secreto-del-atacante' });
    expect(verificarFirmaMp({ ...p, signatureHeader: h, requestIdHeader: p.requestId })).toEqual({ ok: false, reason: 'invalid' });
  });

  it('rechaza un aviso viejo: no se puede reenviar uno capturado', () => {
    const p = base();
    const viejo = tsOk - 6 * 60;
    expect(verificarFirmaMp({ ...p, signatureHeader: firmar({ ...p, ts: viejo }), requestIdHeader: p.requestId })).toEqual({ ok: false, reason: 'expired' });
  });

  it('rechaza un aviso con fecha del futuro', () => {
    const p = base();
    const futuro = tsOk + 6 * 60;
    expect(verificarFirmaMp({ ...p, signatureHeader: firmar({ ...p, ts: futuro }), requestIdHeader: p.requestId })).toEqual({ ok: false, reason: 'expired' });
  });

  it('tolera hasta 5 minutos de diferencia de reloj', () => {
    const p = base();
    const ts = tsOk - 4 * 60;
    expect(verificarFirmaMp({ ...p, signatureHeader: firmar({ ...p, ts }), requestIdHeader: p.requestId }).ok).toBe(true);
  });

  it('el id alfanumérico se normaliza a minúsculas, como hace MP', () => {
    const p = { ...base(), dataId: 'ABC123def' };
    expect(verificarFirmaMp({ ...p, signatureHeader: firmar({ ...p, ts: tsOk }), requestIdHeader: p.requestId }).ok).toBe(true);
  });

  it('cada dato faltante tiene su motivo', () => {
    const p = base();
    const h = firmar({ ...p, ts: tsOk });
    expect(verificarFirmaMp({ ...p, signatureHeader: null, requestIdHeader: 'r' }).reason).toBe('missing_signature');
    expect(verificarFirmaMp({ ...p, signatureHeader: h, requestIdHeader: null }).reason).toBe('missing_request_id');
    expect(verificarFirmaMp({ ...p, dataId: null, signatureHeader: h, requestIdHeader: 'r' }).reason).toBe('malformed_signature');
  });

  it('firmas mal formadas no explotan', () => {
    const p = base();
    for (const h of ['basura', 'ts=1', 'v1=abc', 'ts=noesnumero,v1=abc', ',,,', 'ts=,v1=']) {
      expect(verificarFirmaMp({ ...p, signatureHeader: h, requestIdHeader: 'r' }).ok).toBe(false);
    }
  });

  it('un v1 de largo distinto se rechaza sin lanzar', () => {
    const p = base();
    expect(verificarFirmaMp({ ...p, signatureHeader: `ts=${tsOk},v1=abc`, requestIdHeader: p.requestId })).toEqual({ ok: false, reason: 'invalid' });
  });
});
