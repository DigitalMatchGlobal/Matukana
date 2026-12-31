import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatARS } from '@/lib/tienda/dinero';

// Cuando el catálogo cambió mientras el cliente tenía cosas en el carrito, se lo decimos con
// todas las letras en lugar de cobrarle algo distinto a lo que vio.
export default function AvisosCarrito({ cambios }) {
  if (!cambios?.length) return null;
  return (
    <div role="status" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <p className="flex items-center gap-2 font-semibold mb-1.5"><AlertTriangle size={16} /> Actualizamos tu carrito</p>
      <ul className="list-disc pl-5 space-y-0.5">
        {cambios.map((c, i) => (
          <li key={i}>
            {c.tipo === 'precio'
              ? <>El precio de <b>{c.name}</b> cambió de {formatARS(c.antes)} a {formatARS(c.ahora)}.</>
              : <><b>{c.name}</b> ya no está disponible y lo sacamos.</>}
          </li>
        ))}
      </ul>
    </div>
  );
}
