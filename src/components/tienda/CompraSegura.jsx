import React from 'react';
import { ShieldCheck } from 'lucide-react';

// Aviso de pago seguro, como en POV Store. Sólo afirma lo que es cierto: el cobro lo procesa
// MercadoPago y los datos de la tarjeta no pasan por nuestro servidor.
export default function CompraSegura({ compacto = false }) {
  if (compacto) {
    return (
      <p className="flex items-center justify-center gap-1.5 text-xs text-stone-500">
        <ShieldCheck size={14} className="shrink-0 text-emerald-600" />
        <span><b className="font-semibold text-stone-700">Compra segura</b> · Pago protegido por Mercado Pago</span>
      </p>
    );
  }
  return (
    <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4">
      <ShieldCheck size={22} className="mt-0.5 shrink-0 text-emerald-600" />
      <div>
        <p className="text-sm font-bold text-emerald-950">Pago procesado y protegido por Mercado Pago</p>
        <p className="mt-0.5 text-xs leading-snug text-emerald-900/80">
          Conexión cifrada. Matukana no ve ni guarda los datos de tu tarjeta.
        </p>
      </div>
    </div>
  );
}
