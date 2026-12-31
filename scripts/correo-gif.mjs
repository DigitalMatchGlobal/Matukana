// Arma el encabezado animado de los correos (la flor del cactus florece) a partir de og-image.png.
// Uso: node scripts/correo-gif.mjs   (necesita ffmpeg)
// Si cambia el dibujo, subir la versión del nombre (v2…): los correos ya enviados apuntan al viejo.
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const SALIDA = 'public/email/matukana-flor-v1.gif';
const VERDE = '#2f4a1c'; // el mismo verde de los correos
const R = { left: 280, top: 40, width: 640, height: 560 };
const { data } = await sharp('public/og-image.png').extract(R).removeAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = R;

// Se recorta el fondo blanco: las imágenes no se invierten en modo oscuro, así que el encabezado
// trae su propio fondo verde y se ve igual en los dos temas.
const TEXTO_DESDE = 405; // debajo de esta fila está la palabra "Matukana"
const rgba = Buffer.alloc(W * H * 4);
for (let p = 0; p < W * H; p++) { data.copy(rgba, p * 4, p * 3, p * 3 + 3); rgba[p * 4 + 3] = 255; }

// Cactus y flor: el blanco que toca el borde es fondo (las espinas blancas quedan encerradas).
const esClaro = (p) => Math.min(data[p * 3], data[p * 3 + 1], data[p * 3 + 2]) > 228;
const fuera = new Uint8Array(W * H), pila = [];
for (let x = 0; x < W; x++) pila.push(x);
for (let y = 0; y < TEXTO_DESDE; y++) pila.push(y * W, y * W + W - 1);
while (pila.length) {
  const p = pila.pop();
  if (p < 0 || p >= W * TEXTO_DESDE || fuera[p] || !esClaro(p)) continue;
  fuera[p] = 1;
  pila.push(p - 1, p + 1, p - W, p + W);
}
// Los dos píxeles del contorno venían mezclados con blanco: se les quita para que no quede halo.
const cerca = (p) => [-2, -1, 1, 2].some((d) => fuera[p + d] || fuera[p + d * W]);
for (let p = 0; p < W * TEXTO_DESDE; p++) {
  if (fuera[p]) { rgba[p * 4 + 3] = 0; continue; }
  if (!cerca(p)) continue;
  const a = Math.min(1, (255 - Math.min(data[p * 3], data[p * 3 + 1], data[p * 3 + 2])) / 160);
  if (a >= 1 || a <= 0) continue;
  for (let c = 0; c < 3; c++) rgba[p * 4 + c] = Math.max(0, Math.min(255, Math.round((data[p * 3 + c] - 255 * (1 - a)) / a)));
  rgba[p * 4 + 3] = Math.round(a * 255);
}
// La palabra pasa a color crema; la opacidad sale de lo oscuro que era cada píxel.
for (let p = W * TEXTO_DESDE; p < W * H; p++) {
  const lum = (data[p * 3] + data[p * 3 + 1] + data[p * 3 + 2]) / 3;
  rgba[p * 4] = 244; rgba[p * 4 + 1] = 241; rgba[p * 4 + 2] = 230;
  rgba[p * 4 + 3] = lum > 245 ? 0 : Math.min(255, Math.round(((255 - lum) / 195) * 255));
}

// La flor se separa por color (rojo, naranja y amarillo) dentro de su recuadro.
const marca = new Uint8Array(W * H);
for (let y = 0; y < 180; y++) for (let x = 230; x < 480; x++) {
  const i = (y * W + x) * 3, [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  if (r > 130 && r > g * 1.1 && r > b * 1.5) marca[y * W + x] = 1;
}
const mascara = marca.map((v, p) => v || marca[p - 1] || marca[p + 1] || marca[p - W] || marca[p + W] || 0);

const fondo = Buffer.from(rgba);
const flor = Buffer.alloc(W * H * 4);
let x0 = W, x1 = 0, y0 = H, y1 = 0;
for (let p = 0; p < W * H; p++) {
  if (!mascara[p] || !rgba[p * 4 + 3]) continue;
  const x = p % W, y = (p / W) | 0;
  rgba.copy(flor, p * 4, p * 4, p * 4 + 4);
  fondo[p * 4 + 3] = 0;
  x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
}
const caja = { left: x0, top: y0, width: x1 - x0 + 1, height: y1 - y0 + 1 };
const florPng = await sharp(flor, { raw: { width: W, height: H, channels: 4 } }).extract(caja).png().toBuffer();

const destello = (x, y, r, color) => `<path transform="translate(${x} ${y}) scale(${r.toFixed(2)})" d="M0-1Q.12-.12 1 0Q.12.12 0 1Q-.12.12-1 0Q-.12-.12 0-1Z" fill="${color}"/>`;
const PUNTOS = [[190, 90, 0, '#f4a62a'], [470, 60, 9, '#f4a62a'], [505, 190, 18, '#e8531f'], [150, 230, 27, '#b9d46a'], [430, 140, 33, '#f7c32e'], [215, 35, 14, '#e8531f']];

// escala de la flor en cada cuadro: quieta → se cierra → florece con rebote → quieta
const escalas = [
  ...Array(10).fill(1), 0.9, 0.72, 0.52, 0.36, 0.24, 0.2, 0.2,
  0.3, 0.48, 0.7, 0.92, 1.08, 1.14, 1.1, 1.02, 0.97, 0.99,
  ...Array(14).fill(1),
];

const dir = mkdtempSync(path.join(tmpdir(), 'flor-'));
for (const [n, s] of escalas.entries()) {
  const w = Math.round(caja.width * s), h = Math.round(caja.height * s);
  const capa = await sharp(florPng).resize(w, h).png().toBuffer();
  const brillos = PUNTOS.map(([x, y, desfase, color]) => {
    const t = (n - desfase + escalas.length) % escalas.length;
    return t < 12 ? destello(x, y, 22 * Math.sin((Math.PI * (t + 1)) / 13), color) : '';
  }).join('');
  const dibujo = await sharp(fondo, { raw: { width: W, height: H, channels: 4 } }).composite([
    { input: capa, left: Math.round(caja.left + (caja.width - w) / 2), top: caja.top + caja.height - h },
    { input: Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${brillos}</svg>`), left: 0, top: 0 },
  ]).png().toBuffer();
  const chico = await sharp(dibujo).resize({ height: 440 }).png().toBuffer();
  await sharp({ create: { width: 840, height: 460, channels: 3, background: VERDE } })
    .composite([{ input: chico, gravity: 'centre' }]).png().toFile(path.join(dir, `${String(n).padStart(3, '0')}.png`));
}
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '12', '-i', path.join(dir, '%03d.png'),
  '-vf', 'split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle',
  '-loop', '0', SALIDA]);
rmSync(dir, { recursive: true });
console.log('listo', SALIDA, caja);
