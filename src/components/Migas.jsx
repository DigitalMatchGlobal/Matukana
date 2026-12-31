import { Fragment } from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { TIENDA } from '@/config/tienda';

const SITE = TIENDA.url;

// "Inicio › Productos". Es lo que hoy ocupa el lugar del viejo botón "Volver":
// un "volver" literal falla cuando alguien llega directo desde Google o desde un
// link de WhatsApp (no hay a dónde volver), y las migas dicen siempre dónde estás
// y llevan siempre a un lugar concreto. Además salen como BreadcrumbList para Google.
// `padre` suma un nivel: Inicio › Productos › Aceite de Orégano.
export default function Migas({ nombre, ruta, padre }) {
  const niveles = [
    { name: 'Inicio', href: '/' },
    ...(padre ? [{ name: padre.nombre, href: '/' + padre.ruta }] : []),
    { name: nombre, href: '/' + ruta },
  ];
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: niveles.map((n, i) => ({ '@type': 'ListItem', position: i + 1, name: n.name, item: SITE + n.href })),
  };

  return (
    <nav aria-label="Migas de pan" className="pt-24 px-4">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema) }}
      />
      <ol className="container mx-auto max-w-7xl flex flex-wrap items-center gap-1.5 text-sm text-stone-500">
        {niveles.map((n, i) => {
          const ultimo = i === niveles.length - 1;
          return (
            <Fragment key={n.href}>
              <li aria-current={ultimo ? 'page' : undefined} className={ultimo ? 'font-medium text-amber-900' : undefined}>
                {ultimo ? n.name : <Link href={n.href} className="hover:text-amber-800 transition-colors">{n.name}</Link>}
              </li>
              {!ultimo && <li aria-hidden="true"><ChevronRight size={14} className="text-stone-300" /></li>}
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
