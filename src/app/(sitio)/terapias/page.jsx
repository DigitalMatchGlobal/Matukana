import React from 'react';
import Therapies from '@/components/Therapies';
import MasSecciones from '@/components/MasSecciones';
import Migas from '@/components/Migas';
import { getTerapias } from '@/lib/catalogo';
import { seoBySection } from '@/lib/seoBySection';

export const revalidate = 60;

const seo = seoBySection.terapias;

// `absolute` porque estos títulos ya traen "Matukana" y la plantilla del layout
// lo agregaría de nuevo.
export const metadata = {
  title: { absolute: seo.title },
  description: seo.description,
  alternates: { canonical: '/terapias' },
  openGraph: {
    title: seo.title,
    description: seo.description,
    url: '/terapias',
  },
};

export default async function Page() {
  const datos = await getTerapias();

  return (
    <>
      <Migas nombre="Terapias" ruta="terapias" />
      <Therapies initialTherapies={datos} as="h1" compact />
      <MasSecciones actual="terapias" />
    </>
  );
}
