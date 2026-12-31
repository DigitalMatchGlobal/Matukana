'use client';

import React from 'react';
import { Minus, Plus } from 'lucide-react';
import { formatARS } from '@/lib/tienda/dinero';
import { detalleKit, esKit } from '@/lib/tienda/kits';

// Qué trae el kit. `items` = [{ product_id, quantity }]; `productos` = el catálogo completo.
export default function KitEditor({ items, onChange, productos, productoId, precio }) {
  // Un kit no puede llevar otro kit ni a sí mismo.
  const opciones = productos.filter((p) => p.id !== productoId && !esKit(p))
    .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const cantidad = (id) => items.find((i) => i.product_id === id)?.quantity || 0;
  const poner = (id, n) => {
    const resto = items.filter((i) => i.product_id !== id);
    if (n <= 0) return onChange(resto);
    const existe = items.some((i) => i.product_id === id);
    onChange(existe ? items.map((i) => (i.product_id === id ? { ...i, quantity: n } : i)) : [...resto, { product_id: id, quantity: n }]);
  };
  const d = detalleKit({ kit_items: items, price_ars: precio }, productos);

  return (
    <div className="space-y-2">
      <ul className="max-h-60 overflow-y-auto rounded-lg border border-stone-200 divide-y divide-stone-100 bg-white">
        {opciones.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-3 py-2">
            <span className={`flex-1 min-w-0 text-sm ${cantidad(p.id) ? 'font-semibold text-stone-800' : 'text-stone-600'}`}>
              {p.name} <span className="text-stone-400 font-normal">{Number(p.price_ars) > 0 ? formatARS(p.price_ars) : ''}</span>
            </span>
            <button type="button" onClick={() => poner(p.id, cantidad(p.id) - 1)} disabled={!cantidad(p.id)} aria-label={`Sacar ${p.name} del kit`}
              className="h-8 w-8 shrink-0 rounded-full border border-stone-200 flex items-center justify-center disabled:opacity-30"><Minus size={14} /></button>
            <span className="w-5 text-center text-sm tabular-nums" aria-label={`${cantidad(p.id)} de ${p.name}`}>{cantidad(p.id)}</span>
            <button type="button" onClick={() => poner(p.id, cantidad(p.id) + 1)} disabled={cantidad(p.id) >= 20} aria-label={`Sumar ${p.name} al kit`}
              className="h-8 w-8 shrink-0 rounded-full border border-stone-200 flex items-center justify-center disabled:opacity-30"><Plus size={14} /></button>
          </li>
        ))}
      </ul>
      {items.length > 0 && d.completo && (
        <p className="text-sm text-stone-600">
          Por separado: <b>{formatARS(d.separado)}</b>
          {Number(precio) > 0 && (d.ahorro > 0 ? <> · el cliente ahorra <b className="text-emerald-700">{formatARS(d.ahorro)}</b></> : <span className="text-amber-700"> · este precio no tiene ahorro</span>)}
        </p>
      )}
    </div>
  );
}
