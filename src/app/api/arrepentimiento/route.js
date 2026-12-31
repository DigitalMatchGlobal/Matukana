import { NextResponse } from 'next/server';
import { randomBytes } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';
import { limitar } from '@/lib/rateLimit';
import { validarArrepentimiento } from '@/lib/tienda/arrepentimiento';
import { notificarArrepentimiento } from '@/lib/tienda/notificaciones';

const json = (cuerpo, status = 200) => NextResponse.json(cuerpo, { status, headers: { 'Cache-Control': 'no-store' } });

export async function POST(request) {
  const lim = await limitar('arrepentimiento', request);
  if (!lim.permitido) return json({ ok: false, message: 'Hiciste varios envíos seguidos. Probá en unos minutos o escribinos por WhatsApp.' }, 429);
  let body;
  try { body = await request.json(); } catch { return json({ ok: false, message: 'No pudimos leer la solicitud.' }, 400); }
  const v = validarArrepentimiento(body);
  if (!v.ok) return json({ ok: false, errores: v.errores, message: 'Revisá los campos marcados.' }, 400);

  const falla = json({ ok: false, message: 'No pudimos registrar la solicitud. Escribinos por WhatsApp y la tomamos igual.' }, 500);
  let supabase;
  try { supabase = getSupabaseAdmin(); } catch (e) { console.error('[arrepentimiento]', e.message); return falla; }

  const code = 'ARR-' + randomBytes(4).toString('hex').toUpperCase();
  const { error } = await supabase.from('withdrawals').insert({ code, ...v.datos });
  if (error) { console.error('[arrepentimiento]', error.message); return falla; }

  // El código ya se muestra en pantalla: un correo que falle no puede hacer fallar la solicitud.
  try { await notificarArrepentimiento({ supabase, solicitud: { code, ...v.datos } }); }
  catch (e) { console.error('[arrepentimiento] correos:', e.message); }
  return json({ ok: true, code }, 201);
}
