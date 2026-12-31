import React from 'react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CustomCursor from '@/components/ui/CustomCursor';
import VolverArriba from '@/components/VolverArriba';
import CarritoProvider from '@/components/tienda/CarritoProvider';
import CarritoLateral from '@/components/tienda/CarritoLateral';

// Todo lo que rodea al sitio público. /admin queda afuera de este grupo, por
// eso no hereda el header, el footer ni el cursor.
export default function SitioLayout({ children }) {
  return (
    <CarritoProvider>
      <CustomCursor />
      <div className="noise-overlay"></div>

      <div className="min-h-screen bg-stone-50">
        <Header />
        <main>{children}</main>
        <Footer />
      </div>

      <VolverArriba />
      <CarritoLateral />
    </CarritoProvider>
  );
}
