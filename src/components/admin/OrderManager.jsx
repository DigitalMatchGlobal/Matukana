'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCcw, Search, Package, MessageCircle, Phone, Mail, Store, Truck, MapPin, StickyNote, AlertTriangle, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { supabase } from '@/lib/customSupabaseClient';
import { useToast } from '@/components/ui/use-toast';
import Arrepentimientos from '@/components/admin/Arrepentimientos';
import { contenidoEnTexto } from '@/lib/tienda/kits';
import { formatARS } from '@/lib/tienda/dinero';
import { linkWhatsApp, mensajeParaCliente } from '@/lib/tienda/whatsapp';
import { TIENDA } from '@/config/tienda';
import ResumenVentas from '@/components/admin/ResumenVentas';

const REFRESCO_MS = 30_000;

// Lo primero que mira Agus: qué hay que preparar. Los filtros responden a "¿qué tengo que hacer?".
const FILTROS = [
  { id: 'preparar', label: 'A preparar',        sirve: (o) => o.payment_status === 'completed' && o.order_status === 'processing' },
  { id: 'curso',    label: 'Listos / en camino', sirve: (o) => ['ready', 'shipped'].includes(o.order_status) },
  { id: 'sinpagar', label: 'Sin pagar',          sirve: (o) => ['pending', 'failed'].includes(o.payment_status) && o.order_status !== 'cancelled' },
  { id: 'cerrados', label: 'Cerrados',           sirve: (o) => ['completed', 'cancelled'].includes(o.order_status) || o.payment_status === 'refunded' },
  { id: 'todos',    label: 'Todos',              sirve: () => true },
];

const PAGO = {
  pending:   ['Sin pagar',     'bg-stone-100 text-stone-600'],
  completed: ['Pagado',        'bg-green-100 text-green-800'],
  failed:    ['Pago fallido',  'bg-red-100 text-red-700'],
  refunded:  ['Reembolsado',   'bg-stone-200 text-stone-700'],
};

// Los nombres de los estados cambian según cómo se entrega: "listo" para un retiro no es lo mismo que para un envío.
function etiquetaEstado(o) {
  const dm = o.delivery_method;
  return ({
    pending: 'Pendiente',
    processing: 'En preparación',
    ready: dm === 'pickup' ? 'Listo para retirar' : 'Listo para despachar',
    shipped: dm === 'local_delivery' ? 'En camino' : 'Enviado',
    completed: 'Entregado',
    cancelled: 'Cancelado',
  })[o.order_status] || o.order_status;
}

const ENTREGA = {
  pickup: ['Retiro en el local', Store],
  local_delivery: ['Envío en Salta', MapPin],
  shipping: ['Envío al interior', Truck],
};

// El próximo paso lógico de un pedido PAGADO: un clic y listo.
function siguientePaso(o) {
  if (o.payment_status !== 'completed') return null;
  const dm = o.delivery_method;
  const despachar = { estado: 'shipped', texto: dm === 'local_delivery' ? 'Marcar en camino' : 'Marcar como enviado' };
  if (o.order_status === 'processing') return dm === 'pickup' ? { estado: 'ready', texto: 'Marcar listo para retirar' } : despachar;
  if (o.order_status === 'ready') return dm === 'pickup' ? { estado: 'completed', texto: 'Marcar como entregado' } : despachar;
  if (o.order_status === 'shipped') return { estado: 'completed', texto: 'Marcar como entregado' };
  return null;
}

// Un pedido sin pagar sólo puede quedar pendiente o cancelado (la base lo exige).
const estadosPermitidos = (o) => (o.payment_status === 'completed' ? ['processing', 'ready', 'shipped', 'completed', 'cancelled'] : ['pending', 'cancelled']);
const ESTADOS_NOMBRE = { pending: 'Pendiente', processing: 'En preparación', ready: 'Listo', shipped: 'Enviado / en camino', completed: 'Entregado', cancelled: 'Cancelado' };

const fecha = (iso) => new Date(iso).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

export default function OrderManager({ onCambio }) {
  const { toast } = useToast();
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('preparar');
  const [busqueda, setBusqueda] = useState('');
  const [abierto, setAbierto] = useState(null);
  const [primeraCarga, setPrimeraCarga] = useState(true);

  const cargar = useCallback(async () => {
    const { data, error: e } = await supabase
      .from('orders').select('*, order_items(*)').order('created_at', { ascending: false }).limit(300);
    if (e) { setError('No pudimos cargar los pedidos. ' + e.message); setCargando(false); return; }
    setError(''); setPedidos(data || []); setCargando(false);
    // si el pedido abierto cambió en la base (por ejemplo, llegó el pago), se refleja
    setAbierto((a) => (a ? (data || []).find((p) => p.id === a.id) || a : a));
  }, []);

  useEffect(() => {
    cargar();
    // Sin servicio en tiempo real: se consulta cada 30 s y al volver a la pestaña del navegador.
    const t = setInterval(cargar, REFRESCO_MS);
    const alVolver = () => { if (document.visibilityState === 'visible') cargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', alVolver); };
  }, [cargar]);

  const conteos = useMemo(() => Object.fromEntries(FILTROS.map((f) => [f.id, pedidos.filter(f.sirve).length])), [pedidos]);

  // Al abrir, si no hay nada para preparar, se muestra todo en vez de una lista vacía.
  useEffect(() => {
    if (!cargando && primeraCarga) { setPrimeraCarga(false); if (conteos.preparar === 0) setFiltro('todos'); }
  }, [cargando, primeraCarga, conteos.preparar]);

  const visibles = useMemo(() => {
    const f = FILTROS.find((x) => x.id === filtro) || FILTROS[0];
    const q = busqueda.trim().toLowerCase();
    return pedidos.filter(f.sirve).filter((o) => !q || [o.order_number, o.customer_name, o.customer_email, o.customer_phone].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [pedidos, filtro, busqueda]);

  const guardado = async () => { await cargar(); onCambio?.(); };

  return (
    <div className="space-y-5">
      <Arrepentimientos />
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-bold text-stone-800 flex items-center gap-2"><Package size={18} className="text-stone-400" /> Pedidos</h3>
        <Button onClick={cargar} variant="ghost" size="sm" className="h-8 w-8 p-0 rounded-full" aria-label="Actualizar pedidos">
          <RefreshCcw size={14} className={cargando ? 'animate-spin text-stone-400' : 'text-stone-400'} />
        </Button>
      </div>

      {!cargando && !error && <ResumenVentas pedidos={pedidos} onVerSinPagar={() => setFiltro('sinpagar')} />}

      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Filtrar pedidos">
        {FILTROS.map((f) => (
          <button key={f.id} type="button" role="tab" aria-selected={filtro === f.id} onClick={() => setFiltro(f.id)}
            className={'px-3.5 py-1.5 rounded-full text-sm font-medium border transition-colors ' + (filtro === f.id ? 'bg-stone-900 text-white border-stone-900' : 'bg-white text-stone-600 border-stone-200 hover:border-stone-300')}>
            {f.label}
            <span className={'ml-1.5 text-xs font-bold ' + (filtro === f.id ? 'text-amber-300' : f.id === 'preparar' && conteos.preparar ? 'text-amber-700' : 'text-stone-400')}>{conteos[f.id]}</span>
          </button>
        ))}
      </div>

      <div className="relative">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400" />
        <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por número, nombre, email o teléfono"
          aria-label="Buscar pedidos" className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-base sm:text-sm outline-none focus:border-amber-700" />
      </div>

      {error && <p role="alert" className="rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700">{error}</p>}

      {cargando ? (
        <div className="py-12 flex justify-center" role="status" aria-label="Cargando pedidos"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-amber-900" /></div>
      ) : visibles.length === 0 ? (
        <div className="py-14 text-center rounded-xl border border-dashed border-stone-200">
          <Package className="mx-auto text-stone-300 mb-3" size={30} />
          <p className="text-stone-500 font-medium">{pedidos.length === 0 ? 'Todavía no hay pedidos' : 'No hay pedidos en esta vista'}</p>
          <p className="text-stone-400 text-sm">{pedidos.length === 0 ? 'Cuando alguien compre en la tienda, va a aparecer acá.' : 'Probá con otro filtro.'}</p>
        </div>
      ) : (
        <ul className="grid gap-3">
          {visibles.map((o) => {
            const [pagoTxt, pagoCls] = PAGO[o.payment_status] || [o.payment_status, 'bg-stone-100 text-stone-600'];
            const [entTxt, EntIcon] = ENTREGA[o.delivery_method] || ['', Truck];
            const nuevo = o.payment_status === 'completed' && o.order_status === 'processing';
            return (
              <li key={o.id}>
                <button type="button" onClick={() => setAbierto(o)} className={'w-full text-left flex items-center gap-4 p-4 rounded-xl border bg-white hover:shadow-md transition-all ' + (nuevo ? 'border-amber-300' : 'border-stone-200')}>
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span className="font-bold text-stone-900">{o.order_number}</span>
                      <span className={'text-[11px] font-bold px-2 py-0.5 rounded-full ' + pagoCls}>{pagoTxt}</span>
                      {o.payment_method === 'transferencia' && <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">Transferencia</span>}
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">{etiquetaEstado(o)}</span>
                    </div>
                    <p className="text-sm text-stone-700 truncate">{o.customer_name}</p>
                    <p className="text-xs text-stone-400 flex items-center gap-1.5 mt-0.5"><EntIcon size={12} /> {entTxt} · {fecha(o.created_at)}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-bold text-amber-900 tabular-nums">{formatARS(o.total)}</p>
                    <p className="text-xs text-stone-400">{o.order_items?.reduce((s, i) => s + i.quantity, 0)} un.</p>
                  </div>
                  <ChevronRight size={16} className="text-stone-300 shrink-0" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {abierto && <DetallePedido pedido={abierto} onCerrar={() => setAbierto(null)} onGuardado={guardado} toast={toast} />}
    </div>
  );
}

async function avisarEnvio(orderId) {
  try {
    const { data } = await supabase.auth.getSession();
    const r = await fetch('/api/admin/aviso-envio', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token || ''}` },
      body: JSON.stringify({ orderId }),
    });
    const j = await r.json().catch(() => ({}));
    return j.enviado ? ' · se le avisó por correo' : ' · no salió el correo: avisale por WhatsApp';
  } catch {
    return ' · no salió el correo: avisale por WhatsApp';
  }
}

function DetallePedido({ pedido: o, onCerrar, onGuardado, toast }) {
  const [estado, setEstado] = useState(o.order_status);
  const [transportista, setTransportista] = useState(o.carrier || '');
  const [guia, setGuia] = useState(o.tracking_number || '');
  const [notas, setNotas] = useState(o.admin_notes || '');
  const [guardando, setGuardando] = useState(false);
  const [confirmarCancelar, setConfirmarCancelar] = useState(false);
  const [confirmarPago, setConfirmarPago] = useState(false);

  // Si el pedido cambió desde afuera (llegó el pago), se refleja lo que no está editando.
  useEffect(() => { setEstado(o.order_status); }, [o.order_status]);

  const pagado = o.payment_status === 'completed';
  const reembolsado = o.payment_status === 'refunded';
  const cerrado = reembolsado;
  const [pagoTxt, pagoCls] = PAGO[o.payment_status] || [o.payment_status, ''];
  const [entTxt, EntIcon] = ENTREGA[o.delivery_method] || ['', Truck];
  const paso = siguientePaso(o);
  const cambiosSinGuardar = estado !== o.order_status || transportista !== (o.carrier || '') || guia !== (o.tracking_number || '') || notas !== (o.admin_notes || '');
  const quiereDespacho = o.delivery_method === 'shipping' && (estado === 'shipped') && !guia.trim();

  const esperaTransferencia = o.payment_method === 'transferencia' && o.payment_status === 'pending' && o.order_status === 'pending';

  const confirmarTransferencia = async () => {
    setGuardando(true);
    let r = {};
    try {
      const { data } = await supabase.auth.getSession();
      r = await (await fetch('/api/admin/confirmar-transferencia', {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${data.session?.access_token || ''}` },
        body: JSON.stringify({ orderId: o.id }),
      })).json();
    } catch { /* se informa abajo */ }
    setGuardando(false);
    if (!r.ok) { toast({ title: 'No se pudo confirmar', description: 'Actualizá la lista y probá de nuevo.', variant: 'destructive' }); return; }
    toast({ title: 'Pago confirmado', description: o.order_number + (r.correo ? ' · se le avisó por correo' : ' · no salió el correo: avisale por WhatsApp'), className: 'bg-stone-900 text-white border-stone-800' });
    await onGuardado();
  };

  const wa = linkWhatsApp(o.customer_phone, mensajeParaCliente({ ...o, order_status: o.order_status }));

  const guardar = async (estadoNuevo = estado) => {
    setGuardando(true);
    const { error } = await supabase.from('orders').update({
      order_status: estadoNuevo,
      carrier: transportista.trim() || null,
      tracking_number: guia.trim() || null,
      admin_notes: notas.trim() || null,
    }).eq('id', o.id);
    setGuardando(false);
    if (error) {
      // 23514 = la base no deja despachar algo que no está pagado
      toast({ title: 'No se pudo guardar', description: error.code === '23514' ? 'Un pedido sin pagar no se puede preparar, enviar ni entregar.' : error.message, variant: 'destructive' });
      return;
    }
    setEstado(estadoNuevo);
    // El correo al comprador sale una vez: al PASAR a enviado, no en cada guardado.
    const correo = estadoNuevo === 'shipped' && o.order_status !== 'shipped' ? await avisarEnvio(o.id) : '';
    toast({ title: 'Pedido actualizado', description: o.order_number + ' · ' + (ESTADOS_NOMBRE[estadoNuevo] || estadoNuevo) + correo, className: 'bg-stone-900 text-white border-stone-800' });
    await onGuardado();
  };

  const campo = 'w-full px-3.5 py-2.5 bg-white border border-stone-200 rounded-lg text-base sm:text-sm outline-none focus:border-amber-700 disabled:bg-stone-50';

  return (
    <>
      <Dialog open onOpenChange={(v) => { if (!v) onCerrar(); }}>
        <DialogContent className="max-w-2xl bg-white max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-2">
              {o.order_number}
              <span className={'text-[11px] font-bold px-2 py-0.5 rounded-full ' + pagoCls}>{pagoTxt}</span>
            </DialogTitle>
            <DialogDescription>{fecha(o.created_at)}{o.paid_at ? ' · pagado el ' + fecha(o.paid_at) : ''}</DialogDescription>
          </DialogHeader>

          {esperaTransferencia && (
            <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900 space-y-3">
              <p><b>Paga por transferencia: {formatARS(o.total)}.</b> Fijate en tu banco que haya llegado antes de confirmar. No alcanza con la captura del comprobante.</p>
              <Button onClick={() => setConfirmarPago(true)} disabled={guardando} className="w-full bg-green-700 hover:bg-green-800 text-white">La plata llegó: marcar como pagado</Button>
            </div>
          )}

          {!pagado && !cerrado && !esperaTransferencia && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span><b>Este pedido todavía no está pagado.</b> No lo prepares ni lo despaches hasta que figure como "Pagado".</span>
            </p>
          )}
          {o.mp_status_detail?.startsWith('monto_no_coincide') && (
            <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span><b>MercadoPago aprobó un pago por un monto distinto al del pedido.</b> No se dio por pagado. Revisalo en tu cuenta de MercadoPago. ({o.mp_status_detail})</span>
            </p>
          )}

          <section className="grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-4 space-y-1.5 text-sm">
              <h4 className="font-bold text-stone-800 mb-1">Cliente</h4>
              <p className="text-stone-800 font-medium">{o.customer_name}</p>
              <p className="flex items-center gap-2 text-stone-600"><Phone size={13} /> <a className="hover:underline" href={'tel:' + String(o.customer_phone).replace(/[^\d+]/g, '')}>{o.customer_phone}</a></p>
              <p className="flex items-center gap-2 text-stone-600 break-all"><Mail size={13} className="shrink-0" /> <a className="hover:underline" href={'mailto:' + o.customer_email}>{o.customer_email}</a></p>
              {o.customer_document && <p className="text-stone-500 text-xs">DNI/CUIT: {o.customer_document}</p>}
            </div>
            <div className="rounded-xl border border-stone-100 bg-stone-50/60 p-4 space-y-1.5 text-sm">
              <h4 className="font-bold text-stone-800 mb-1 flex items-center gap-2"><EntIcon size={14} /> {entTxt}</h4>
              {o.delivery_method === 'pickup'
                ? <p className="text-stone-600">Retira en {TIENDA.retiro.direccion}</p>
                : <p className="text-stone-600">{o.shipping_address}<br />{o.shipping_city}, {o.shipping_province}{o.shipping_postal_code ? ' (' + o.shipping_postal_code + ')' : ''}</p>}
            </div>
          </section>

          {o.notes && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 border border-amber-200 p-3 text-sm text-amber-900">
              <StickyNote size={15} className="mt-0.5 shrink-0" /><span><b>El cliente escribió:</b> {o.notes}</span>
            </p>
          )}

          <section>
            <h4 className="font-bold text-stone-800 mb-2 text-sm">Productos</h4>
            <ul className="divide-y divide-stone-100 rounded-xl border border-stone-100">
              {o.order_items.map((i) => (
                <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                  <span className="text-stone-700">{i.product_name} <span className="text-stone-400">× {i.quantity}</span>
                    {i.kit_contents?.length > 0 && <span className="block text-xs text-stone-500">Preparar: {contenidoEnTexto(i.kit_contents)}</span>}
                  </span>
                  <span className="font-medium text-stone-800 tabular-nums">{formatARS(i.total_price)}</span>
                </li>
              ))}
              {Number(o.discount) > 0 && <li className="flex justify-between px-4 py-2 text-sm text-emerald-700"><span>Descuento por transferencia</span><span className="tabular-nums">-{formatARS(o.discount)}</span></li>}
              <li className="flex justify-between px-4 py-2 text-sm text-stone-500"><span>Envío</span><span className="tabular-nums">{Number(o.shipping_cost) === 0 ? 'Gratis' : formatARS(o.shipping_cost)}</span></li>
              <li className="flex justify-between px-4 py-3 bg-stone-50 rounded-b-xl"><span className="font-bold text-stone-800">Total</span><span className="font-bold text-amber-900 tabular-nums">{formatARS(o.total)}</span></li>
            </ul>
          </section>

          {cerrado ? (
            <p className="rounded-lg bg-stone-100 p-3 text-sm text-stone-600">Este pedido fue reembolsado y quedó cerrado.</p>
          ) : (
            <section className="space-y-4">
              {paso && (
                <Button onClick={() => guardar(paso.estado)} disabled={guardando} className="w-full bg-amber-800 hover:bg-amber-900 text-white rounded-xl py-6 text-base">
                  {guardando ? <Loader2 className="animate-spin" size={18} /> : paso.texto}
                </Button>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="ped-estado" className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">Estado</label>
                  <select id="ped-estado" className={campo} value={estado} onChange={(e) => (e.target.value === 'cancelled' && estado !== 'cancelled' ? setConfirmarCancelar(true) : setEstado(e.target.value))}>
                    {estadosPermitidos(o).map((e) => <option key={e} value={e}>{ESTADOS_NOMBRE[e]}</option>)}
                  </select>
                </div>
                {o.delivery_method === 'shipping' && (
                  <div>
                    <label htmlFor="ped-transp" className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">Transportista</label>
                    <select id="ped-transp" className={campo} value={transportista} onChange={(e) => setTransportista(e.target.value)}>
                      <option value="">—</option>
                      {TIENDA.transportistas.map((t) => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>
                )}
                {o.delivery_method === 'shipping' && (
                  <div className="sm:col-span-2">
                    <label htmlFor="ped-guia" className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">Número de seguimiento</label>
                    <input id="ped-guia" className={campo} value={guia} onChange={(e) => setGuia(e.target.value)} placeholder="Lo ve el cliente en su pedido" />
                    {quiereDespacho && <p className="mt-1.5 text-xs text-amber-700">Todavía no cargaste el número de seguimiento. El cliente lo va a querer ver.</p>}
                  </div>
                )}
                <div className="sm:col-span-2">
                  <label htmlFor="ped-notas" className="block text-xs font-bold text-stone-500 uppercase tracking-wide mb-1.5">Notas internas <span className="font-normal normal-case">(sólo las ves vos)</span></label>
                  <textarea id="ped-notas" rows={2} className={campo} value={notas} onChange={(e) => setNotas(e.target.value)} />
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-1">
                <Button onClick={() => guardar()} disabled={guardando || !cambiosSinGuardar} variant="outline" className="rounded-xl border-2 flex-1 sm:flex-none">
                  {guardando ? <Loader2 className="animate-spin" size={16} /> : 'Guardar cambios'}
                </Button>
                {wa && (
                  <Button asChild variant="outline" className="rounded-xl border-2 border-green-200 text-green-800 hover:bg-green-50 flex-1 sm:flex-none">
                    <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle size={16} className="mr-2" /> Avisar por WhatsApp</a>
                  </Button>
                )}
              </div>
              {wa && cambiosSinGuardar && <p className="text-xs text-stone-400">El mensaje de WhatsApp usa el estado ya guardado. Guardá primero si cambiaste algo.</p>}
            </section>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirmarPago} onOpenChange={setConfirmarPago}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Llegaron {formatARS(o.total)} del pedido {o.order_number}?</AlertDialogTitle>
            <AlertDialogDescription>Se marca como pagado y se le avisa al cliente. No se puede deshacer desde el panel.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmarPago(false); confirmarTransferencia(); }} className="bg-green-700 hover:bg-green-800">Sí, llegó</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={confirmarCancelar} onOpenChange={setConfirmarCancelar}>
        <AlertDialogContent className="bg-white">
          <AlertDialogHeader>
            <AlertDialogTitle>¿Cancelar el pedido {o.order_number}?</AlertDialogTitle>
            <AlertDialogDescription>
              {pagado
                ? 'Este pedido YA ESTÁ PAGADO. Cancelarlo acá NO devuelve la plata al cliente: ' + (o.payment_method === 'transferencia' ? 'tenés que transferírsela de vuelta.' : 'el reembolso se hace desde tu cuenta de MercadoPago.')
                : 'El pedido todavía no está pagado, así que no hay nada que devolver.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>No, volver</AlertDialogCancel>
            <AlertDialogAction onClick={() => { setConfirmarCancelar(false); guardar('cancelled'); }} className="bg-red-600 hover:bg-red-700">Sí, cancelar pedido</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
