'use client';

import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Minus, Plus, Trash2, Leaf } from 'lucide-react';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import { formatARS } from '@/lib/tienda/dinero';
import { TIENDA } from '@/config/tienda';

// Un producto del carrito, con cantidad y quitar. `onNavegar` cierra el panel lateral al ir al producto.
export default function LineaCarrito({ item: i, onNavegar }) {
  const { cambiarCantidad, quitar } = useCarrito();
  return (
    <li className="flex gap-3 sm:gap-4 p-3 sm:p-4 bg-white rounded-2xl border border-stone-100 shadow-sm">
      <div className="relative h-20 w-20 shrink-0 rounded-xl bg-gradient-to-b from-stone-50 to-white flex items-center justify-center overflow-hidden">
        {i.image
          ? <Image src={i.image} alt={i.name} fill sizes="80px" className="object-contain p-1 mix-blend-multiply" />
          : <Leaf className="text-stone-300" size={26} />}
      </div>

      <div className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-serif font-bold text-amber-900 leading-snug">
            {i.slug ? <Link href={`/productos/${i.slug}`} onClick={onNavegar} className="hover:underline underline-offset-4">{i.name}</Link> : i.name}
          </h3>
          <button type="button" onClick={() => quitar(i.productId)} aria-label={`Quitar ${i.name} del carrito`}
            className="shrink-0 p-2 -mr-2 -mt-1 text-stone-400 hover:text-red-600 hover:bg-red-50 rounded-full transition-colors">
            <Trash2 size={17} />
          </button>
        </div>
        <p className="text-sm text-stone-500 mt-0.5">{formatARS(i.price)} c/u{i.kit ? ` · Kit de ${i.unidades} productos` : ''}</p>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50">
            <button type="button" onClick={() => cambiarCantidad(i.productId, i.quantity - 1)} aria-label={`Una unidad menos de ${i.name}`}
              className="h-9 w-9 flex items-center justify-center text-stone-600 hover:text-amber-900 rounded-l-full"><Minus size={15} /></button>
            <span className="w-8 text-center text-sm font-semibold tabular-nums" aria-live="polite" aria-label={`${i.quantity} unidades`}>{i.quantity}</span>
            <button type="button" onClick={() => cambiarCantidad(i.productId, i.quantity + 1)} aria-label={`Una unidad más de ${i.name}`}
              disabled={i.quantity >= TIENDA.limites.maxCantidadPorLinea}
              className="h-9 w-9 flex items-center justify-center text-stone-600 hover:text-amber-900 rounded-r-full disabled:opacity-30"><Plus size={15} /></button>
          </div>
          <p className="font-bold text-amber-900 tabular-nums">{formatARS(i.price * i.quantity)}</p>
        </div>
      </div>
    </li>
  );
}
