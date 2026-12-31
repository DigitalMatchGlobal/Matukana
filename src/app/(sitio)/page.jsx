import React from 'react';
import Hero from '@/components/Hero';
import AboutAgustin from '@/components/AboutAgustin';
import Products from '@/components/Products';
import Therapies from '@/components/Therapies';
import Experiences from '@/components/Experiences';
import Gallery from '@/components/Gallery';
import Contact from '@/components/Contact';
import { TIENDA } from '@/config/tienda';
import {
  getProductos,
  getTerapias,
  getExperiencias,
  getGaleria,
} from '@/lib/catalogo';

// La copia que arma el servidor se renueva cada 60 s. Las secciones además
// vuelven a pedir los datos en el navegador, así que lo que Agus edita en el
// panel se ve al instante; esto sólo define qué ve Google y qué se pinta primero.
export const revalidate = 60;

// JSON-LD de negocio local. Vive en el server component: sale en el HTML inicial,
// que es donde los crawlers lo leen.
const MATUKANA_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': ['LocalBusiness', 'MassageTherapist'],
  name: 'Matukana',
  image: ['https://www.vivematukana.com/og-image.png'],
  url: 'https://www.vivematukana.com/',
  telephone: '+5493874833177',
  sameAs: ['https://www.instagram.com/vive.matukana/'],
  address: {
    '@type': 'PostalAddress',
    streetAddress: 'Ameghino 653, Hotel Inkai, 2° piso',
    addressLocality: 'Salta',
    addressRegion: 'Salta',
    postalCode: '4400',
    addressCountry: 'AR',
  },
  priceRange: '$$',
  openingHoursSpecification: [
    {
      '@type': 'OpeningHoursSpecification',
      // Horario de TODO el sitio, confirmado por Agus el 2026-11-10 (antes: lunes a viernes de 12 a 20).
      dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
      opens: TIENDA.horario.abre,
      closes: TIENDA.horario.cierra,
    },
  ],
  areaServed: 'Salta, Argentina',
};

export const metadata = {
  title: 'Matukana | Bienestar, masajes y terapias holísticas en Salta',
  description:
    'Masajes terapéuticos, terapias holísticas y medicina natural en el centro de Salta. ' + TIENDA.horario.texto + '. Turnos por WhatsApp.',
  alternates: { canonical: '/' },
};

export default async function HomePage() {
  const [productos, terapias, experiencias, galeria] = await Promise.all([
    getProductos(),
    getTerapias(),
    getExperiencias(),
    getGaleria(),
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(MATUKANA_SCHEMA) }}
      />

      {/* Cada sección ya trae su propio <section id="…">: antes había además un
          <section> envolvente con el mismo id, o sea ids duplicados en el HTML. */}
      <Hero />
      <AboutAgustin />
      <Products initialProducts={productos} />
      <Therapies initialTherapies={terapias} />
      <Experiences initialExperiences={experiencias} />
      <Gallery initialImages={galeria} />
      <Contact />
    </>
  );
}
