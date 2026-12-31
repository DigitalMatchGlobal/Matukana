// Prueba de punta a punta del BACKEND de la tienda, contra el sitio en `npm run dev:local`
// (base local + MercadoPago falso). No toca produccion: se niega a correr si la base no es local.
//
//   npm run dev:local     (en otra terminal)
//   npm run tienda:e2e
//
// Crea pedidos de prueba (email e2e+...@example.com) y los borra al terminar.
import { execSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

const SITIO = process.env.SITIO || 'http://localhost:3021';
const MP = process.env.MP_FALSO || 'http://localhost:4555';
const SECRETO_WEBHOOK = 'local-webhook-secret';

const env = Object.fromEntries(
  execSync('supabase status -o env', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);
if (!/127\.0\.0\.1|localhost/.test(env.API_URL || '')) { console.error('La base no es local. Me niego.'); process.exit(2); }
const KEY = env.SERVICE_ROLE_KEY;
const H = { apikey: KEY, Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' };

let bien = 0, mal = 0;
const ok = (desc, cond, detalle = '') => {
  if (cond) { bien++; console.log('  ✓ ' + desc); }
  else { mal++; console.log('  ✗ ' + desc + (detalle ? '   → ' + detalle : '')); }
};
const titulo = (t) => console.log('\n' + t);

const api = async (path, { method = 'GET', body, headers = {} } = {}) => {
  const r = await fetch(SITIO + path, { method, headers: { 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};
const db = async (path, opts = {}) => {
  const r = await fetch(env.API_URL + '/rest/v1/' + path, { ...opts, headers: { ...H, ...(opts.headers || {}) } });
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const mp = async (path, body) => (await fetch(MP + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json();

const pedidoDe = async (id) => (await db('orders?id=eq.' + id + '&select=*'))[0];
const firmar = (dataId, { ts = Math.floor(Date.now() / 1000), secreto = SECRETO_WEBHOOK } = {}) => {
  const requestId = randomUUID();
  const v1 = createHmac('sha256', secreto).update('id:' + String(dataId).toLowerCase() + ';request-id:' + requestId + ';ts:' + ts + ';').digest('hex');
  return { 'x-signature': 'ts=' + ts + ',v1=' + v1, 'x-request-id': requestId };
};
const webhook = (dataId, { query = '', headers } = {}) =>
  api('/api/mp-webhook?data.id=' + dataId + (query ? '&' + query : '') + (query.includes('type=') ? '' : '&type=payment'), { method: 'POST', body: {}, headers: headers ?? firmar(dataId) });

// ── catalogo ──
const prods = await db('products?select=id,slug,name,price_ars,is_active');
const P = Object.fromEntries(prods.map((p) => [p.slug, p]));
const aceite = P['aceite-de-oregano'], unguento = P['unguento-unico-de-la-puna-120grs'], agua = P['agua-florida'];
if (!aceite || !unguento || !agua) { console.error('Faltan productos en la base local (stack:reset).'); process.exit(2); }

const cliente = (n) => ({ fullName: 'Prueba E2E', email: 'e2e+' + n + '@example.com', phone: '3874000000', document: '' });
// El retiro en el local está APAGADO en Matukana (Agus, 2026-11-10): el caso base es el envío local en Salta.
const LOCAL = { method: 'local_delivery', address: 'Ameghino 100', city: 'Salta', province: 'Salta' };
const cuerpo = (items, entrega = LOCAL, extra = {}) => ({
  items, cliente: cliente(randomUUID().slice(0, 6)), entrega, idempotencyKey: randomUUID(), ...extra,
});
const crear = async (items, entrega, extra) => {
  const b = cuerpo(items, entrega, extra);
  const r = await api('/api/create-order', { method: 'POST', body: b });
  return { ...r, body: b };
};
const pagarPref = async (o) => {
  const r = await api('/api/mp-preference', { method: 'POST', body: { orderId: o.json.orderId, token: o.json.token } });
  const prefs = await (await fetch(MP + '/__preferencias')).json();
  const pref = prefs.find((p) => p.external_reference === o.json.orderId);
  return { ...r, pref };
};

// Ajustes inventados mientras dura la prueba; en el finally se repone lo que había.
const [ajustesPrevios] = await db('store_settings?id=eq.1&select=*');
const ajustar = (fila) => db('store_settings?id=eq.1', { method: 'PATCH', body: JSON.stringify(fila) });
const { id: _id, updated_at: _u, ...ajustesOriginales } = ajustesPrevios;
await ajustar({ transfer_enabled: false, transfer_alias: 'alias.de.prueba', transfer_holder: 'Titular de Prueba', transfer_discount_pct: 10, transfer_discount_min_units: 1, sales_email: 'agus@example.com' });

try {
  titulo('create-order — creación, precios e idempotencia');
  const o1 = await crear([{ productId: aceite.id, quantity: 2 }]);
  ok('envío local en Salta: 201 y total = 2 × precio de la base', o1.status === 201 && o1.json.total === 2 * aceite.price_ars, JSON.stringify(o1.json));
  ok('número de pedido con formato MTK-123456', /^MTK-\d{6}$/.test(o1.json.orderNumber || ''));
  ok('devuelve un token de 32 caracteres', (o1.json.token || '').length === 32);
  const f1 = await pedidoDe(o1.json.orderId);
  ok('en la base: pendiente de pago, sin envío', f1.payment_status === 'pending' && f1.order_status === 'pending' && Number(f1.shipping_cost) === 0 && f1.paid_at === null);

  const rep = await api('/api/create-order', { method: 'POST', body: o1.body });
  ok('reintento con la misma clave: 200, MISMO pedido', rep.status === 200 && rep.json.replay === true && rep.json.orderId === o1.json.orderId);
  ok('…y no se creó un segundo pedido', (await db('orders?idempotency_key=eq.' + o1.body.idempotencyKey + '&select=id')).length === 1);
  const mismatch = await api('/api/create-order', { method: 'POST', body: { ...o1.body, items: [{ productId: aceite.id, quantity: 3 }] } });
  ok('misma clave con OTRO contenido: 409 idempotencia_conflicto', mismatch.status === 409 && mismatch.json.error === 'idempotencia_conflicto');

  const manip = await crear([{ productId: agua.id, quantity: 1, price: 1, unit_price: 1 }], LOCAL, { total: 1, subtotal: 1, shipping_cost: 0 });
  ok('un precio mandado por el cliente se IGNORA: se cobra el de la base', manip.status === 201 && manip.json.total === agua.price_ars, JSON.stringify(manip.json));
  const drift = await crear([{ productId: agua.id, quantity: 1 }], LOCAL, { expectedTotal: 1 });
  ok('el cliente vio otro total: 409 precio_cambio, con el total real', drift.status === 409 && drift.json.error === 'precio_cambio' && drift.json.total === agua.price_ars);
  const exacto = await crear([{ productId: agua.id, quantity: 1 }], LOCAL, { expectedTotal: agua.price_ars });
  ok('con el total esperado correcto: se crea', exacto.status === 201);

  titulo('create-order — envío');
  const dom = { address: 'Calle 1 234', city: 'Córdoba', province: 'Córdoba', postalCode: '5000' };
  const ship = await crear([{ productId: agua.id, quantity: 1 }], { method: 'shipping', ...dom });
  ok('al interior, compra chica: + tarifa plana ($30.000)', ship.status === 201 && ship.json.total === agua.price_ars + 30000, JSON.stringify(ship.json));
  const big = await crear([{ productId: unguento.id, quantity: 6 }], { method: 'shipping', ...dom });
  ok('al interior desde $300.000 inclusive: envío GRATIS', big.status === 201 && big.json.total === 6 * unguento.price_ars, JSON.stringify(big.json));
  const fb = await pedidoDe(big.json.orderId);
  ok('…y queda registrado el domicilio completo', fb.shipping_city === 'Córdoba' && fb.shipping_province === 'Córdoba' && fb.delivery_method === 'shipping');
  const loc = await crear([{ productId: agua.id, quantity: 1 }], { method: 'local_delivery', address: 'Ameghino 100', city: 'Salta', province: 'Salta' });
  ok('envío local en Salta capital: gratis', loc.status === 201 && loc.json.total === agua.price_ars);
  const loc2 = await crear([{ productId: agua.id, quantity: 1 }], { method: 'local_delivery', address: 'Calle 5', city: 'Cafayate', province: 'Salta' });
  ok('"envío local" a Cafayate: 400, no se regala el envío', loc2.status === 400 && loc2.json.error === 'envio_local_solo_salta');

  titulo('create-order — lo que Agus cerró el 2026-11-10');
  const pk = await crear([{ productId: agua.id, quantity: 1 }], { method: 'pickup' });
  ok('el retiro en el local ya NO se acepta, aunque se mande a mano: 400', pk.status === 400 && /retiro/i.test(pk.json.errores?.method || ''), JSON.stringify(pk.json));
  const ocho = await crear([{ productId: agua.id, quantity: 8 }], { method: 'shipping', ...dom });
  ok('8 unidades al interior: tarifa plana de $30.000', ocho.status === 201 && ocho.json.total === 8 * agua.price_ars + 30000, JSON.stringify(ocho.json));
  const nueve = await crear([{ productId: agua.id, quantity: 9 }], { method: 'shipping', ...dom });
  ok('9 unidades al interior: 400 envio_a_cotizar (no se cobra un número que no se sabe)', nueve.status === 400 && nueve.json.error === 'envio_a_cotizar', JSON.stringify(nueve.json));
  ok('…y el mensaje manda a cotizar por WhatsApp', /WhatsApp/.test(nueve.json.message || ''));
  const mezcla = await crear([{ productId: agua.id, quantity: 5 }, { productId: aceite.id, quantity: 4 }], { method: 'shipping', ...dom });
  ok('el tope cuenta UNIDADES de todos los productos juntos (5 + 4 = 9): se cotiza', mezcla.status === 400 && mezcla.json.error === 'envio_a_cotizar');
  const grande = await crear([{ productId: unguento.id, quantity: 9 }], { method: 'shipping', ...dom });
  ok('9 unidades pero desde $300.000: envío GRATIS (la regla del monto manda)', grande.status === 201 && grande.json.total === 9 * unguento.price_ars, JSON.stringify(grande.json));
  const localGrande = await crear([{ productId: agua.id, quantity: 30 }], LOCAL);
  ok('el envío local en Salta NO tiene tope de unidades', localGrande.status === 201 && localGrande.json.total === 30 * agua.price_ars);

  titulo('create-order — rechazos');
  const vacio = await api('/api/create-order', { method: 'POST', body: {} });
  ok('cuerpo vacío: 400 con errores por campo', vacio.status === 400 && vacio.json.errores?.email && vacio.json.errores?.items);
  const basura = await fetch(SITIO + '/api/create-order', { method: 'POST', body: 'esto no es json', headers: { 'content-type': 'application/json' } });
  ok('JSON roto: 400, sin explotar', basura.status === 400);
  ok('cantidad pasada del tope (51): 400', (await crear([{ productId: aceite.id, quantity: 51 }])).status === 400);
  const fantasma = await crear([{ productId: randomUUID(), quantity: 1 }]);
  ok('producto que no existe: 400 producto_no_disponible', fantasma.status === 400 && fantasma.json.error === 'producto_no_disponible');
  await db('products?id=eq.' + agua.id, { method: 'PATCH', body: JSON.stringify({ is_active: false }) });
  const inactivo = await crear([{ productId: agua.id, quantity: 1 }]);
  ok('producto dado de baja: 400 y nombra el producto', inactivo.status === 400 && /Agua Florida/.test(inactivo.json.message || ''));
  await db('products?id=eq.' + agua.id, { method: 'PATCH', body: JSON.stringify({ is_active: true }) });

  titulo('mp-preference — link de pago');
  ok('sin token: 404', (await api('/api/mp-preference', { method: 'POST', body: { orderId: o1.json.orderId } })).status === 404);
  ok('token de OTRO pedido: 404', (await api('/api/mp-preference', { method: 'POST', body: { orderId: o1.json.orderId, token: big.json.token } })).status === 404);
  ok('id que no es uuid: 404', (await api('/api/mp-preference', { method: 'POST', body: { orderId: "1' or '1'='1", token: 'x' } })).status === 404);
  const pr = await pagarPref(ship);
  ok('con el token correcto: devuelve el link de pago', pr.status === 200 && /^http:\/\/localhost:4555\/pagar\//.test(pr.json.initPoint || ''), JSON.stringify(pr.json));
  ok('la preferencia queda guardada en el pedido', !!(await pedidoDe(ship.json.orderId)).mp_preference_id);
  const items = pr.pref?.items || [];
  ok('todo va en pesos argentinos (ARS)', items.length > 0 && items.every((i) => i.currency_id === 'ARS'));
  ok('el envío viaja como un ítem más', items.some((i) => i.title === 'Envío' && i.unit_price === 30000));
  ok('el total que ve MercadoPago = el del pedido', pr.pref?.total === ship.json.total, pr.pref?.total + ' vs ' + ship.json.total);
  ok('external_reference = id del pedido', pr.pref?.external_reference === ship.json.orderId);
  ok('descriptor de la tarjeta: MATUKANA', pr.pref?.statement_descriptor === 'MATUKANA');
  ok('el webhook apunta al sitio', pr.pref?.notification_url === SITIO + '/api/mp-webhook');
  ok('las URLs de vuelta llevan el token del pedido', pr.pref?.back_urls?.success.includes('token=' + ship.json.token));

  titulo('mp-webhook — autenticidad');
  const dummy = '999';
  const sinFirma = await api('/api/mp-webhook?data.id=' + dummy + '&type=payment', { method: 'POST', body: {} });
  ok('sin firma: 401', sinFirma.status === 401);
  ok('firma hecha con otro secreto (aviso FALSO): 401', (await webhook(dummy, { headers: firmar(dummy, { secreto: 'secreto-del-atacante' }) })).status === 401);
  ok('firma vencida (aviso reenviado): 401', (await webhook(dummy, { headers: firmar(dummy, { ts: Math.floor(Date.now() / 1000) - 3600 }) })).status === 401);
  const otraId = await api('/api/mp-webhook?data.id=111&type=payment', { method: 'POST', body: {}, headers: firmar('222') });
  ok('firma de OTRO pago reutilizada: 401', otraId.status === 401);
  const mo = await webhook('555', { query: 'type=merchant_order' });
  ok('aviso que no es de pago (merchant_order): 200 y se ignora, sin reintentos', mo.status === 200 && mo.json.ignorado === 'no_es_pago');
  const simul = await webhook('123456');
  ok('"Simular notificación" del panel de MP: 200 y se ignora', simul.status === 200 && simul.json.ignorado === 'notificacion_de_prueba');
  const sinPedido = await mp('/__pago', { estado: 'approved', monto: 100, externalReference: randomUUID(), notificationUrl: SITIO + '/api/mp-webhook' });
  ok('pago de un pedido que no existe: 200 y se ignora', sinPedido.aviso?.status === 200 && sinPedido.aviso.cuerpo.ignorado === 'pedido_inexistente');

  titulo('mp-webhook — el pago, de punta a punta');
  const pagado = await mp('/__pago', { preferenceId: pr.pref.id, estado: 'approved' });
  ok('pago aprobado: el webhook responde 200', pagado.aviso?.status === 200 && pagado.aviso.cuerpo.ok === true, JSON.stringify(pagado.aviso));
  const fp = await pedidoDe(ship.json.orderId);
  ok('el pedido queda PAGADO y en preparación', fp.payment_status === 'completed' && fp.order_status === 'processing');
  ok('…con fecha de pago, id del pago y estado de MP', !!fp.paid_at && fp.payment_id === pagado.pago.id && fp.mp_status === 'approved');
  const paidAt = fp.paid_at;
  const otra = await mp('/__avisar', { notificationUrl: SITIO + '/api/mp-webhook', pagoId: pagado.pago.id });
  ok('el MISMO aviso repetido: no hace nada (no_op)', otra.status === 200 && otra.cuerpo.no_op === true && (await pedidoDe(ship.json.orderId)).paid_at === paidAt);
  const tarde = await mp('/__pago', { preferenceId: pr.pref.id, estado: 'rejected' });
  ok('un intento RECHAZADO que llega tarde NO "despaga" el pedido', tarde.aviso?.cuerpo.ignorado === 'transicion_no_valida' && (await pedidoDe(ship.json.orderId)).payment_status === 'completed');
  await db('orders?id=eq.' + ship.json.orderId, { method: 'PATCH', body: JSON.stringify({ order_status: 'shipped' }) });
  await mp('/__avisar', { notificationUrl: SITIO + '/api/mp-webhook', pagoId: pagado.pago.id });
  ok('un aviso repetido NO hace retroceder un pedido ya enviado', (await pedidoDe(ship.json.orderId)).order_status === 'shipped');

  titulo('mp-webhook — integridad del monto');
  const oM = await crear([{ productId: aceite.id, quantity: 1 }]);
  const pM = await pagarPref(oM);
  const chico = await mp('/__pago', { preferenceId: pM.pref.id, estado: 'approved', monto: 1 });
  const fM = await pedidoDe(oM.json.orderId);
  ok('aprobado por un monto MENOR al del pedido: NO se da por pagado', fM.payment_status === 'pending' && chico.aviso?.cuerpo.ignorado === 'monto_no_coincide');
  ok('…y queda anotado para que Agus lo vea', /^monto_no_coincide/.test(fM.mp_status_detail || ''));
  const usd = await mp('/__pago', { preferenceId: pM.pref.id, estado: 'approved', moneda: 'USD' });
  ok('aprobado en OTRA moneda: tampoco', (await pedidoDe(oM.json.orderId)).payment_status === 'pending' && usd.aviso?.cuerpo.ignorado === 'monto_no_coincide');

  titulo('mp-webhook — reintento de pago (el caso real de MercadoPago)');
  const oR = await crear([{ productId: aceite.id, quantity: 1 }]);
  const pR = await pagarPref(oR);
  await mp('/__pago', { preferenceId: pR.pref.id, estado: 'rejected' });
  const fR1 = await pedidoDe(oR.json.orderId);
  ok('pago rechazado: el pago queda fallido pero el PEDIDO sigue abierto', fR1.payment_status === 'failed' && fR1.order_status === 'pending');
  await mp('/__pago', { preferenceId: pR.pref.id, estado: 'approved' });
  const fR2 = await pedidoDe(oR.json.orderId);
  ok('segundo intento con otra tarjeta, aprobado: el pedido se PAGA', fR2.payment_status === 'completed' && fR2.order_status === 'processing');

  titulo('mp-webhook — reembolso');
  await mp('/__pago', { preferenceId: pR.pref.id, estado: 'refunded' });
  const fR3 = await pedidoDe(oR.json.orderId);
  ok('reembolsado: pago "refunded" y pedido cancelado', fR3.payment_status === 'refunded' && fR3.order_status === 'cancelled');
  const reaprobado = await mp('/__pago', { preferenceId: pR.pref.id, estado: 'approved' });
  ok('un reembolsado es terminal: un "aprobado" posterior se ignora', reaprobado.aviso?.cuerpo.ignorado === 'transicion_no_valida' && (await pedidoDe(oR.json.orderId)).payment_status === 'refunded');

  titulo('mp-preference — pedidos que ya no se pagan');
  const yaPago = await api('/api/mp-preference', { method: 'POST', body: { orderId: ship.json.orderId, token: ship.json.token } });
  ok('pedido ya pagado: 409 pedido_pagado', yaPago.status === 409 && yaPago.json.error === 'pedido_pagado');
  const cerrado = await api('/api/mp-preference', { method: 'POST', body: { orderId: oR.json.orderId, token: oR.json.token } });
  ok('pedido reembolsado/cancelado: 409 pedido_cerrado', cerrado.status === 409 && cerrado.json.error === 'pedido_cerrado');

  titulo('Tarjeta dentro de la página (/api/mp-process-payment)');
  const correos = async () => (await (await fetch(MP + '/__correos')).json());
  const tarjeta = (o, cardToken, extra = {}) => api('/api/mp-process-payment', { method: 'POST', body: { orderId: o.json.orderId, token: o.json.token, cardToken, paymentMethodId: 'visa', installments: 1, ...extra } });
  const oT = await crear([{ productId: aceite.id, quantity: 1 }]);
  ok('sin el token del pedido: 404', (await api('/api/mp-process-payment', { method: 'POST', body: { orderId: oT.json.orderId, cardToken: 'x', paymentMethodId: 'visa' } })).status === 404);
  const rech = await tarjeta(oT, 'rechazar-1');
  ok('tarjeta rechazada: lo dice y el pedido sigue abierto', rech.json.status === 'rejected' && !!rech.json.message && (await pedidoDe(oT.json.orderId)).order_status === 'pending', JSON.stringify(rech.json));
  const antes = (await correos()).length;
  const apro = await tarjeta(oT, 'ok-1', { amount: 1, transaction_amount: 1 });
  const pT = await pedidoDe(oT.json.orderId);
  ok('reintento con otra tarjeta: aprobado y pagado', apro.json.status === 'approved' && pT.payment_status === 'completed' && pT.order_status === 'processing' && !!pT.paid_at, JSON.stringify(apro.json));
  const nuevos = (await correos()).slice(antes);
  const alComprador = nuevos.find((c) => c.to[0] === pT.customer_email), aviso = nuevos.find((c) => c.to[0] === 'agus@example.com');
  ok('sale la confirmación al comprador, con el link a su pedido', !!alComprador && alComprador.html.includes('/pedido?orderId=' + pT.id), JSON.stringify(nuevos.map((c) => c.subject)));
  ok('sale el aviso de venta, con el total de la base (no el que manda el navegador)', !!aviso && aviso.subject.includes('20.000') && Number(pT.total) === aceite.price_ars, aviso?.subject);
  await webhook(pT.payment_id);
  ok('el aviso de MercadoPago que llega después no repite los correos', (await correos()).length === antes + 2);
  ok('un pedido pagado no se vuelve a cobrar: 409', (await tarjeta(oT, 'ok-2')).status === 409);
  const oP = await crear([{ productId: aceite.id, quantity: 1 }]);
  ok('pago en revisión: "pending" y sin correos', (await tarjeta(oP, 'pendiente-1')).json.status === 'pending' && (await correos()).length === antes + 2);
  ok('mientras está en revisión no se cobra otra vez: 409', (await tarjeta(oP, 'ok-3')).json.error === 'pago_en_revision');

  titulo('Aviso de envío');
  ok('sin sesión de admin: 401', (await api('/api/admin/aviso-envio', { method: 'POST', body: { orderId: oT.json.orderId } })).status === 401);
  const sesion = await (await fetch(env.API_URL + '/auth/v1/token?grant_type=password', { method: 'POST', headers: { apikey: env.ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'dev@matukana.local', password: 'dev-local-123456' }) })).json();
  const auth = { authorization: 'Bearer ' + sesion.access_token };
  ok('pedido todavía no enviado: 409', (await api('/api/admin/aviso-envio', { method: 'POST', headers: auth, body: { orderId: oT.json.orderId } })).status === 409);
  await db('orders?id=eq.' + oT.json.orderId, { method: 'PATCH', body: JSON.stringify({ order_status: 'shipped' }) });
  const env1 = await api('/api/admin/aviso-envio', { method: 'POST', headers: auth, body: { orderId: oT.json.orderId } });
  ok('marcado como enviado: sale el correo', env1.json.enviado === true && /en camino/i.test((await correos()).at(-1).subject), JSON.stringify(env1.json));

  titulo('Transferencia y ajustes');
  await ajustar({ transfer_enabled: false });
  ok('apagada en Ajustes: el servidor no acepta pedidos por transferencia', (await crear([{ productId: aceite.id, quantity: 1 }], LOCAL, { medio: 'transferencia' })).json.error === 'transferencia_no_disponible');
  await ajustar({ transfer_enabled: true });
  const comoAnon = (query, opts = {}) => fetch(env.API_URL + '/rest/v1/' + query, { ...opts, headers: { apikey: env.ANON_KEY, authorization: 'Bearer ' + env.ANON_KEY, 'content-type': 'application/json' } });
  ok('sin sesión se leen los datos para transferir', (await comoAnon('store_settings?id=eq.1&select=transfer_alias')).status === 200);
  ok('sin sesión NO se lee el correo de avisos', (await comoAnon('store_settings?select=sales_email')).status !== 200);
  await comoAnon('store_settings?id=eq.1', { method: 'PATCH', body: JSON.stringify({ transfer_alias: 'alias.de.otro' }) });
  ok('sin sesión NO se puede cambiar el alias', (await db('store_settings?id=eq.1&select=transfer_alias'))[0].transfer_alias === 'alias.de.prueba');
  const nT = (await correos()).length;
  const oB = await crear([{ productId: aceite.id, quantity: 1 }], LOCAL, { medio: 'transferencia', expectedTotal: aceite.price_ars * 0.9 });
  const pB = await pedidoDe(oB.json.orderId);
  ok('crea el pedido con 10% de descuento calculado en el servidor', oB.status === 201 && pB.payment_method === 'transferencia' && Number(pB.discount) === aceite.price_ars * 0.1 && Number(pB.total) === aceite.price_ars * 0.9, JSON.stringify(oB.json));
  const mails = (await correos()).slice(nT);
  ok('salen los datos para transferir al comprador y el aviso "falta que llegue" a Agus', mails.length === 2 && mails.some((c) => c.to[0] === pB.customer_email && c.text.includes('alias.de.prueba')) && mails.some((c) => c.to[0] === 'agus@example.com' && /transferencia/i.test(c.subject)), JSON.stringify(mails.map((c) => c.subject)));
  ok('un pedido por transferencia no se paga por MercadoPago (link ni tarjeta)', (await api('/api/mp-preference', { method: 'POST', body: { orderId: oB.json.orderId, token: oB.json.token } })).status === 409 && (await tarjeta(oB, 'ok-9')).status === 409);
  const conf = (headers, orderId) => api('/api/admin/confirmar-transferencia', { method: 'POST', headers, body: { orderId } });
  ok('confirmar sin sesión de admin: 401', (await conf({}, oB.json.orderId)).status === 401 && (await pedidoDe(oB.json.orderId)).payment_status === 'pending');
  ok('no se puede "confirmar transferencia" de un pedido de MercadoPago', (await conf(auth, oP.json.orderId)).status === 409);
  const c1 = await conf(auth, oB.json.orderId);
  const pB2 = await pedidoDe(oB.json.orderId);
  ok('el admin confirma: pagado, en preparación y con correo al comprador', c1.json.ok && c1.json.correo === true && pB2.payment_status === 'completed' && pB2.order_status === 'processing' && !!pB2.paid_at, JSON.stringify(c1.json));
  ok('confirmar dos veces no repite el correo', (await conf(auth, oB.json.orderId)).status === 409 && (await correos()).length === nT + 3);
  await ajustar({ transfer_discount_min_units: 3 });
  const dos = await crear([{ productId: aceite.id, quantity: 2 }], LOCAL, { medio: 'transferencia' });
  ok('con mínimo de 3 unidades, llevando 2 no hay descuento', dos.status === 201 && Number((await pedidoDe(dos.json.orderId)).discount) === 0, JSON.stringify(dos.json));
  const tres = await crear([{ productId: aceite.id, quantity: 3 }], LOCAL, { medio: 'transferencia' });
  ok('…y llevando 3 sí, sobre los productos', tres.status === 201 && Number((await pedidoDe(tres.json.orderId)).discount) === aceite.price_ars * 3 * 0.1, JSON.stringify(tres.json));

  titulo('Kits');
  // Un kit inventado mientras dura la prueba: 2 aceites a menos que por separado.
  const [kit] = await db('products', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ name: 'Kit de prueba e2e', description: 'x', use_text: 'x', price: '$35.000', price_ars: 35000, is_active: true, kit_items: [{ product_id: aceite.id, quantity: 2 }] }) });
  try {
    await ajustar({ transfer_discount_min_units: 1 });
    const oK = await crear([{ productId: kit.id, quantity: 1 }, { productId: aceite.id, quantity: 1 }], LOCAL, { medio: 'transferencia' });
    const pK = await pedidoDe(oK.json.orderId);
    ok('el descuento es sólo sobre lo suelto, no sobre el kit', oK.status === 201 && Number(pK.discount) === aceite.price_ars * 0.1 && Number(pK.total) === 35000 + aceite.price_ars * 0.9, JSON.stringify(oK.json));
    const itemKit = (await db('order_items?order_id=eq.' + oK.json.orderId + '&product_id=eq.' + kit.id + '&select=kit_contents'))[0];
    ok('el pedido guarda qué traía el kit', itemKit?.kit_contents?.[0]?.name === aceite.name && itemKit.kit_contents[0].quantity === 2, JSON.stringify(itemKit));
    const grande = await crear([{ productId: kit.id, quantity: 5 }], { method: 'shipping', address: 'San Martin 1', city: 'Córdoba', province: 'Córdoba', postalCode: '5000' });
    ok('para el envío cuenta lo que trae: 5 kits de 2 pasan el tope de 8', grande.json.error === 'envio_a_cotizar', JSON.stringify(grande.json));
    const det = await api('/api/order-details?orderId=' + oK.json.orderId + '&token=' + oK.json.token);
    ok('la página del pedido recibe el contenido del kit', det.json.pedido?.items.some((i) => i.kit_contents?.length === 1), JSON.stringify(det.json.pedido?.items));
    const pag = await (await fetch(SITIO + '/productos/' + kit.slug)).text();
    ok('la ficha del kit muestra qué trae y el ahorro', /El kit trae/.test(pag) && pag.includes(aceite.name) && /5\.000/.test(pag));
    await db('products?id=eq.' + kit.id, { method: 'PATCH', body: JSON.stringify({ kit_items: [{ product_id: randomUUID(), quantity: 2 }] }) });
    ok('un kit al que le falta un componente no se puede comprar', (await crear([{ productId: kit.id, quantity: 1 }], LOCAL)).json.error === 'producto_no_disponible');
  } finally {
    await db('products?id=eq.' + kit.id, { method: 'DELETE' });
  }

  titulo('Legales y arrepentimiento');
  const nA = (await correos()).length;
  const arr = await api('/api/arrepentimiento', { method: 'POST', body: { name: 'Prueba E2E', email: 'e2e+arr@example.com', orderNumber: 'MTK-000000' } });
  ok('el arrepentimiento devuelve un código sin pedir cuenta', arr.status === 201 && /^ARR-[0-9A-F]{8}$/.test(arr.json.code), JSON.stringify(arr.json));
  ok('salen la constancia al cliente y el aviso al dueño', (await correos()).length === nA + 2);
  ok('sin correo válido no se registra', (await api('/api/arrepentimiento', { method: 'POST', body: { name: 'x' } })).status === 400);
  ok('sin sesión no se pueden leer las solicitudes', (await comoAnon('withdrawals?select=code')).status !== 200);
  await db('withdrawals?email=eq.e2e%2Barr@example.com', { method: 'DELETE' });
  for (const ruta of ['/terminos', '/privacidad', '/arrepentimiento']) {
    const r = await fetch(SITIO + ruta);
    ok(ruta + ' responde y muestra el botón de arrepentimiento', r.status === 200 && (await r.text()).includes('BOTÓN DE ARREPENTIMIENTO'), 'HTTP ' + r.status);
  }

  titulo('Navegación — una dirección que no existe');
  const nf = await fetch(SITIO + '/esta-pagina-no-existe');
  const nfHtml = await nf.text();
  ok('responde 404 (no 500): Google no ve un error del servidor', nf.status === 404, 'HTTP ' + nf.status);
  ok('…con el header del sitio y una salida clara', /No encontramos esa página/.test(nfHtml) && /Volver al inicio/.test(nfHtml));
  ok('…y una ruta anidada inexistente también', (await fetch(SITIO + '/productos/no-existe-este-producto-zzz')).status !== 500);

  titulo('Página de producto — lo que lee la gente y lo que lee Google');
  const pag = await fetch(SITIO + '/productos/' + aceite.slug);
  const pagHtml = await pag.text();
  ok('/productos/<slug> responde 200', pag.status === 200);
  ok('muestra el nombre como título principal (h1)', pagHtml.includes('<h1') && pagHtml.includes(aceite.name));
  ok('muestra el precio de la base, con formato argentino', pagHtml.includes('20.000'), 'precio ' + aceite.price_ars);
  ok('título de la pestaña con el nombre del producto y la marca', new RegExp('<title>[^<]*' + aceite.name.replace(/[()]/g, '.') + '[^<]*Matukana').test(pagHtml));
  ok('canonical propio', pagHtml.includes('rel="canonical" href="https://vivematukana.com/productos/' + aceite.slug + '"'));
  const bloques = [...pagHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
  const prodLd = bloques.find((b) => b['@type'] === 'Product');
  ok('datos estructurados Product: precio = el de la base, en ARS, con stock', prodLd?.offers?.price === String(aceite.price_ars) && prodLd.offers.priceCurrency === 'ARS' && /InStock/.test(prodLd.offers.availability), JSON.stringify(prodLd?.offers));
  const migasLd = bloques.find((b) => b['@type'] === 'BreadcrumbList');
  ok('migas de 3 niveles (Inicio › Productos › producto) para Google', migasLd?.itemListElement?.length === 3 && migasLd.itemListElement[2].item.endsWith('/productos/' + aceite.slug));
  // El HTML escribe los & de la URL como &amp;: un navegador o el rastreador de WhatsApp los decodifica; hay que hacerlo igual.
  const og = ((pagHtml.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || '').replace(/&amp;/g, '&');
  ok('tiene imagen para WhatsApp y redes (og:image)', !!og && og.includes('/_next/image'), og);
  if (og) {
    const imgRes = await fetch(SITIO + og.replace(/^https?:\/\/[^/]+/, ''));
    const peso = (await imgRes.arrayBuffer()).byteLength;
    ok('la imagen social pesa <= 250 KB (WhatsApp descarta las de más de ~300 KB)', imgRes.status === 200 && peso <= 250 * 1024, Math.round(peso / 1024) + ' KB, HTTP ' + imgRes.status);
  }
  const noExiste = await fetch(SITIO + '/productos/producto-que-no-existe-zzz');
  ok('un producto que no existe: 404 (no 500)', noExiste.status === 404);
  await db('products?id=eq.' + agua.id, { method: 'PATCH', body: JSON.stringify({ is_active: false }) });
  const baja = await fetch(SITIO + '/productos/' + agua.slug);
  ok('un producto DADO DE BAJA ya no se puede ver por su dirección: 404', baja.status === 404);
  const mapaBaja = await (await fetch(SITIO + '/sitemap.xml')).text();
  ok('…y desaparece del mapa del sitio', !mapaBaja.includes('/productos/' + agua.slug) && mapaBaja.includes('/productos/' + aceite.slug));
  const listaBaja = await (await fetch(SITIO + '/productos')).text();
  ok('…y de la lista de productos', !listaBaja.includes(agua.name) && listaBaja.includes(aceite.name));
  await db('products?id=eq.' + agua.id, { method: 'PATCH', body: JSON.stringify({ is_active: true }) });
  const mapa = await (await fetch(SITIO + '/sitemap.xml')).text();
  ok('el mapa del sitio lista TODOS los productos activos', prods.filter((x) => x.is_active).every((x) => mapa.includes('/productos/' + x.slug)));
  const robots = await (await fetch(SITIO + '/robots.txt')).text();
  ok('robots.txt excluye admin, carrito, checkout, pedido y la API', ['/admin', '/carrito', '/checkout', '/pedido', '/api/'].every((r) => robots.includes('Disallow: ' + r)));
  ok('…y apunta al mapa del sitio', robots.includes('Sitemap: https://vivematukana.com/sitemap.xml'));

    titulo('order-details — la página del pedido');
  ok('sin token: 404', (await api('/api/order-details?orderId=' + ship.json.orderId)).status === 404);
  ok('token de otro pedido: 404', (await api('/api/order-details?orderId=' + ship.json.orderId + '&token=' + big.json.token)).status === 404);
  const det = await api('/api/order-details?orderId=' + ship.json.orderId + '&token=' + ship.json.token);
  ok('con el token: devuelve el pedido con sus ítems', det.status === 200 && det.json.pedido?.items?.length === 1 && det.json.pedido.order_number === ship.json.orderNumber);
  const campos = Object.keys(det.json.pedido || {}).join(',');
  ok('NO expone nada interno (notas del admin, idempotencia, ids de MP)', !/admin_notes|idempotency|payment_id|mp_|notes/.test(campos), campos);
  ok('sí muestra el seguimiento (estado, transportista, guía)', 'order_status' in det.json.pedido && 'carrier' in det.json.pedido && 'tracking_number' in det.json.pedido);
} catch (e) {
  mal++; console.log('\n  ✗ la prueba se cortó por una excepción: ' + (e.stack || e));
} finally {
  await ajustar(ajustesOriginales);
  // limpieza: sólo pedidos de esta prueba (por el email), y el catálogo como estaba
  await db('orders?customer_email=like.e2e%2B*', { method: 'DELETE' }).catch(() => {});
  await db('products?id=eq.' + agua.id, { method: 'PATCH', body: JSON.stringify({ is_active: true }) }).catch(() => {});
  const quedan = await db('orders?customer_email=like.e2e%2B*&select=id').catch(() => []);
  console.log('\nLimpieza: ' + (quedan?.length === 0 ? 'no quedó ningún pedido de prueba ✓' : 'QUEDARON ' + quedan?.length + ' pedidos de prueba ✗'));
}
console.log('\nResultado: ' + bien + ' bien, ' + mal + ' mal');
process.exit(mal ? 1 : 0);
