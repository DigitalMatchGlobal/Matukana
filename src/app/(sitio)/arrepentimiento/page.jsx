import React from 'react';
import PaginaLegal from '@/components/legales/PaginaLegal';
import FormArrepentimiento from '@/components/legales/FormArrepentimiento';

export const metadata = { title: 'Botón de arrepentimiento', alternates: { canonical: '/arrepentimiento' } };

export default function Arrepentimiento() {
  return (
    <PaginaLegal titulo="Botón de arrepentimiento">
      <p>Tenés 10 días corridos desde que recibís el producto para arrepentirte de la compra, sin costo.</p>
      <FormArrepentimiento />
    </PaginaLegal>
  );
}
