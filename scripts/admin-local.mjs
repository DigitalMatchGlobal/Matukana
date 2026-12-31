// Asegura que exista el usuario admin de la base LOCAL (dev@matukana.local).
// `supabase db reset` borra los usuarios de Auth, asi que despues de cada reset el panel
// quedaba sin nadie que pudiera entrar. Es idempotente: si ya existe, no hace nada.
// Se niega a correr contra algo que no sea local.
import { execSync } from 'node:child_process';

export const ADMIN_LOCAL = { email: 'dev@matukana.local', password: 'dev-local-123456' };

export async function asegurarAdminLocal() {
  const env = Object.fromEntries(
    execSync('supabase status -o env', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n')
      .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/)).filter(Boolean).map((m) => [m[1], m[2]]),
  );
  if (!/127\.0\.0\.1|localhost/.test(env.API_URL || '')) throw new Error('La base no es local (' + env.API_URL + ')');
  const r = await fetch(env.API_URL + '/auth/v1/admin/users', {
    method: 'POST',
    headers: { apikey: env.SERVICE_ROLE_KEY, Authorization: 'Bearer ' + env.SERVICE_ROLE_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...ADMIN_LOCAL, email_confirm: true }),
  });
  if (r.ok) return 'creado';
  const j = await r.json().catch(() => ({}));
  if (/already|registered|exists/i.test(JSON.stringify(j))) return 'ya existia';
  throw new Error('No se pudo crear el admin local: ' + JSON.stringify(j));
}

// Ejecucion directa: node scripts/admin-local.mjs
if (import.meta.url === 'file://' + process.argv[1]) {
  console.log('Admin local ' + ADMIN_LOCAL.email + ': ' + (await asegurarAdminLocal()));
}
