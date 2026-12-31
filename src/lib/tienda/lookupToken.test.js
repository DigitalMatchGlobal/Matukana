import { describe, it, expect } from 'vitest';
import { firmarToken, verificarToken } from '@/lib/tienda/lookupToken';

const ID = '3799f0fe-c228-49e6-8ba8-cf259bc24633';
const SECRETO = 'secreto-de-prueba';

describe('token de consulta de pedido', () => {
  it('el token firmado verifica', () => {
    expect(verificarToken({ orderId: ID, token: firmarToken(ID, SECRETO), secret: SECRETO })).toBe(true);
  });
  it('es determinístico y de 32 caracteres', () => {
    expect(firmarToken(ID, SECRETO)).toBe(firmarToken(ID, SECRETO));
    expect(firmarToken(ID, SECRETO)).toHaveLength(32);
  });
  it('un token de OTRO pedido no sirve', () => {
    const otro = firmarToken('00000000-0000-0000-0000-000000000000', SECRETO);
    expect(verificarToken({ orderId: ID, token: otro, secret: SECRETO })).toBe(false);
  });
  it('con otro secreto no verifica', () => {
    expect(verificarToken({ orderId: ID, token: firmarToken(ID, SECRETO), secret: 'otro' })).toBe(false);
  });
  it('faltantes o de largo distinto: false, sin lanzar', () => {
    expect(verificarToken({ orderId: ID, token: '', secret: SECRETO })).toBe(false);
    expect(verificarToken({ orderId: null, token: 'x', secret: SECRETO })).toBe(false);
    expect(verificarToken({ orderId: ID, token: 'corto', secret: SECRETO })).toBe(false);
    expect(verificarToken({ orderId: ID, token: firmarToken(ID, SECRETO), secret: undefined })).toBe(false);
  });
});
