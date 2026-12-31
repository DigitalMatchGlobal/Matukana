import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import { Truck, MapPin, Leaf } from 'lucide-react';
import Migas from '@/components/Migas';
import GaleriaProducto from '@/components/tienda/GaleriaProducto';
import ComprarProducto from '@/components/tienda/ComprarProducto';
import { getProductoPorSlug, getSlugsProductos, getProductos, getProductosPorIds } from '@/lib/catalogo';
import { formatARS } from '@/lib/tienda/dinero';
import { componentesDe, detalleKit } from '@/lib/tienda/kits';
import { TIENDA } from '@/config/tienda';

// Se arma en el servidor y se renueva cada 60 s. Los productos nuevos que se agregan después del
// build también funcionan (dynamicParams): se generan la primera vez que alguien los pide.
export const revalidate = 60;
export const dynamicParams = true;

export async function generateStaticParams() {
  return (await getSlugsProductos()).map(({ slug }) => ({ slug }));
}

const recortar = (t, n) => {
  const s = String(t || '').replace(/\s+/g, ' ').trim();
  return s.length <= n ? s : s.slice(0, n - 1).replace(/\s+\S*$/, '') + '…';
};

// La foto para las vistas previas (WhatsApp, redes) pasa por el optimizador de Next: el original
// puede pesar varios MB y WhatsApp descarta las imágenes de más de ~300 KB (regla de la casa:
// og:image <= 250 KB, ~1200 px de ancho).
const imagenSocial = (imagenes) => {
  const u = Array.isArray(imagenes) ? imagenes.find((x) => typeof x === 'string') : null;
  return u ? '/_next/image?url=' + encodeURIComponent(u) + '&w=1200&q=75' : null;
};

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const p = await getProductoPorSlug(slug);
  if (!p) return { title: 'Producto no encontrado', robots: { index: false, follow: false } };

  const titulo = p.name + ' | Matukana (Salta)';
  const descripcion = recortar(p.description, 150) + (Number(p.price_ars) > 0 ? ' ' + formatARS(p.price_ars) + '. Envíos a todo el país.' : '');
  const img = imagenSocial(p.images);
  return {
    title: { absolute: titulo },
    description: descripcion,
    alternates: { canonical: '/productos/' + p.slug },
    openGraph: { type: 'website', title: titulo, description: descripcion, url: '/productos/' + p.slug, ...(img ? { images: [{ url: img }] } : {}) },
    twitter: { card: img ? 'summary_large_image' : 'summary', title: titulo, description: descripcion, ...(img ? { images: [img] } : {}) },
  };
}

export default async function ProductoPage({ params }) {
  const { slug } = await params;
  const p = await getProductoPorSlug(slug);
  if (!p) notFound();

  const comprable = Number(p.price_ars) > 0;
  const imagenes = Array.isArray(p.images) ? p.images.filter((u) => typeof u === 'string') : [];
  const url = TIENDA.url + '/productos/' + p.slug;

  // "Otros productos": que quien llega por una búsqueda siga mirando, y enlaces internos para Google.
  const todos = (await getProductos()) || [];
  const otros = todos.filter((x) => x.slug && x.slug !== p.slug).slice(0, 3);

  const idsKit = componentesDe(p).map((c) => c.product_id);
  const kit = idsKit.length ? detalleKit(p, await getProductosPorIds(idsKit)) : null;

  const schema = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: recortar(p.description, 500),
    sku: p.slug,
    url,
    ...(imagenes.length ? { image: imagenes } : {}),
    brand: { '@type': 'Brand', name: TIENDA.nombre },
    ...(comprable ? {
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: TIENDA.moneda,
        price: String(Number(p.price_ars)),
        // Agus: "siempre hay stock de todos los productos"
        availability: 'https://schema.org/InStock',
        itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: TIENDA.nombre },
      },
    } : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }} />
      <Migas nombre={p.name} ruta={'productos/' + p.slug} padre={{ nombre: 'Productos', ruta: 'productos' }} />

      <section className="pt-6 pb-20 px-4 bg-stone-50">
        <div className="container mx-auto max-w-6xl grid lg:grid-cols-2 gap-10 lg:gap-14 items-start">
          <GaleriaProducto imagenes={imagenes} nombre={p.name} />

          <div>
            <h1 className="text-3xl md:text-4xl font-serif font-bold text-amber-900 leading-tight mb-3">{p.name}</h1>
            <p className="text-3xl font-bold text-amber-900 mb-5 tabular-nums">{comprable ? formatARS(p.price_ars) : p.price}</p>
            {kit && (
              <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                <p className="font-serif font-bold text-amber-900 mb-2">El kit trae</p>
                <ul className="text-sm text-stone-700 space-y-1">
                  {kit.lineas.map((l) => <li key={l.id}>{l.quantity} × {l.name}</li>)}
                </ul>
                {kit.ahorro > 0 && <p className="mt-2 text-sm font-semibold text-emerald-700">Ahorrás {formatARS(kit.ahorro)} frente a comprarlos por separado.</p>}
              </div>
            )}
            {p.description && <p className="text-stone-600 leading-relaxed whitespace-pre-line mb-5">{p.description}</p>}

            {p.use_text && (
              <div className="mb-6 flex items-start gap-2.5 p-4 bg-white rounded-xl border border-stone-100">
                <Leaf size={16} className="text-green-600 mt-0.5 shrink-0" />
                <p className="text-sm text-stone-600 leading-relaxed"><span className="font-bold text-stone-700">Uso: </span><span className="italic">{p.use_text}</span></p>
              </div>
            )}

            <ComprarProducto producto={{ id: p.id, slug: p.slug, name: p.name, price_ars: p.price_ars, images: p.images, kit_items: p.kit_items }} />

            <div className="mt-8 rounded-2xl border border-stone-200 bg-white p-5 space-y-3 text-sm text-stone-600">
              <p className="font-serif font-bold text-stone-800">Cómo te llega</p>
              <p className="flex items-start gap-2.5"><MapPin size={16} className="mt-0.5 shrink-0 text-amber-700" /><span><b>En la ciudad de Salta, gratis.</b> {TIENDA.plazos.entregaLocal}</span></p>
              <p className="flex items-start gap-2.5"><Truck size={16} className="mt-0.5 shrink-0 text-amber-700" /><span><b>A todo el país</b> por Correo Argentino o Andreani. {TIENDA.plazos.despacho} Gratis desde {formatARS(TIENDA.envioInterior.gratisDesde)}.</span></p>
            </div>

            {p.details && (
              <div className="mt-8">
                <h2 className="font-serif font-bold text-lg text-amber-900 mb-2">Más información</h2>
                <p className="text-stone-600 leading-relaxed whitespace-pre-line">{p.details}</p>
              </div>
            )}
          </div>
        </div>

        {otros.length > 0 && (
          <div className="container mx-auto max-w-6xl mt-20">
            <h2 className="text-2xl font-serif font-bold text-amber-900 mb-6">Otros productos</h2>
            <ul className="grid sm:grid-cols-3 gap-5">
              {otros.map((o) => {
                const foto = Array.isArray(o.images) ? o.images.find((x) => typeof x === 'string') : null;
                return (
                  <li key={o.id}>
                    <Link href={'/productos/' + o.slug} className="group flex items-center gap-4 p-4 bg-white rounded-2xl border border-stone-100 hover:border-amber-300 hover:shadow-md transition-all">
                      <div className="relative h-16 w-16 shrink-0 rounded-xl bg-stone-50 overflow-hidden">
                        {foto ? <Image src={foto} alt="" fill sizes="64px" className="object-contain p-1 mix-blend-multiply" /> : <Leaf className="m-auto text-stone-300" />}
                      </div>
                      <div className="min-w-0">
                        <p className="font-serif font-bold text-amber-900 leading-snug group-hover:underline underline-offset-4 line-clamp-2">{o.name}</p>
                        <p className="text-sm text-stone-500 tabular-nums">{Number(o.price_ars) > 0 ? formatARS(o.price_ars) : o.price}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </>
  );
}
