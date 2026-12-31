'use client';

import React, { useState } from 'react';
import { Copy, Check, MessageCircle } from 'lucide-react';
import { formatARS } from '@/lib/tienda/dinero';
import { TIENDA } from '@/config/tienda';
import { useTransferencia } from '@/lib/tienda/useTransferencia';

// A dónde transferir, con botones para copiar y para mandar el comprobante.
export default function DatosTransferencia({ total, numero }) {
  const [t] = useTransferencia();
  const [copiado, setCopiado] = useState('');
  const copiar = async (campo, valor) => {
    try { await navigator.clipboard.writeText(valor); setCopiado(campo); setTimeout(() => setCopiado(''), 2000); } catch { /* se puede seleccionar a mano */ }
  };
  const filas = [['Monto', formatARS(total), String(Math.round(Number(total)))], ['Alias', t.alias, t.alias], ...(t.cbu ? [['CBU / CVU', t.cbu, t.cbu]] : []), ['Titular', t.titular], ...(t.banco ? [['Banco', t.banco]] : [])];
  const comprobante = 'https://wa.me/' + TIENDA.whatsapp + '?text=' + encodeURIComponent(`Hola! Te mando el comprobante de la transferencia del pedido ${numero}.`);

  return (
    <div className="bg-white rounded-2xl border border-amber-200 shadow-sm p-6">
      <h2 className="font-serif font-bold text-stone-800 mb-3">Datos para transferir</h2>
      <dl className="divide-y divide-stone-100">
        {t.cargando ? <p role="status" className="py-2.5 text-sm text-stone-400">Cargando…</p>
          : !t.alias ? <p className="py-2.5 text-sm text-stone-600">Escribinos por WhatsApp y te pasamos los datos.</p>
          : filas.map(([nombre, valor, paraCopiar]) => (
          <div key={nombre} className="flex items-center gap-3 py-2.5">
            <div className="flex-1 min-w-0">
              <dt className="text-xs text-stone-400">{nombre}</dt>
              <dd className="[overflow-wrap:anywhere] font-semibold text-stone-800">{valor}</dd>
            </div>
            {paraCopiar && (
              <button type="button" onClick={() => copiar(nombre, paraCopiar)} className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1.5 text-xs text-stone-600 hover:bg-stone-50" aria-label={`Copiar ${nombre.toLowerCase()}`}>
                {copiado === nombre ? <><Check size={13} /> Copiado</> : <><Copy size={13} /> Copiar</>}
              </button>
            )}
          </div>
        ))}
      </dl>
      <a href={comprobante} target="_blank" rel="noopener noreferrer" className="mt-4 flex items-center justify-center gap-2 rounded-full bg-green-600 hover:bg-green-700 text-white text-center text-sm font-medium px-5 py-3">
        <MessageCircle size={17} className="shrink-0" /> Enviar el comprobante por WhatsApp
      </a>
    </div>
  );
}
