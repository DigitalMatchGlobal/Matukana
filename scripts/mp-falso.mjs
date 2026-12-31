// MercadoPago FALSO, solo para desarrollo local. Permite probar la tienda de punta a punta
// sin las credenciales reales de Agus: recibe preferencias, muestra una pagina de pago con
// botones y le avisa al webhook con una firma HMAC VALIDA, igual que el MercadoPago real.
//
//   npm run dev:local         -> lo levanta solo (puerto 4555)
//   node scripts/mp-falso.mjs -> o a mano
//
// Esto NO prueba la integracion real: las credenciales de test de MP y un webhook publico
// (con tunel) siguen haciendo falta antes de ir a produccion. Prueba NUESTRO codigo.
import http from 'node:http';
import { createHmac, randomUUID } from 'node:crypto';

const SIGNO = String.fromCharCode(36);
const peso = (n) => SIGNO + Number(n).toLocaleString('es-AR');

export function iniciarMpFalso({ port = 4555, token = 'TEST-local', secreto = 'local-webhook-secret' } = {}) {
  const prefs = new Map();
  const pagos = new Map();
  const correos = [];
  let proximoPago = 1000000;

  const firmar = (dataId) => {
    const ts = Math.floor(Date.now() / 1000);
    const requestId = randomUUID();
    const id = /^[a-z0-9]+$/i.test(String(dataId)) ? String(dataId).toLowerCase() : String(dataId);
    const v1 = createHmac('sha256', secreto).update('id:' + id + ';request-id:' + requestId + ';ts:' + ts + ';').digest('hex');
    return { 'x-signature': 'ts=' + ts + ',v1=' + v1, 'x-request-id': requestId };
  };

  async function avisar(notificationUrl, pagoId) {
    const r = await fetch(notificationUrl + '?data.id=' + pagoId + '&type=payment', {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...firmar(pagoId) },
      body: JSON.stringify({ action: 'payment.updated', type: 'payment', data: { id: String(pagoId) } }),
    });
    return { status: r.status, cuerpo: await r.json().catch(() => ({})) };
  }

  function crearPago({ pref, estado, monto, moneda = 'ARS', externalReference }) {
    const id = String(proximoPago++);
    const detalle = estado === 'approved' ? 'accredited' : estado === 'rejected' ? 'cc_rejected_other_reason' : 'pending_waiting_payment';
    const pago = {
      id,
      status: estado,
      status_detail: detalle,
      external_reference: externalReference ?? pref?.external_reference,
      transaction_amount: monto ?? pref?.total,
      currency_id: moneda,
    };
    pagos.set(id, pago);
    return pago;
  }

  const leer = (req) => new Promise((ok) => { let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => { try { ok(JSON.parse(b || '{}')); } catch { ok({}); } }); });
  const jsonRes = (res, status, cuerpo) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(cuerpo)); };
  const autorizado = (req) => req.headers.authorization === 'Bearer ' + token;
  const boton = (id, color, texto, accion) =>
    '<form method=post action="' + accion + '"><button id=' + id + ' style="width:100%;padding:12px;margin:4px 0;background:' + color + ';color:#fff;border:0;border-radius:8px">' + texto + '</button></form>';

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://localhost:' + port);
    try {
      // API que usa el sitio
      if (req.method === 'POST' && url.pathname === '/checkout/preferences') {
        if (!autorizado(req)) return jsonRes(res, 401, { message: 'invalid access token' });
        const b = await leer(req);
        if (!Array.isArray(b.items) || !b.items.length) return jsonRes(res, 400, { message: 'items required' });
        const total = b.items.reduce((s, i) => s + Number(i.unit_price) * Number(i.quantity), 0);
        const id = 'pref-' + randomUUID().slice(0, 8);
        prefs.set(id, { id, ...b, total });
        const link = 'http://localhost:' + port + '/pagar/' + id;
        return jsonRes(res, 201, { id, init_point: link, sandbox_init_point: link + '?sandbox=1' });
      }
      if (req.method === 'POST' && url.pathname === '/v1/payments') {   // cobro con tarjeta (Brick)
        if (!autorizado(req)) return jsonRes(res, 401, { message: 'invalid access token' });
        const b = await leer(req);
        // El "token de tarjeta" de prueba decide el resultado, como los nombres APRO/OTHE de MP.
        const estado = /rechazar/.test(b.token) ? 'rejected' : /pendiente/.test(b.token) ? 'in_process' : 'approved';
        return jsonRes(res, 201, crearPago({ pref: null, estado, monto: b.transaction_amount, externalReference: b.external_reference }));
      }
      // Resend falso: guarda los correos para que las pruebas los miren.
      if (req.method === 'POST' && url.pathname === '/emails') { correos.push(await leer(req)); return jsonRes(res, 200, { id: 'correo-' + correos.length }); }
      if (req.method === 'GET' && url.pathname === '/__correos') return jsonRes(res, 200, correos);
      const mPago = url.pathname.match(/^\/v1\/payments\/(.+)$/);
      if (req.method === 'GET' && mPago) {
        if (!autorizado(req)) return jsonRes(res, 401, { message: 'invalid access token' });
        const p = pagos.get(decodeURIComponent(mPago[1]));
        return p ? jsonRes(res, 200, p) : jsonRes(res, 404, { message: 'Payment not found' });
      }

      // La pagina de pago que veria el cliente
      const mPagar = url.pathname.match(/^\/pagar\/([^/]+)$/);
      if (req.method === 'GET' && mPagar) {
        const pref = prefs.get(mPagar[1]);
        if (!pref) { res.writeHead(404); return res.end('Preferencia inexistente'); }
        const filas = pref.items.map((i) => '<tr><td>' + i.title + '</td><td>' + i.quantity + ' x ' + peso(i.unit_price) + '</td></tr>').join('');
        const base = '/pagar/' + pref.id + '/resolver?estado=';
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end('<!doctype html><meta charset=utf-8><title>MercadoPago (simulado)</title>' +
          '<body style="font-family:system-ui;max-width:460px;margin:40px auto;padding:0 16px">' +
          '<p style="background:#fef3c7;padding:8px 12px;border-radius:8px;font-size:13px">MercadoPago <b>simulado</b> - solo desarrollo local</p>' +
          '<h2>Pagar ' + peso(pref.total) + '</h2><table style="width:100%;font-size:14px">' + filas + '</table>' +
          '<p style="font-size:13px;color:#666">Pedido: ' + (pref.metadata?.order_number ?? '') + '</p>' +
          boton('aprobar', '#16a34a', 'Pagar (aprobado)', base + 'approved') +
          boton('rechazar', '#dc2626', 'Rechazar el pago', base + 'rejected') +
          boton('pendiente', '#6b7280', 'Dejar pendiente', base + 'in_process'));
      }
      const mRes = url.pathname.match(/^\/pagar\/([^/]+)\/resolver$/);
      if (req.method === 'POST' && mRes) {
        const pref = prefs.get(mRes[1]);
        if (!pref) { res.writeHead(404); return res.end('Preferencia inexistente'); }
        const estado = url.searchParams.get('estado') || 'approved';
        const pago = crearPago({ pref, estado });
        await avisar(pref.notification_url, pago.id);       // el aviso llega ANTES de que vuelva el cliente
        const destino = estado === 'approved' ? pref.back_urls.success : estado === 'rejected' ? pref.back_urls.failure : pref.back_urls.pending;
        res.writeHead(303, { location: destino });
        return res.end();
      }

      // Control para las pruebas automaticas
      if (req.method === 'POST' && url.pathname === '/__pago') {
        const b = await leer(req);
        const pref = b.preferenceId ? prefs.get(b.preferenceId) : null;
        const pago = crearPago({ pref, estado: b.estado, monto: b.monto, moneda: b.moneda, externalReference: b.externalReference });
        const aviso = b.avisar === false ? null : await avisar(b.notificationUrl || pref?.notification_url, pago.id);
        return jsonRes(res, 200, { pago, aviso });
      }
      if (req.method === 'POST' && url.pathname === '/__avisar') {   // reenviar el aviso de un pago existente
        const b = await leer(req);
        return jsonRes(res, 200, await avisar(b.notificationUrl, b.pagoId));
      }
      if (req.method === 'GET' && url.pathname === '/__preferencias') return jsonRes(res, 200, [...prefs.values()]);

      res.writeHead(404); res.end('no existe');
    } catch (e) {
      jsonRes(res, 500, { message: String(e?.message || e) });
    }
  });

  return new Promise((ok) => server.listen(port, () => ok({ port, cerrar: () => server.close() })));
}

// Ejecucion directa: node scripts/mp-falso.mjs
if (import.meta.url === 'file://' + process.argv[1]) {
  const { port } = await iniciarMpFalso({
    port: Number(process.env.MP_FALSO_PORT || 4555),
    token: process.env.MP_ACCESS_TOKEN || 'TEST-local',
    secreto: process.env.MP_WEBHOOK_SECRET || 'local-webhook-secret',
  });
  console.log('MercadoPago falso en http://localhost:' + port);
}
