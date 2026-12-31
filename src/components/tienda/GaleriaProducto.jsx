'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { Leaf } from 'lucide-react';

// Foto principal + miniaturas. Las miniaturas son botones reales (se llega con teclado) y
// avisan cuál está activa.
export default function GaleriaProducto({ imagenes, nombre }) {
  // Una foto que no carga (el archivo se borró del Storage, la URL está mal) se OCULTA en vez de
  // mostrar un ícono roto: pasa de verdad en los datos de Matukana. Las tarjetas sólo muestran la
  // primera foto y nadie lo había visto; esta página muestra todas.
  const [rotas, setRotas] = useState(() => new Set());
  const marcarRota = (u) => setRotas((prev) => (prev.has(u) ? prev : new Set(prev).add(u)));
  const lista = (Array.isArray(imagenes) ? imagenes.filter((u) => typeof u === 'string' && u) : []).filter((u) => !rotas.has(u));
  const [indice, setActual] = useState(0);
  const actual = Math.min(indice, Math.max(0, lista.length - 1));

  if (!lista.length) {
    return (
      <div className="aspect-square rounded-3xl bg-stone-100 flex items-center justify-center text-stone-300" aria-label="Sin foto">
        <Leaf size={56} />
      </div>
    );
  }

  return (
    <div>
      <div className="relative aspect-square rounded-3xl bg-gradient-to-b from-stone-50 to-white border border-stone-100 overflow-hidden">
        <Image
          key={lista[actual]}
          src={lista[actual]}
          alt={nombre}
          fill
          priority={actual === 0}
          onError={() => marcarRota(lista[actual])}
          sizes="(min-width: 1024px) 560px, 100vw"
          className="object-contain p-6 mix-blend-multiply"
        />
      </div>

      {lista.length > 1 && (
        <ul className="flex flex-wrap gap-3 mt-4" aria-label="Fotos del producto">
          {lista.map((u, n) => (
            <li key={u}>
              <button
                type="button"
                onClick={() => setActual(n)}
                aria-label={`Ver la foto ${n + 1} de ${lista.length}`}
                aria-current={n === actual ? 'true' : undefined}
                className={'relative h-20 w-20 rounded-xl overflow-hidden border-2 bg-white transition-colors ' + (n === actual ? 'border-amber-700' : 'border-stone-200 hover:border-stone-300')}
              >
                <Image src={u} alt="" fill sizes="80px" onError={() => marcarRota(u)} className="object-contain p-1 mix-blend-multiply" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
