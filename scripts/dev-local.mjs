// Levanta el sitio contra la base LOCAL (supabase start), nunca contra produccion, y junto
// con un MercadoPago FALSO para poder probar la tienda de punta a punta sin credenciales.
// Lee las llaves del stack en el momento: no hay archivo de llaves que mantener ni que
// pueda quedar apuntando a otro lado. Las variables de entorno del proceso le ganan a
// cualquier .env.local, asi que el .env.local (produccion) no interfiere.
import { execSync, spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { iniciarMpFalso } from './mp-falso.mjs';
import { asegurarAdminLocal } from './admin-local.mjs';

const PUERTO = process.env.PORT || '3021';
const PUERTO_MP = Number(process.env.MP_FALSO_PORT || 4555);
// Credenciales de DESARROLLO: no sirven para nada fuera de esta maquina.
const MP_TOKEN = 'TEST-local';
const MP_SECRETO = 'local-webhook-secret';

let env;
try {
  env = Object.fromEntries(
    execSync('supabase status -o env', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .split('\n')
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
      .filter(Boolean)
      .map((m) => [m[1], m[2]])
  );
} catch {
  console.error('\n✗ No hay stack local. Levantalo primero:  npm run stack:up\n');
  process.exit(1);
}

const url = env.API_URL;
if (!url || !/^(http:\/\/)?(127\.0\.0\.1|localhost)/.test(url)) {
  console.error('\n✗ API_URL no parece local (' + url + '). Me niego a seguir.\n');
  process.exit(1);
}

// `supabase db reset` borra los usuarios: sin esto el panel local quedaba sin nadie que pudiera entrar.
await asegurarAdminLocal();

// MP_PRUEBA=1 → en vez del MercadoPago falso usa el REAL con las credenciales de PRUEBA de
// ~/.dmg-ops/matukana-mp.env (nunca las de producción). Sirve para ver el formulario de tarjeta.
// El aviso (webhook) de MercadoPago no puede llegar a localhost.
const prueba = process.env.MP_PRUEBA === '1';
let credenciales = {};
if (prueba) {
  const archivo = Object.fromEntries(
    readFileSync(join(homedir(), '.dmg-ops', 'matukana-mp.env'), 'utf8').split('\n')
      .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*"?([^"#]*?)"?\s*$/)).filter(Boolean).map((m) => [m[1], m[2]]));
  if (!archivo.MP_TEST_ACCESS_TOKEN || !archivo.MP_TEST_PUBLIC_KEY) { console.error('\n✗ Faltan las credenciales de prueba.\n'); process.exit(1); }
  credenciales = {
    MP_API_BASE: '',
    MP_ACCESS_TOKEN: archivo.MP_TEST_ACCESS_TOKEN,
    NEXT_PUBLIC_MP_PUBLIC_KEY: archivo.MP_TEST_PUBLIC_KEY,
    MP_SANDBOX: 'true',
  };
}

const mp = await iniciarMpFalso({ port: PUERTO_MP, token: MP_TOKEN, secreto: MP_SECRETO });
console.log('\n▶ Sitio en http://localhost:' + PUERTO + '  ·  base LOCAL ' + url + '  ·  panel: dev@matukana.local');
console.log(prueba
  ? '▶ MercadoPago REAL en modo PRUEBA (formulario de tarjeta incluido)\n'
  : '▶ MercadoPago FALSO en http://localhost:' + PUERTO_MP + '  (no es el real: ver scripts/mp-falso.mjs)\n');

spawn('npx', ['next', 'dev', '-p', PUERTO], {
  stdio: 'inherit',
  env: {
    ...process.env,
    RATE_LIMIT_OFF: '1', // las pruebas comparten IP; el límite se prueba aparte (src/app/api/limites.test.js)
    NEXT_PUBLIC_SUPABASE_URL: url,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: env.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: env.SERVICE_ROLE_KEY,
    MP_API_BASE: 'http://localhost:' + PUERTO_MP,
    MP_ACCESS_TOKEN: MP_TOKEN,
    MP_WEBHOOK_SECRET: MP_SECRETO,
    ORDER_LOOKUP_SECRET: 'local-order-secret',
    NEXT_PUBLIC_SITE_URL: 'http://localhost:' + PUERTO,
    // Correos: nunca salen de verdad desde local, van al falso.
    RESEND_API_KEY: 'local',
    RESEND_API_BASE: 'http://localhost:' + PUERTO_MP,
    NEXT_PUBLIC_MP_PUBLIC_KEY: '',
    ...credenciales,
    // carpeta de build propia: si no, comparte .next con el server de produccion y se corrompen
    DIST_DIR: prueba ? '.next-mpprueba' : '.next-local',
  },
}).on('exit', (c) => { mp.cerrar(); process.exit(c ?? 0); });
