import Link from 'next/link';
import { Sprout, Sparkles, MapPin, ArrowRight } from 'lucide-react';

const SECCIONES = [
  {
    ruta: 'productos',
    titulo: 'Productos',
    texto: 'Aceites, ungüentos y preparados artesanales.',
    Icono: Sprout,
  },
  {
    ruta: 'terapias',
    titulo: 'Terapias',
    texto: 'Masajes terapéuticos y abordajes holísticos.',
    Icono: Sparkles,
  },
  {
    ruta: 'experiencias',
    titulo: 'Experiencias',
    texto: 'Caminatas y vivencias en la naturaleza.',
    Icono: MapPin,
  },
];

// Cierre de cada página de sección: lleva a las otras dos. Sirve a quien
// recorre el sitio y le da a Google enlaces internos entre las secciones.
export default function MasSecciones({ actual }) {
  const otras = SECCIONES.filter((s) => s.ruta !== actual);

  return (
    <section className="py-20 px-4 bg-white border-t border-stone-100">
      <div className="container mx-auto max-w-4xl">
        <h2 className="text-center text-2xl font-serif font-bold text-amber-900 mb-10">
          Seguí explorando
        </h2>

        <div className="grid sm:grid-cols-2 gap-6">
          {otras.map(({ ruta, titulo, texto, Icono }) => (
            <Link
              key={ruta}
              href={`/${ruta}`}
              className="group flex items-center gap-5 p-6 rounded-2xl border border-stone-200 bg-stone-50/50 hover:border-amber-300 hover:bg-amber-50/50 transition-all duration-300"
            >
              <div className="shrink-0 p-3 rounded-full bg-amber-100/60 text-amber-800">
                <Icono size={22} />
              </div>
              <div className="flex-1">
                <div className="font-serif font-bold text-lg text-amber-900">{titulo}</div>
                <p className="text-sm text-stone-600 leading-snug">{texto}</p>
              </div>
              <ArrowRight
                size={18}
                className="text-stone-400 group-hover:text-amber-700 group-hover:translate-x-1 transition-all"
              />
            </Link>
          ))}
        </div>

        <p className="text-center mt-10 text-sm text-stone-500">
          ¿Tenés dudas?{' '}
          <Link href="/#contacto" className="text-amber-800 font-semibold hover:underline">
            Escribinos
          </Link>{' '}
          o volvé al{' '}
          <Link href="/" className="text-amber-800 font-semibold hover:underline">
            inicio
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
