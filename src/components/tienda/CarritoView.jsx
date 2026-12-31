'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import AvisosCarrito from '@/components/tienda/AvisosCarrito';
import BarraEnvio from '@/components/tienda/BarraEnvio';
import CompraSegura from '@/components/tienda/CompraSegura';
import LineaCarrito from '@/components/tienda/LineaCarrito';
import { formatARS } from '@/lib/tienda/dinero';
import { TIENDA } from '@/config/tienda';

export default function CarritoView() {
  const { items, listo, subtotal, unidades, conciliarConCatalogo } = useCarrito();
  const [cambios, setCambios] = useState([]);

  // Al abrir el carrito se compara con el catálogo de hoy (precios y bajas).
  useEffect(() => {
    if (!listo) return;
    conciliarConCatalogo().then(setCambios);
    // sólo al abrir: conciliar actualiza `items` y no queremos un bucle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo]);

  return (
    <section className="pt-28 pb-24 px-4 bg-stone-50 min-h-[70vh]">
      <div className="container mx-auto max-w-5xl">
        <h1 className="text-3xl md:text-4xl font-serif font-bold text-amber-900 mb-8">Tu carrito</h1>

        <AvisosCarrito cambios={cambios} />

        {!listo ? (
          <div className="flex justify-center py-24" role="status" aria-label="Cargando el carrito">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-900" />
          </div>
        ) : items.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-3xl border border-stone-100">
            <div className="inline-flex p-4 rounded-full bg-amber-100/60 text-amber-800 mb-5"><ShoppingBag size={28} /></div>
            <h2 className="text-xl font-serif font-bold text-stone-800 mb-2">Tu carrito está vacío</h2>
            <p className="text-stone-500 mb-8">Mirá los productos y agregá lo que te guste.</p>
            <Button asChild className="bg-amber-800 hover:bg-amber-900 text-white rounded-full px-8 py-6">
              <Link href="/productos">Ver productos</Link>
            </Button>
          </div>
        ) : (
          <div className="grid lg:grid-cols-3 gap-8 items-start">
            <ul className="lg:col-span-2 space-y-4">
              {items.map((i) => <LineaCarrito key={i.productId} item={i} />)}
            </ul>

            <aside className="lg:sticky lg:top-28 p-6 bg-white rounded-2xl border border-stone-100 shadow-sm">
              <h2 className="font-serif font-bold text-lg text-stone-800 mb-4">Resumen</h2>
              <div className="flex justify-between text-stone-600 mb-1.5"><span>Subtotal</span><span className="tabular-nums">{formatARS(subtotal)}</span></div>
              <p className="text-xs text-stone-500 mb-5">El envío se calcula en el siguiente paso, según cómo lo quieras recibir.</p>

              <div className="mb-5 rounded-xl bg-stone-50 border border-stone-100 p-3"><BarraEnvio subtotal={subtotal} cantidad={unidades} /></div>

              <div className="flex justify-between items-baseline pt-4 border-t border-stone-100 mb-5">
                <span className="font-semibold text-stone-700">Total parcial</span>
                <span className="text-2xl font-bold text-amber-900 tabular-nums">{formatARS(subtotal)}</span>
              </div>

              <Button asChild className="w-full bg-amber-800 hover:bg-amber-900 text-white rounded-full py-6 text-base shadow-lg shadow-amber-900/10">
                <Link href="/checkout">Continuar con la compra <ArrowRight size={18} className="ml-2" /></Link>
              </Button>
              <div className="mt-4"><CompraSegura compacto /></div>
              <Link href="/productos" className="block text-center mt-4 text-sm text-stone-500 hover:text-amber-800">Seguir comprando</Link>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}
