'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { Plus, Leaf } from 'lucide-react';
import { supabase } from '@/lib/customSupabaseClient';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import { formatARS } from '@/lib/tienda/dinero';

// Tres productos que todavía no están en el carrito, para sumar sin salir del checkout.
export default function SumaAntesDePagar() {
  const { items, agregar } = useCarrito();
  const [productos, setProductos] = useState([]);

  useEffect(() => {
    let vivo = true;
    supabase.from('products').select('id, slug, name, price_ars, images, is_active, kit_items').order('featured', { ascending: false }).order('name')
      .then(({ data }) => { if (vivo && data) setProductos(data.filter((p) => p.is_active !== false && Number(p.price_ars) > 0)); });
    return () => { vivo = false; };
  }, []);

  const enCarrito = new Set(items.map((i) => i.productId));
  const opciones = productos.filter((p) => !enCarrito.has(p.id)).slice(0, 3);
  if (!opciones.length) return null;

  return (
    <div className="bg-white rounded-2xl border border-stone-100 shadow-sm p-4 sm:p-6" data-testid="suma-antes-de-pagar">
      <h2 className="font-serif font-bold text-lg text-stone-800 mb-4">Sumá algo más antes de pagar</h2>
      <ul className="grid sm:grid-cols-3 gap-3">
        {opciones.map((p) => (
          <li key={p.id} className="flex sm:flex-col gap-3 sm:gap-2 rounded-xl border border-stone-100 p-3">
            <div className="relative h-20 w-20 sm:h-24 sm:w-full shrink-0 rounded-lg bg-stone-50 flex items-center justify-center overflow-hidden">
              {p.images?.[0] ? <Image src={p.images[0]} alt="" fill sizes="(min-width: 640px) 180px, 80px" className="object-contain p-1 mix-blend-multiply" /> : <Leaf size={20} className="text-stone-300" />}
            </div>
            <div className="flex-1 min-w-0 flex flex-col">
              <p className="text-sm font-medium text-stone-800 leading-snug">{p.name}</p>
              <p className="text-sm font-bold text-amber-900 tabular-nums mb-2">{formatARS(p.price_ars)}</p>
              <button type="button" onClick={() => agregar(p, 1, { abrir: false })} aria-label={`Sumar ${p.name}`}
                className="mt-auto inline-flex items-center justify-center gap-1 rounded-full border-2 border-amber-800 text-amber-900 hover:bg-amber-50 py-1.5 text-sm font-medium">
                <Plus size={14} /> Sumar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
