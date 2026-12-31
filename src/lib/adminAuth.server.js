import { getSupabaseAdmin } from '@/lib/supabaseAdmin.server';

// Las rutas del panel exigen la sesión del admin. En esta base no hay cuentas de clientes: un
// usuario autenticado es el admin, igual que en las políticas RLS.
export async function sesionAdmin(request) {
  const token = (request.headers.get('authorization') || '').replace(/^Bearer /i, '');
  if (!token) return { error: 'sin_sesion', status: 401 };
  let supabase;
  try { supabase = getSupabaseAdmin(); } catch { return { error: 'configuracion', status: 500 }; }
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data?.user) return { error: 'sin_sesion', status: 401 };
  return { supabase };
}
