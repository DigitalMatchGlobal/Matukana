import { getSlugsProductos } from '@/lib/catalogo';
import { TIENDA } from '@/config/tienda';

// Antes era un archivo estático (public/sitemap.xml) que había que acordarse de actualizar. Ahora se
// arma solo: cada producto activo aparece, y uno dado de baja desaparece. Se renueva cada hora.
export const revalidate = 3600;

export default async function sitemap() {
  const base = TIENDA.url;
  const fijas = [
    { url: base + '/', changeFrequency: 'weekly', priority: 1 },
    { url: base + '/productos', changeFrequency: 'weekly', priority: 0.9 },
    { url: base + '/terapias', changeFrequency: 'monthly', priority: 0.8 },
    { url: base + '/experiencias', changeFrequency: 'weekly', priority: 0.8 },
    { url: base + '/terminos', changeFrequency: 'yearly', priority: 0.3 },
    { url: base + '/privacidad', changeFrequency: 'yearly', priority: 0.3 },
  ];
  const productos = (await getSlugsProductos()).map(({ slug, creado }) => ({
    url: base + '/productos/' + slug,
    lastModified: creado ? new Date(creado) : undefined,
    changeFrequency: 'weekly',
    priority: 0.7,
  }));
  return [...fijas, ...productos];
}
