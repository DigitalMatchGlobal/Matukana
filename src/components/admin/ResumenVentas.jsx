'use client';

import React, { useMemo } from 'react';
import { resumenVentas } from '@/lib/tienda/resumen';
import { formatARS } from '@/lib/tienda/dinero';

const Tarjeta = ({ titulo, valor, detalle, onClick }) => {
  const Etiqueta = onClick ? 'button' : 'div';
  return (
    <Etiqueta type={onClick ? 'button' : undefined} onClick={onClick}
      className={'text-left rounded-xl border border-stone-200 bg-stone-50/60 p-4 min-w-0' + (onClick ? ' hover:border-amber-400 transition-colors' : '')}>
      <p className="text-xs font-medium text-stone-500">{titulo}</p>
      <p className="text-xl sm:text-2xl font-bold text-stone-900 tabular-nums">{valor}</p>
      <p className="text-xs text-stone-500">{detalle}</p>
    </Etiqueta>
  );
};

const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;

export default function ResumenVentas({ pedidos, onVerSinPagar }) {
  const r = useMemo(() => resumenVentas(pedidos), [pedidos]);
  const mes = new Date().toLocaleDateString('es-AR', { month: 'long', timeZone: 'America/Argentina/Salta' });
  return (
    <section aria-label="Resumen de ventas" className="space-y-2">
      <div className="grid gap-3 sm:grid-cols-3">
        <Tarjeta titulo={`Vendido en ${mes}`} valor={formatARS(r.productos)}
          detalle={`${plural(r.pedidos, 'pedido', 'pedidos')}${r.envios ? ` · envíos aparte ${formatARS(r.envios)}` : ''}`} />
        <Tarjeta titulo="Mes anterior" valor={formatARS(r.mesAnterior.productos)} detalle={plural(r.mesAnterior.pedidos, 'pedido', 'pedidos')} />
        <Tarjeta titulo="Sin pagar" valor={formatARS(r.sinPagar.total)} detalle={plural(r.sinPagar.pedidos, 'pedido', 'pedidos')} onClick={onVerSinPagar} />
      </div>
      {r.masVendidos.length > 0 && (
        <p className="text-sm text-stone-600">
          <span className="font-medium text-stone-500">Más vendidos del mes:</span>{' '}
          {r.masVendidos.map((m) => `${m.nombre} (${m.cantidad})`).join(' · ')}
        </p>
      )}
    </section>
  );
}
