// Lectura del catálogo desde el SERVIDOR (server components).
//
// Por qué existe: hasta ahora productos, terapias, experiencias y galería se
// buscaban en un useEffect del navegador, así que el HTML que recibía Google
// venía sin ellos. Acá se leen al renderizar y viajan en el HTML.
//
// Es un cliente aparte de `customSupabaseClient.js` (que es 'use client' y no se
// puede invocar desde un server component). Usa la anon key: el catálogo es de
// lectura pública y lo garantiza la RLS, no el secreto de la key.
//
// Si algo falla devuelve `null` —no `[]`— a propósito: las secciones interpretan
// `null` como "no hay datos del servidor" y los piden ellas mismas desde el
// navegador, como siempre. Un fallo acá nunca deja una sección vacía.

import { createClient } from '@supabase/supabase-js';

function cliente() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

// La columna `is_active` la agrega la migración de la tienda. Si el código se despliega ANTES de
// aplicarla en producción, la consulta con el filtro falla (42703: columna inexistente) y la tienda
// quedaría vacía. Para que un deploy en mal orden no vacíe el catálogo, se cae a la consulta vieja.
const faltaColumna = (e) => e?.code === '42703' || /is_active|slug|price_ars/.test(e?.message || '');

async function leer(tabla, ordenes, { soloActivos = false } = {}) {
  const c = cliente();
  if (!c) return null;
  try {
    const consulta = (filtrar) => {
      let q = c.from(tabla).select('*');
      if (filtrar) q = q.eq('is_active', true);
      for (const [col, asc] of ordenes) q = q.order(col, { ascending: asc });
      return q;
    };
    let { data, error } = await consulta(soloActivos);
    if (error && soloActivos && faltaColumna(error)) ({ data, error } = await consulta(false));
    if (error) {
      console.warn(`[catalogo] ${tabla}:`, error.message);
      return null;
    }
    return data;
  } catch (e) {
    console.warn(`[catalogo] ${tabla}:`, e?.message);
    return null;
  }
}

// Mismo orden que usaban las secciones en el navegador.
export const getProductos = () =>
  leer('products', [['featured', false], ['created_at', false]], { soloActivos: true });
export const getTerapias = () => leer('therapies', [['name', true]]);
export const getExperiencias = () => leer('experiences', [['date', true]]);
export const getGaleria = () => leer('gallery', [['created_at', false]]);

/** Los componentes de un kit, estén o no visibles en la tienda (se muestran dentro del kit). */
export async function getProductosPorIds(ids) {
  const c = cliente();
  if (!c || !ids.length) return [];
  const { data, error } = await c.from('products').select('id, name, price_ars').in('id', ids);
  if (error) console.warn('[catalogo] kit:', error.message);
  return data || [];
}

/** Datos legales del vendedor (se cargan en /admin → Ajustes). */
export async function getVendedor() {
  const c = cliente();
  const { data } = c ? await c.from('store_settings').select('seller_name, seller_tax_id, seller_address, contact_email').eq('id', 1).maybeSingle() : {};
  return {
    nombre: data?.seller_name || '', cuit: data?.seller_tax_id || '', domicilio: data?.seller_address || '',
    correo: data?.contact_email || 'info@vivematukana.com',
  };
}

/** Un producto por su dirección (slug). Devuelve null si no existe o está dado de baja. */
export async function getProductoPorSlug(slug) {
  const c = cliente();
  if (!c || !/^[a-z0-9-]{1,120}$/.test(String(slug || ''))) return null;
  try {
    const { data, error } = await c.from('products').select('*').eq('slug', slug).eq('is_active', true).maybeSingle();
    if (error) { console.warn('[catalogo] producto:', error.message); return null; }
    return data;
  } catch (e) {
    console.warn('[catalogo] producto:', e?.message);
    return null;
  }
}

export async function getSlugsProductos() {
  const filas = await leer('products', [['created_at', false]], { soloActivos: true });
  return (filas || []).filter((p) => p.slug).map((p) => ({ slug: p.slug, creado: p.created_at }));
}
