import Link from 'next/link';
import { Sprout, Sparkles, MapPin, Home } from 'lucide-react';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import CarritoProvider from '@/components/tienda/CarritoProvider';
import CarritoLateral from '@/components/tienda/CarritoLateral';

export const metadata = {
  title: 'Página no encontrada',
  description: 'La dirección que buscás no existe en Matukana.',
};

const SALIDAS = [
  { href: '/productos', titulo: 'Productos', Icono: Sprout },
  { href: '/terapias', titulo: 'Terapias', Icono: Sparkles },
  { href: '/experiencias', titulo: 'Experiencias', Icono: MapPin },
];

// Antes un 404 caía en la pantalla pelada de Next: sin header y sin un solo link,
// o sea un callejón sin salida. Está fuera del grupo (sitio), así que trae su
// propio Header y Footer. Next le pone el status 404 y el noindex solo.
export default function NotFound() {
  // El Header muestra el carrito, así que necesita su provider: esta página está FUERA del grupo
  // (sitio) y no lo hereda. Sin esto, cualquier URL inexistente daba 500 en vez de 404.
  return (
    <CarritoProvider>
    <div className="min-h-screen bg-stone-50 flex flex-col">
      <Header />

      <main className="flex-1 flex items-center justify-center px-4 pt-28 pb-20">
        <div className="max-w-xl text-center">
          <p className="text-sm font-bold uppercase tracking-widest text-amber-700 mb-3">Error 404</p>
          <h1 className="text-4xl md:text-5xl font-serif font-bold text-amber-900 mb-4">
            No encontramos esa página
          </h1>
          <p className="text-stone-600 text-lg leading-relaxed mb-10">
            Puede que el enlace esté viejo o tenga un error. Desde acá podés ir a donde quieras.
          </p>

          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-amber-800 hover:bg-amber-900 text-white font-medium shadow-lg shadow-amber-900/10 transition-all hover:-translate-y-0.5"
          >
            <Home size={18} />
            Volver al inicio
          </Link>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {SALIDAS.map(({ href, titulo, Icono }) => (
              <Link
                key={href}
                href={href}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border-2 border-stone-200 text-stone-700 hover:border-amber-600 hover:text-amber-800 hover:bg-amber-50 font-medium transition-all"
              >
                <Icono size={16} />
                {titulo}
              </Link>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
      <CarritoLateral />
    </CarritoProvider>
  );
}
