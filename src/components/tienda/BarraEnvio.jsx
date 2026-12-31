'use client';

import React from 'react';
import { Truck } from 'lucide-react';
import { formatARS } from '@/lib/tienda/dinero';
import { TIENDA } from '@/config/tienda';

// Avance hacia el envío gratis. La usan el carrito lateral y la página del carrito.
export default function BarraEnvio({ subtotal, cantidad }) {
  const { gratisDesde, maxUnidadesTarifaPlana } = TIENDA.envioInterior;
  const falta = Math.max(0, gratisDesde - subtotal);
  const avance = Math.min(100, Math.round((subtotal / gratisDesde) * 100));
  return (
    <div>
      <p className="flex items-start gap-2 text-xs text-stone-600 leading-snug mb-2">
        <Truck size={14} className="mt-0.5 shrink-0 text-amber-700" />
        <span>
          {falta > 0
            ? <>Te faltan <b>{formatARS(falta)}</b> para el <b>envío gratis</b> a todo el país.</>
            : <>¡Tenés <b>envío gratis</b> a todo el país!</>}
        </span>
      </p>
      <div className="h-1.5 rounded-full bg-stone-200 overflow-hidden" role="progressbar" aria-valuenow={avance} aria-valuemin={0} aria-valuemax={100} aria-label="Avance hacia el envío gratis">
        <div className="h-full bg-amber-600 rounded-full transition-all duration-500" style={{ width: `${avance}%` }} />
      </div>
      <p className="mt-2 text-[11px] text-stone-400">En la ciudad de Salta el envío siempre es gratis.</p>
      {cantidad > maxUnidadesTarifaPlana && subtotal < gratisDesde && (
        <p className="mt-2 text-[11px] text-amber-700">Con más de {maxUnidadesTarifaPlana} productos, el envío al interior se cotiza por WhatsApp.</p>
      )}
    </div>
  );
}
