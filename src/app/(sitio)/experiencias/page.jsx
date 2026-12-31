import React from 'react';
import Experiences from '@/components/Experiences';
import MasSecciones from '@/components/MasSecciones';
import Migas from '@/components/Migas';
import { getExperiencias } from '@/lib/catalogo';
import { seoBySection } from '@/lib/seoBySection';

export const revalidate = 60;

const seo = seoBySection.experiencias;

// `absolute` porque estos títulos ya traen "Matukana" y la plantilla del layout
// lo agregaría de nuevo.
export const metadata = {
  title: { absolute: seo.title },
  description: seo.description,
  alternates: { canonical: '/experiencias' },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: '/experiencias',
  },
};

export default async function Page() {
  const datos = await getExperiencias();

  return (
    <>
      <Migas nombre="Experiencias" ruta="experiencias" />
      <Experiences initialExperiences={datos} as="h1" compact />
      <MasSecciones actual="experiencias" />
    </>
  );
}
