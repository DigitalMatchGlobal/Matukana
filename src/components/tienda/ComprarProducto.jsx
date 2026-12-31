'use client';

import React, { useState } from 'react';
import { Minus, Plus, ShoppingBag, MessageCircle, Share2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import CompraSegura from '@/components/tienda/CompraSegura';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import { supabase } from '@/lib/customSupabaseClient';
import { TIENDA } from '@/config/tienda';

// Cantidad + "Agregar al carrito" + consulta por WhatsApp + compartir. Si el producto no tiene
// precio numérico (todavía no se puede cobrar), sólo queda la consulta.
export default function ComprarProducto({ producto }) {
  const { agregar } = useCarrito();
  const { toast } = useToast();
  const [cantidad, setCantidad] = useState(1);
  const comprable = Number(producto.price_ars) > 0;
  const max = TIENDA.limites.maxCantidadPorLinea;

  const consultar = async () => {
    const mensaje = encodeURIComponent('Hola! Me interesa el producto: ' + producto.name);
    window.open('https://wa.me/' + TIENDA.whatsapp + '?text=' + mensaje, '_blank', 'noopener');
    // misma estadística de "consultas" que registra la tarjeta del producto
    try { await supabase.from('inquiries').insert([{ type: 'product', item_name: producto.name, status: 'new' }]); } catch { /* no es crítico */ }
  };

  const compartir = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: producto.name, url }); return; }
      await navigator.clipboard.writeText(url);
      toast({ title: 'Enlace copiado', description: 'Ya podés pegarlo donde quieras.', className: 'bg-stone-900 text-white border-stone-800' });
    } catch { /* el usuario canceló */ }
  };

  return (
    <div className="space-y-4">
      {comprable && (
        <div className="flex items-center gap-4">
          <div className="inline-flex items-center rounded-full border border-stone-200 bg-stone-50">
            <button type="button" onClick={() => setCantidad((c) => Math.max(1, c - 1))} disabled={cantidad <= 1} aria-label="Una unidad menos"
              className="h-11 w-11 flex items-center justify-center text-stone-600 hover:text-amber-900 rounded-l-full disabled:opacity-30"><Minus size={16} /></button>
            <span className="w-10 text-center font-semibold tabular-nums" aria-live="polite" aria-label={cantidad + ' unidades'}>{cantidad}</span>
            <button type="button" onClick={() => setCantidad((c) => Math.min(max, c + 1))} disabled={cantidad >= max} aria-label="Una unidad más"
              className="h-11 w-11 flex items-center justify-center text-stone-600 hover:text-amber-900 rounded-r-full disabled:opacity-30"><Plus size={16} /></button>
          </div>
          <Button onClick={() => agregar(producto, cantidad)} className="flex-1 bg-amber-800 hover:bg-amber-900 text-white rounded-full py-6 text-base shadow-lg shadow-amber-900/10">
            <ShoppingBag size={18} className="mr-2" /> Agregar al carrito
          </Button>
        </div>
      )}

      {comprable && <div className="flex justify-start"><CompraSegura compacto /></div>}

      <div className="flex flex-wrap gap-3">
        <Button onClick={consultar} variant="outline" className="rounded-full border-2 border-green-200 text-green-800 hover:bg-green-50 px-6 py-5">
          <MessageCircle size={17} className="mr-2" /> Consultar por WhatsApp
        </Button>
        <Button onClick={compartir} variant="ghost" className="rounded-full text-stone-500 hover:text-amber-800 px-5 py-5">
          <Share2 size={16} className="mr-2" /> Compartir
        </Button>
      </div>
    </div>
  );
}
