// Muestras de TODOS los correos de la tienda, con un pedido inventado.
//   node scripts/correo-muestra.mjs ver <carpeta>
//   node --env-file=$HOME/.dmg-ops/<cliente>-resend.env scripts/correo-muestra.mjs enviar a@x.com b@y.com
// La imagen del encabezado va adjunta (cid) para que se vea aunque el sitio no esté publicado.
// Datos para transferir: variables TRANSF_ALIAS, TRANSF_TITULAR, TRANSF_CBU y TRANSF_BANCO.
import { createServer } from 'vite';
import path from 'node:path';
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs';

const GIF = 'public/email/matukana-flor-v1.gif';
const vite = await createServer({ configFile: false, logLevel: 'error', server: { middlewareMode: true, hmr: false }, resolve: { alias: { '@': path.resolve('src') } } });
const t = await vite.ssrLoadModule('/src/lib/email/plantillas.js');
await vite.close();

const base = {
  order_number: 'MK-PRUEBA-001', customer_name: 'Camila Ejemplo', customer_email: 'camila@example.com', customer_phone: '387 000 0000',
  delivery_method: 'local_delivery', shipping_address: 'Calle de Ejemplo 123', shipping_city: 'Salta', shipping_province: 'Salta', shipping_postal_code: '4400',
  items: [{ product_name: 'Producto de ejemplo', quantity: 2, total_price: 30000 }, { product_name: 'Kit de ejemplo', quantity: 1, total_price: 40000, kit_contents: [{ name: 'Producto A', quantity: 1 }, { name: 'Producto B', quantity: 2 }] }],
  discount: 0, shipping_cost: 0, total: 70000, notes: 'Entregar por la tarde',
};
const interior = { ...base, delivery_method: 'shipping', shipping_city: 'Tucumán', shipping_province: 'Tucumán', shipping_postal_code: '4000', shipping_cost: 30000, total: 100000, carrier: 'Andreani', tracking_number: 'EJEMPLO-123456' };
const porTransferencia = { ...base, discount: 3000, total: 67000 };
const datos = { alias: process.env.TRANSF_ALIAS || 'alias.de.ejemplo', titular: process.env.TRANSF_TITULAR || 'Titular de Ejemplo', cbu: process.env.TRANSF_CBU || '', banco: process.env.TRANSF_BANCO || 'Mercado Pago' };
const solicitud = { name: 'Camila Ejemplo', email: 'camila@example.com', code: 'ARR-PRUEBA01', order_number: 'MK-PRUEBA-001', message: 'Quiero devolver la compra.' };
const link = 'https://vivematukana.com/pedido';
const panel = 'https://vivematukana.com/admin';

const muestras = [
  ['1-cliente-transferencia', 'Cliente', t.transferenciaPendiente(porTransferencia, link, datos)],
  ['2-cliente-pago-confirmado', 'Cliente', t.pagoConfirmado(base, link)],
  ['3-cliente-en-camino-salta', 'Cliente', t.pedidoEnviado(base, link)],
  ['4-cliente-despachado-interior', 'Cliente', t.pedidoEnviado(interior, link)],
  ['5-cliente-arrepentimiento', 'Cliente', t.arrepentimientoRecibido(solicitud)],
  ['6-kumi-venta-nueva', 'Kumi', t.ventaNueva(base, panel)],
  ['7-kumi-pedido-por-transferencia', 'Kumi', t.ventaNueva(porTransferencia, panel, { esperaTransferencia: true })],
  ['8-kumi-arrepentimiento', 'Kumi', t.arrepentimientoNuevo(solicitud)],
];

const [modo, ...args] = process.argv.slice(2);
if (modo === 'ver') {
  mkdirSync(args[0], { recursive: true });
  copyFileSync(GIF, path.join(args[0], 'encabezado.gif'));
  for (const [nombre, , c] of muestras) writeFileSync(path.join(args[0], `${nombre}.html`), c.html.replaceAll(t.IMAGEN_ENCABEZADO, 'encabezado.gif'));
  console.log(`${muestras.length} muestras en ${args[0]}`);
} else if (modo === 'enviar') {
  if (!process.env.RESEND_API_KEY || !args.length) throw new Error('falta RESEND_API_KEY o destinatarios');
  const adjunto = { filename: 'matukana.gif', content: readFileSync(GIF).toString('base64'), content_id: 'encabezado' };
  // SOLO=2 manda únicamente las muestras cuyo nombre empieza así.
  for (const [nombre, para, c] of muestras.filter(([n]) => n.startsWith(process.env.SOLO || ''))) for (const destino of args) {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: 'Matukana <info@vivematukana.com>', to: [destino], reply_to: 'info@vivematukana.com', subject: `[PRUEBA · ${para}] ${c.asunto}`, html: c.html.replaceAll(t.IMAGEN_ENCABEZADO, 'cid:encabezado'), text: c.texto, attachments: [adjunto] }),
    });
    console.log(r.status, nombre, '→', destino, r.ok ? '' : (await r.text()).slice(0, 200));
    await new Promise((ok) => setTimeout(ok, 700)); // límite de Resend: 2 por segundo
  }
} else console.log('uso: ver <carpeta> | enviar <correos…>');
