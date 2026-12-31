import { createClient } from '@supabase/supabase-js';

// Cliente con la service_role: IGNORA la RLS. Es el único que puede crear pedidos y leerlos.
// SÓLO para código de servidor (rutas /api). Nunca importarlo desde un componente de cliente,
// y la variable SUPABASE_SERVICE_ROLE_KEY nunca lleva el prefijo NEXT_PUBLIC_.
let cliente;

export function getSupabaseAdmin() {
  if (typeof window !== 'undefined') throw new Error('supabaseAdmin es sólo para el servidor');
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Falta NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY');
  cliente ??= createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  return cliente;
}
