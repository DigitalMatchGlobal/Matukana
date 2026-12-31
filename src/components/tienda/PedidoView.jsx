'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, XCircle, Store, Truck, MapPin, MessageCircle, Loader2, Leaf, Package, Circle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { contenidoEnTexto } from '@/lib/tienda/kits';
import { formatARS } from '@/lib/tienda/dinero';
import DatosTransferencia from '@/components/tienda/DatosTransferencia';
import { TIENDA } from '@/config/tienda';

const WHATSAPP = TIENDA.whatsapp;
const LIMITE_ESPERA_MS = 60_000;   // cuánto esperamos el aviso de pago tras volver de MercadoPago
const CADA_MS = 3_000;

// Los pasos que ve el cliente, según cómo lo recibe. Índice 0 = pago acreditado.
const PASOS = {
  pickup:         ['Pago acreditado', 'Preparando tu pedido', 'Listo para retirar', 'Entregado'],
  local_delivery: ['Pago acreditado', 'Preparando tu pedido', 'En camino',          'Entregado'],
  shipping:       ['Pago acreditado', 'Preparando tu pedido', 'Enviado',            'Entregado'],
};
const PASO_ACTUAL = {
  pickup:         { processing: 1, ready: 2, completed: 3 },
  local_delivery: { processing: 1, ready: 1, shipped: 2, completed: 3 },
  shipping:       { processing: 1, ready: 1, shipped: 2, completed: 3 },
};

const wa = (numero) => 'https://wa.me/' + WHATSAPP + '?text=' + encodeURIComponent('Hola! Consulta por mi pedido ' + numero);

export default function PedidoView() {
  const params = useSearchParams();
  const orderId = params.get('orderId');
  const token = params.get('token');
  const volvioDeMp = params.get('status'); // success | pending | failure — sólo una pista: manda la base

  const [pedido, setPedido] = useState(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  const [esperando, setEsperando] = useState(false);
  const [pagando, setPagando] = useState(false);
  const [errorPago, setErrorPago] = useState('');
  const desde = useRef(Date.now());

  const cargar = useCallback(async () => {
    if (!orderId || !token) { setError('Falta el enlace completo de tu pedido.'); setCargando(false); return null; }
    try {
      const r = await fetch('/api/order-details?orderId=' + encodeURIComponent(orderId) + '&token=' + encodeURIComponent(token), { cache: 'no-store' });
      const j = await r.json();
      if (!j.ok) { setError(j.message || 'No encontramos ese pedido.'); return null; }
      setPedido(j.pedido); setError('');
      return j.pedido;
    } catch {
      setError('No pudimos cargar tu pedido. Revisá tu conexión.');
      return null;
    } finally { setCargando(false); }
  }, [orderId, token]);

  useEffect(() => { cargar(); }, [cargar]);

  // Si MercadoPago nos devolvió con "aprobado" pero el aviso todavía no llegó, no le decimos
  // "pendiente" a alguien que ya pagó: seguimos preguntando un rato.
  useEffect(() => {
    if (!pedido || pedido.payment_status !== 'pending' || volvioDeMp !== 'success') { setEsperando(false); return; }
    if (Date.now() - desde.current > LIMITE_ESPERA_MS) { setEsperando(false); return; }
    setEsperando(true);
    const t = setTimeout(cargar, CADA_MS);
    return () => clearTimeout(t);
  }, [pedido, volvioDeMp, cargar]);

  // Pedido pagado o cerrado: ya no es "un pedido sin pagar". Se borra el puntero que dejó el
  // checkout, si no el cliente vería ofrecerle pagar algo que ya pagó.
  useEffect(() => {
    if (!pedido || !orderId) return;
    if (pedido.payment_status === 'completed' || pedido.payment_status === 'refunded' || pedido.order_status === 'cancelled') {
      try {
        const g = JSON.parse(window.sessionStorage.getItem('matukana:pedido') || 'null');
        if (g?.orderId === orderId) window.sessionStorage.removeItem('matukana:pedido');
      } catch { /* sin storage */ }
    }
  }, [pedido, orderId]);

  const pagar = async () => {
    setPagando(true); setErrorPago('');
    try {
      const r = await fetch('/api/mp-preference', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ orderId, token }) });
      const j = await r.json();
      if (j.ok && j.initPoint) { window.location.assign(j.initPoint); return; }
      setErrorPago(j.message || 'No pudimos iniciar el pago. Probá de nuevo en un momento.');
    } catch { setErrorPago('Se cortó la conexión. Probá de nuevo.'); }
    setPagando(false);
  };

  const caja = 'bg-white rounded-2xl border border-stone-100 shadow-sm p-6';

  if (cargando) {
    return <section className="pt-28 pb-24 px-4 min-h-[70vh]"><div className="flex justify-center py-24" role="status" aria-label="Cargando tu pedido"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-900" /></div></section>;
  }
  if (error && !pedido) {
    return (
      <section className="pt-28 pb-24 px-4 bg-stone-50 min-h-[70vh]">
        <div className="container mx-auto max-w-xl text-center bg-white rounded-3xl border border-stone-100 p-10">
          <h1 className="text-2xl font-serif font-bold text-stone-800 mb-3">No pudimos mostrar el pedido</h1>
          <p className="text-stone-500 mb-7">{error}</p>
          <Button asChild className="bg-amber-800 hover:bg-amber-900 text-white rounded-full px-8 py-6"><Link href="/">Ir al inicio</Link></Button>
        </div>
      </section>
    );
  }

  const p = pedido;
  const pagado = p.payment_status === 'completed';
  const cerrado = p.payment_status === 'refunded' || p.order_status === 'cancelled';
  const pasos = PASOS[p.delivery_method] || PASOS.shipping;
  const actual = pagado ? (PASO_ACTUAL[p.delivery_method]?.[p.order_status] ?? 0) : -1;

  let titulo, texto, Icono, color;
  if (cerrado) { titulo = 'Este pedido fue cancelado'; texto = p.payment_status === 'refunded' ? 'El pago fue reembolsado.' : 'Si tenés dudas, escribinos.'; Icono = XCircle; color = 'text-stone-500 bg-stone-100'; }
  else if (pagado) { titulo = '¡Gracias por tu compra!'; texto = 'Recibimos tu pago. Te escribimos a ' + p.customer_email + ' con los detalles.'; Icono = CheckCircle2; color = 'text-green-700 bg-green-100'; }
  else if (esperando) { titulo = 'Confirmando tu pago…'; texto = 'MercadoPago nos avisa en unos segundos. No cierres esta página.'; Icono = Loader2; color = 'text-amber-700 bg-amber-100'; }
  else if (volvioDeMp === 'failure' || p.payment_status === 'failed') { titulo = 'El pago no se completó'; texto = 'No se te cobró nada. Podés intentarlo de nuevo con el mismo pedido.'; Icono = XCircle; color = 'text-red-700 bg-red-100'; }
  else if (volvioDeMp === 'pending') { titulo = 'Tu pago está pendiente'; texto = 'Cuando MercadoPago lo acredite, este pedido pasa a pagado. Si ya pagaste, puede demorar un poco.'; Icono = Clock; color = 'text-amber-700 bg-amber-100'; }
  else { titulo = 'Falta pagar tu pedido'; texto = 'Todavía no registramos el pago de este pedido.'; Icono = Clock; color = 'text-amber-700 bg-amber-100'; }

  const porTransferencia = p.payment_method === 'transferencia' && !pagado && !cerrado;
  if (porTransferencia) { titulo = 'Falta la transferencia'; texto = 'Anotamos tu pedido. Lo preparamos cuando veamos la plata.'; Icono = Clock; color = 'text-amber-700 bg-amber-100'; }

  const sinPagar = !pagado && !cerrado && !esperando && !porTransferencia;

  return (
    <section className="pt-28 pb-24 px-4 bg-stone-50">
      <div className="container mx-auto max-w-3xl">
        <div className={caja + ' text-center mb-6 py-10'} role="status" aria-live="polite">
          <div className={'inline-flex p-4 rounded-full mb-4 ' + color}><Icono size={30} className={Icono === Loader2 ? 'animate-spin' : ''} /></div>
          <h1 className="text-2xl md:text-3xl font-serif font-bold text-amber-900 mb-2">{titulo}</h1>
          <p className="text-stone-600 max-w-md mx-auto">{texto}</p>
          <p className="mt-4 text-sm text-stone-500">Pedido <b className="text-stone-800">{p.order_number}</b></p>

          {sinPagar && (
            <div className="mt-7">
              <Button onClick={pagar} disabled={pagando} className="bg-amber-800 hover:bg-amber-900 disabled:opacity-70 text-white rounded-full px-10 py-6 text-base">
                {pagando ? <><Loader2 size={18} className="animate-spin mr-2" /> Un momento…</> : p.payment_status === 'failed' ? 'Reintentar el pago' : 'Pagar ahora'}
              </Button>
              {errorPago && <p role="alert" className="mt-3 text-sm text-red-600">{errorPago}</p>}
            </div>
          )}
        </div>

        {porTransferencia && <div className="mb-6"><DatosTransferencia total={p.total} numero={p.order_number} /></div>}

        {pagado && (
          <ol className={caja + ' mb-6 grid grid-cols-4 gap-2'} aria-label="Estado del pedido">
            {pasos.map((nombre, i) => {
              const hecho = i <= actual;
              return (
                <li key={nombre} className="flex flex-col items-center text-center gap-2" aria-current={i === actual ? 'step' : undefined}>
                  <span className={'h-9 w-9 rounded-full flex items-center justify-center ' + (hecho ? 'bg-amber-800 text-white' : 'bg-stone-100 text-stone-400')}>
                    {hecho ? <CheckCircle2 size={18} /> : <Circle size={14} />}
                  </span>
                  <span className={'text-[11px] sm:text-xs leading-tight ' + (hecho ? 'font-semibold text-stone-800' : 'text-stone-400')}>{nombre}</span>
                </li>
              );
            })}
          </ol>
        )}

        <div className="grid sm:grid-cols-2 gap-6 mb-6">
          <div className={caja}>
            <h2 className="font-serif font-bold text-stone-800 mb-3 flex items-center gap-2">
              {p.delivery_method === 'pickup' ? <Store size={18} className="text-amber-700" /> : p.delivery_method === 'local_delivery' ? <MapPin size={18} className="text-amber-700" /> : <Truck size={18} className="text-amber-700" />}
              {p.delivery_method === 'pickup' ? 'Retiro en el local' : p.delivery_method === 'local_delivery' ? 'Envío en Salta' : 'Envío a domicilio'}
            </h2>
            {p.delivery_method === 'pickup' ? (
              <p className="text-sm text-stone-600 leading-relaxed">{TIENDA.retiro.direccion}<br />{TIENDA.retiro.horarios}</p>
            ) : (
              <p className="text-sm text-stone-600 leading-relaxed">{p.shipping_address}<br />{p.shipping_city}, {p.shipping_province}</p>
            )}
            {p.delivery_method !== 'pickup' && (
              <p className="mt-3 text-sm text-stone-500 leading-relaxed">
                {p.delivery_method === 'local_delivery' ? TIENDA.plazos.entregaLocal : TIENDA.plazos.despacho}
              </p>
            )}
            {p.tracking_number && (
              <p className="mt-3 text-sm rounded-lg bg-amber-50 border border-amber-100 p-3 text-amber-900">
                <Package size={14} className="inline mr-1.5 -mt-0.5" />
                {p.carrier ? <b>{p.carrier}</b> : 'Seguimiento'}: <span className="font-mono">{p.tracking_number}</span>
              </p>
            )}
          </div>
          <div className={caja}>
            <h2 className="font-serif font-bold text-stone-800 mb-3">Resumen</h2>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-stone-600"><span>Subtotal</span><span className="tabular-nums">{formatARS(p.subtotal)}</span></div>
              {Number(p.discount) > 0 && <div className="flex justify-between text-emerald-700"><span>Descuento por transferencia</span><span className="tabular-nums">-{formatARS(p.discount)}</span></div>}
              <div className="flex justify-between text-stone-600"><span>Envío</span><span className="tabular-nums">{Number(p.shipping_cost) === 0 ? 'Gratis' : formatARS(p.shipping_cost)}</span></div>
              <div className="flex justify-between items-baseline pt-2 mt-2 border-t border-stone-100"><span className="font-semibold text-stone-700">Total</span><span className="text-xl font-bold text-amber-900 tabular-nums">{formatARS(p.total)}</span></div>
            </div>
          </div>
        </div>

        <div className={caja + ' mb-8'}>
          <h2 className="font-serif font-bold text-stone-800 mb-4">Tu compra</h2>
          <ul className="divide-y divide-stone-100">
            {p.items.map((i, n) => (
              <li key={n} className="flex items-center gap-4 py-3 first:pt-0 last:pb-0">
                <div className="relative h-14 w-14 shrink-0 rounded-lg bg-stone-50 flex items-center justify-center overflow-hidden">
                  {i.product_image_url ? <Image src={i.product_image_url} alt="" fill sizes="56px" className="object-contain p-0.5 mix-blend-multiply" /> : <Leaf size={18} className="text-stone-300" />}
                </div>
                <span className="flex-1 text-sm text-stone-700">{i.product_name} <span className="text-stone-400">× {i.quantity}</span>
                  {i.kit_contents?.length > 0 && <span className="block text-xs text-stone-500">Trae: {contenidoEnTexto(i.kit_contents)}</span>}
                </span>
                <span className="text-sm font-medium text-stone-800 tabular-nums">{formatARS(i.total_price)}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="text-center">
          <Button asChild variant="outline" className="rounded-full border-2 border-green-200 text-green-800 hover:bg-green-50 px-7 py-5">
            <a href={wa(p.order_number)} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} className="mr-2" /> Consultar por este pedido</a>
          </Button>
          <p className="mt-6"><Link href="/productos" className="text-sm text-stone-500 hover:text-amber-800">Seguir mirando productos</Link></p>
        </div>
      </div>
    </section>
  );
}
