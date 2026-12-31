'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import * as Dialog from '@radix-ui/react-dialog';
import { X, ShoppingBag, ArrowRight } from 'lucide-react';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import AvisosCarrito from '@/components/tienda/AvisosCarrito';
import BarraEnvio from '@/components/tienda/BarraEnvio';
import CompraSegura from '@/components/tienda/CompraSegura';
import LineaCarrito from '@/components/tienda/LineaCarrito';
import { formatARS } from '@/lib/tienda/dinero';

// El carrito que se abre al costado, sin sacar al cliente de donde estaba.
export default function CarritoLateral() {
  const { items, subtotal, cantidad, unidades, abierto, setAbierto, vaciar, conciliarConCatalogo } = useCarrito();
  const [cambios, setCambios] = useState([]);
  const ruta = usePathname();
  const cerrar = () => setAbierto(false);

  useEffect(() => { setAbierto(false); }, [ruta, setAbierto]);
  // Al abrirlo se compara con el catálogo de hoy (precios y bajas).
  useEffect(() => {
    if (abierto) conciliarConCatalogo().then(setCambios); else setCambios([]);
    // sólo al abrir: conciliar actualiza `items` y no queremos un bucle
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [abierto]);

  return (
    <Dialog.Root open={abierto} onOpenChange={setAbierto}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[70] bg-stone-900/50 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0" />
        <Dialog.Content aria-describedby={undefined}
          className="fixed inset-y-0 right-0 z-[71] flex h-[100dvh] w-full max-w-md flex-col bg-stone-50 shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-right">
          <header className="flex items-start justify-between gap-3 bg-white border-b border-stone-100 px-5 py-4">
            <div>
              <Dialog.Title className="font-serif font-bold text-xl text-amber-900">Tu carrito</Dialog.Title>
              <p className="text-xs text-stone-500">{cantidad} {cantidad === 1 ? 'producto' : 'productos'}</p>
            </div>
            <Dialog.Close aria-label="Cerrar el carrito" className="h-10 w-10 -mr-2 flex items-center justify-center rounded-full text-stone-500 hover:bg-stone-100"><X size={20} /></Dialog.Close>
          </header>

          {items.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-6">
              <div className="p-4 rounded-full bg-amber-100/60 text-amber-800 mb-4"><ShoppingBag size={28} /></div>
              <p className="font-serif font-bold text-lg text-stone-800 mb-1">Tu carrito está vacío</p>
              <p className="text-sm text-stone-500 mb-6">Agregá lo que te guste.</p>
              <Link href="/productos" onClick={cerrar} className="rounded-full bg-amber-800 hover:bg-amber-900 text-white px-6 py-3 text-sm font-medium">Ver productos</Link>
            </div>
          ) : (
            <>
              <div className="bg-white border-b border-stone-100 px-5 py-3"><BarraEnvio subtotal={subtotal} cantidad={unidades} /></div>
              <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <AvisosCarrito cambios={cambios} />
                <div className="flex justify-end mb-2"><button type="button" onClick={vaciar} className="text-xs text-stone-400 hover:text-red-600">Vaciar</button></div>
                <ul className="space-y-3">{items.map((i) => <LineaCarrito key={i.productId} item={i} onNavegar={cerrar} />)}</ul>
              </div>
              <footer className="bg-white border-t border-stone-100 px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
                <div className="flex justify-between items-baseline mb-1">
                  <span className="font-semibold text-stone-700">Subtotal</span>
                  <span className="text-2xl font-bold text-amber-900 tabular-nums">{formatARS(subtotal)}</span>
                </div>
                <p className="text-xs text-stone-500 mb-3">El envío se calcula en el paso siguiente.</p>
                <Link href="/checkout" onClick={cerrar} className="flex items-center justify-center gap-2 rounded-full bg-amber-800 hover:bg-amber-900 text-white py-3.5 font-medium">
                  Finalizar compra <ArrowRight size={18} />
                </Link>
                <div className="mt-3"><CompraSegura compacto /></div>
                <div className="flex justify-between mt-3 text-sm text-stone-500">
                  <button type="button" onClick={cerrar} className="hover:text-amber-800">Seguir comprando</button>
                  <Link href="/carrito" onClick={cerrar} className="hover:text-amber-800">Ver carrito completo</Link>
                </div>
              </footer>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
