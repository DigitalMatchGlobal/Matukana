'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Store, Truck, MapPin, Lock, Loader2, ArrowLeft, Leaf, AlertTriangle, CreditCard, Wallet, Landmark } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Campo from '@/components/tienda/Campo';
import AvisosCarrito from '@/components/tienda/AvisosCarrito';
import CompraSegura from '@/components/tienda/CompraSegura';
import SumaAntesDePagar from '@/components/tienda/SumaAntesDePagar';
import PagoTarjeta, { CLAVE_PUBLICA_MP } from '@/components/tienda/PagoTarjeta';
import { useCarrito } from '@/components/tienda/CarritoProvider';
import { validarCheckout } from '@/lib/tienda/validar';
import { calcularEnvio } from '@/lib/tienda/envio';
import { PROVINCIAS } from '@/lib/tienda/provincias';
import { formatARS } from '@/lib/tienda/dinero';
import { descuentoTransferencia } from '@/lib/tienda/transferencia';
import { useTransferencia } from '@/lib/tienda/useTransferencia';
import { TIENDA } from '@/config/tienda';

const CLAVE_INTENTO = 'matukana:intento';
const CLAVE_PEDIDO = 'matukana:pedido';
const CLAVE_DATOS = 'matukana:datos';   // lo que ya escribió, para no hacerlo tipear de nuevo si vuelve
const VACIO = { fullName: '', email: '', phone: '', document: '', method: '', address: '', city: '', province: '', postalCode: '', notes: '' };

// crypto.randomUUID sólo existe en contextos seguros (https o localhost); sin esto, probar el
// sitio desde el celular por la red local rompería el checkout.
const uuid = () => {
  if (typeof crypto?.randomUUID === 'function') return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
};

const leerSesion = (clave) => { try { return JSON.parse(window.sessionStorage.getItem(clave) || 'null'); } catch { return null; } };
const escribirSesion = (clave, valor) => { try { window.sessionStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin storage */ } };

const postJson = async (url, cuerpo) => {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo) });
  return { status: r.status, json: await r.json().catch(() => ({})) };
};

// Los errores del servidor usan los nombres del cuerpo; los campos del formulario, los suyos.
const CAMPO_DE_ERROR = { fullName: 'fullName', email: 'email', phone: 'phone', document: 'document', method: 'method', address: 'address', city: 'city', province: 'province', postalCode: 'postalCode', notes: 'notes' };

// El retiro en el local se ofrece sólo si el negocio lo tiene habilitado (config/tienda.js).
const OPCIONES = [
  { valor: 'pickup', icono: Store, titulo: 'Retiro en el local', detalle: `${TIENDA.retiro.direccion} · ${TIENDA.retiro.horarios}`, precio: 'Gratis' },
  { valor: 'local_delivery', icono: MapPin, titulo: 'Envío en la ciudad de Salta', detalle: TIENDA.plazos.entregaLocal, precio: 'Gratis' },
  { valor: 'shipping', icono: Truck, titulo: 'Envío a todo el país', detalle: `Correo Argentino o Andreani. ${TIENDA.plazos.despacho} Gratis desde ${formatARS(TIENDA.envioInterior.gratisDesde)}.`, precio: null },
].filter((o) => o.valor !== 'pickup' || TIENDA.retiro.habilitado);

const MEDIOS = [
  ...(CLAVE_PUBLICA_MP ? [{ valor: 'tarjeta', icono: CreditCard, titulo: 'Tarjeta', detalle: 'Crédito o débito, sin salir del sitio' }] : []),
  { valor: 'mp', icono: Wallet, titulo: 'Mercado Pago', detalle: 'Con tu saldo u otros medios' },
];

const detalleTransferencia = ({ descuentoPct, descuentoMinUnidades: min }) => {
  if (!descuentoPct) return 'Desde tu banco o billetera';
  return min > 1 ? `${descuentoPct}% de descuento llevando ${min} o más` : `${descuentoPct}% de descuento`;
};
const medioTransferencia = (t, hayKits) => ({
  valor: 'transferencia', icono: Landmark, titulo: 'Transferencia',
  detalle: detalleTransferencia(t) + (t.descuentoPct && hayKits ? ' (no incluye kits)' : ''),
});

// Para cotizar un bulto grande, el cliente le escribe a Agus con el pedido ya armado.
const linkCotizar = (cantidad, provincia) =>
  'https://wa.me/' + TIENDA.whatsapp + '?text=' + encodeURIComponent(
    'Hola! Quiero hacer un pedido de ' + cantidad + ' productos con envío' + (provincia ? ' a ' + provincia : ' al interior') + ' y necesito que me cotices el envío.');

export default function CheckoutView() {
  const { items, listo, subtotal, unidades, unidadesSueltas, subtotalSuelto, hayKits, vaciar, conciliarConCatalogo } = useCarrito();
  const [f, setF] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState('');
  const [cambios, setCambios] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [pedidoCreado, setPedidoCreado] = useState(null);   // pedido creado cuyo pago falló: se reintenta SOBRE ESE pedido
  const [pendiente, setPendiente] = useState(null);         // pedido sin pagar de un intento anterior
  const [paso, setPaso] = useState(1);                      // 1: datos y entrega · 2: revisar y pagar
  const [medio, setMedio] = useState(CLAVE_PUBLICA_MP ? 'tarjeta' : 'mp');
  const [cobrado, setCobrado] = useState(false);            // ya se cobró y nos vamos a /pedido
  const restaurado = useRef(false);
  const [transferencia, recargarTransferencia] = useTransferencia();
  const medios = transferencia.habilitada ? [...MEDIOS, medioTransferencia(transferencia, hayKits)] : MEDIOS;

  // Datos del comprador: sólo en esta pestaña (sessionStorage), se borran al cerrarla.
  useEffect(() => {
    const g = leerSesion(CLAVE_DATOS);
    if (g) setF((p) => ({ ...p, ...g, method: g.method === 'pickup' && !TIENDA.retiro.habilitado ? '' : g.method }));
  }, []);
  useEffect(() => {
    if (!restaurado.current) { restaurado.current = true; return; }
    escribirSesion(CLAVE_DATOS, f);
  }, [f]);

  const irAlPaso = (n) => { setPaso(n); setErrorGeneral(''); window.scrollTo({ top: 0 }); };
  const enviandoRef = useRef(false);
  const redirigiendo = useRef(false);   // true cuando ya nos vamos a MercadoPago: el botón NO se destraba

  // El puntero al último pedido puede estar viejo (ya se pagó, o se canceló): antes de ofrecerlo
  // como "pedido sin pagar" se verifica con el servidor.
  useEffect(() => {
    const g = leerSesion(CLAVE_PEDIDO);
    if (!g?.orderId) return;
    fetch('/api/order-details?orderId=' + encodeURIComponent(g.orderId) + '&token=' + encodeURIComponent(g.token), { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        const abierto = j.ok && (j.pedido.payment_status === 'pending' || j.pedido.payment_status === 'failed') && j.pedido.order_status !== 'cancelled';
        if (abierto) setPendiente(g); else { try { window.sessionStorage.removeItem(CLAVE_PEDIDO); } catch { /* ok */ } }
      })
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (listo) conciliarConCatalogo().then(setCambios);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listo]);

  const set = (campo) => (e) => {
    const valor = e.target.value;
    setF((p) => ({ ...p, [campo]: valor }));
    if (errores[campo]) setErrores((p) => ({ ...p, [campo]: undefined }));
  };

  const elegirMetodo = (metodo) => {
    setF((p) => ({
      ...p, method: metodo,
      // El envío local sólo existe en la ciudad de Salta: se completa y se fija.
      ...(metodo === 'local_delivery' ? { city: 'Salta', province: 'Salta' } : (p.method === 'local_delivery' ? { city: '', province: '' } : {})),
    }));
    setErrores((p) => ({ ...p, method: undefined, city: undefined, province: undefined }));
  };

  const envio = useMemo(() => (f.method ? calcularEnvio({ subtotal, unidades, metodo: f.method, provincia: f.province, ciudad: f.city }) : null), [subtotal, unidades, f.method, f.province, f.city]);
  const aCotizar = envio && !envio.ok && envio.error === 'envio_a_cotizar';
  const costoEnvio = envio?.ok ? envio.costo : 0;
  const porTransferencia = paso === 2 && medio === 'transferencia';
  const descuento = porTransferencia ? descuentoTransferencia(subtotalSuelto, unidadesSueltas, transferencia) : 0;
  const total = subtotal - descuento + costoEnvio;

  const armarCuerpo = () => ({
    items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
    cliente: { fullName: f.fullName, email: f.email, phone: f.phone, document: f.document },
    entrega: { method: f.method, address: f.address, city: f.city, province: f.province, postalCode: f.postalCode },
    notes: f.notes,
    medio: medio === 'transferencia' ? 'transferencia' : 'mercadopago',
  });

  // Misma compra → misma clave (un doble clic o un reintento NO crea otro pedido).
  // Si el cliente cambió algo, es otra compra → clave nueva.
  const claveDeIntento = (cuerpo, forzarNueva = false) => {
    const huella = JSON.stringify(cuerpo);
    const guardado = leerSesion(CLAVE_INTENTO);
    if (!forzarNueva && guardado?.huella === huella) return guardado.key;
    const key = uuid();
    escribirSesion(CLAVE_INTENTO, { huella, key });
    return key;
  };

  const enfocarPrimerError = (errs) => {
    const orden = ['items', 'fullName', 'email', 'phone', 'document', 'method', 'address', 'city', 'province', 'postalCode', 'notes'];
    const primero = orden.find((k) => errs[k]);
    if (primero) document.getElementById(primero === 'method' ? 'metodo-entrega' : primero)?.focus?.();
  };

  const irAPagar = async (orderId, token) => {
    const r = await postJson('/api/mp-preference', { orderId, token });
    if (r.json.ok && r.json.initPoint) {
      redirigiendo.current = true;
      vaciar();                                     // el pedido ya existe: el carrito cumplió su función
      window.location.assign(r.json.initPoint);
      return true;
    }
    setErrorGeneral(r.json.message || 'No pudimos iniciar el pago. Probá de nuevo en un momento.');
    return false;
  };

  // Crea el pedido (o devuelve el ya creado en este intento). null = no se pudo, ya está avisado.
  const asegurarPedido = async (cuerpo) => {
    // Un pedido ya creado sirve sólo para el mismo medio: por transferencia el total puede ser otro.
    if (pedidoCreado && pedidoCreado.medio === cuerpo.medio) return pedidoCreado;

    // 1) ¿cambió algún precio mientras compraba? Se avisa ANTES de cobrar.
    const nuevos = await conciliarConCatalogo();
    if (nuevos.length) { setCambios(nuevos); setErrorGeneral('Cambió algún precio. Revisá el total y volvé a confirmar.'); return null; }

    // 2) crear el pedido (el servidor recalcula precios y envío, y confirma que el total coincide)
    const enviar = (forzar) => postJson('/api/create-order', { ...cuerpo, idempotencyKey: claveDeIntento(cuerpo, forzar), expectedTotal: total });
    let r = await enviar(false);
    if (r.status === 409 && r.json.error === 'idempotencia_conflicto') r = await enviar(true);

    if (r.status === 409 && r.json.error === 'precio_cambio') {
      setErrorGeneral(`El total cambió a ${formatARS(r.json.total)}. Revisalo y volvé a confirmar.`);
      setCambios(await conciliarConCatalogo());
      await recargarTransferencia();                // pudo cambiar el descuento mientras compraba
      return null;
    }
    if (!r.json.ok) {
      if (r.json.error === 'transferencia_no_disponible') { setMedio(MEDIOS[0].valor); await recargarTransferencia(); }
      if (r.json.errores) { setPaso(1); setErrores(r.json.errores); requestAnimationFrame(() => enfocarPrimerError(r.json.errores)); }
      setErrorGeneral(r.json.message || 'No pudimos crear el pedido. Probá de nuevo.');
      return null;
    }

    const creado = { orderId: r.json.orderId, token: r.json.token, orderNumber: r.json.orderNumber, medio: cuerpo.medio };
    escribirSesion(CLAVE_PEDIDO, creado);
    setPedidoCreado(creado);
    return creado;
  };

  // Un solo pago en curso a la vez; si se cortó la conexión, se avisa.
  const conBloqueo = async (tarea) => {
    if (enviandoRef.current) return false;            // doble clic
    enviandoRef.current = true; setEnviando(true); setErrorGeneral('');
    try {
      return await tarea();
    } catch {
      setErrorGeneral('Se cortó la conexión. Revisá tu internet y probá de nuevo.');
      return false;
    } finally {
      // sólo se destraba si NO nos fuimos de la página
      if (!redirigiendo.current) { enviandoRef.current = false; setEnviando(false); }
    }
  };

  const validar = () => {
    const cuerpo = armarCuerpo();
    const v = validarCheckout({ ...cuerpo, idempotencyKey: uuid() });
    if (!v.ok) { setPaso(1); setErrores(v.errores); setErrorGeneral('Revisá los campos marcados.'); requestAnimationFrame(() => enfocarPrimerError(v.errores)); return null; }
    setErrores({});
    return cuerpo;
  };

  const irAlPedido = (pedido, estado) => {
    redirigiendo.current = true;
    setCobrado(true);                               // saca el formulario antes de que el total cambie
    vaciar();
    window.location.assign(`/pedido?orderId=${pedido.orderId}&token=${pedido.token}${estado ? `&status=${estado}` : ''}`);
    return true;
  };

  // Botón principal: paso 1 → paso 2; en el paso 2, ir a MercadoPago o confirmar la transferencia.
  const confirmar = async (e) => {
    e?.preventDefault();
    setErrorGeneral('');
    const cuerpo = validar();
    if (!cuerpo) return;
    if (!pedidoCreado && paso === 1) { irAlPaso(2); return; }
    await conBloqueo(async () => {
      const pedido = await asegurarPedido(cuerpo);
      if (!pedido) return false;
      return pedido.medio === 'transferencia' ? irAlPedido(pedido) : irAPagar(pedido.orderId, pedido.token);
    });
  };

  // Formulario de tarjeta: cobra sin salir del sitio.
  const pagarConTarjeta = async (datos) => {
    const cuerpo = validar();
    if (!cuerpo) return false;
    return conBloqueo(async () => {
      const pedido = await asegurarPedido(cuerpo);
      if (!pedido) return false;
      const r = await postJson('/api/mp-process-payment', {
        orderId: pedido.orderId,
        token: pedido.token,
        cardToken: datos.token,
        paymentMethodId: datos.payment_method_id,
        issuerId: datos.issuer_id,
        installments: datos.installments,
        payer: datos.payer,
      });
      if (!r.json.ok) {
        setErrorGeneral(r.json.message || 'No pudimos procesar el pago. Probá de nuevo.');
        return false;
      }
      return irAlPedido(pedido, r.json.status === 'approved' ? 'success' : 'pending');
    });
  };

  // ───────────────────────────── estados sin formulario ─────────────────────────────
  if (!listo) {
    return <section className="pt-28 pb-24 px-4 min-h-[70vh]"><div className="flex justify-center py-24" role="status" aria-label="Cargando"><div className="animate-spin rounded-full h-10 w-10 border-b-2 border-amber-900" /></div></section>;
  }

  if (items.length === 0 && !pedidoCreado) {
    return (
      <section className="pt-28 pb-24 px-4 bg-stone-50 min-h-[70vh]">
        <div className="container mx-auto max-w-xl text-center">
          {/* Si el carrito quedó vacío porque sacamos productos que ya no existen, hay que decirlo */}
          <div className="text-left"><AvisosCarrito cambios={cambios} /></div>
          {pendiente ? (
            <div className="bg-white rounded-3xl border border-amber-200 p-10">
              <h1 className="text-2xl font-serif font-bold text-amber-900 mb-3">Tenés un pedido sin pagar</h1>
              <p className="text-stone-600 mb-7">Pedido <b>{pendiente.orderNumber}</b>. Podés retomar el pago donde lo dejaste.</p>
              <Button asChild className="bg-amber-800 hover:bg-amber-900 text-white rounded-full px-8 py-6"><Link href={`/pedido?orderId=${pendiente.orderId}&token=${pendiente.token}`}>Ver mi pedido y pagar</Link></Button>
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-stone-100 p-10">
              <h1 className="text-2xl font-serif font-bold text-stone-800 mb-3">No hay nada para comprar</h1>
              <p className="text-stone-500 mb-7">Tu carrito está vacío.</p>
              <Button asChild className="bg-amber-800 hover:bg-amber-900 text-white rounded-full px-8 py-6"><Link href="/productos">Ver productos</Link></Button>
            </div>
          )}
        </div>
      </section>
    );
  }

  const tarjeta = 'bg-white rounded-2xl border border-stone-100 shadow-sm p-4 sm:p-6';

  return (
    <section className="pt-28 pb-24 px-4 bg-stone-50">
      <div className="container mx-auto max-w-5xl">
        <Link href="/carrito" className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-amber-800 mb-4"><ArrowLeft size={15} /> Volver al carrito</Link>
        <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
          <h1 className="text-3xl md:text-4xl font-serif font-bold text-amber-900">Finalizar compra</h1>
          <ol aria-label="Pasos de la compra" className="flex items-center gap-2 text-sm">
            {['Datos y envío', 'Pago'].map((nombre, i) => {
              const n = i + 1;
              return (
                <li key={nombre} aria-current={paso === n ? 'step' : undefined} className="flex items-center gap-2">
                  {i > 0 && <span className="h-px w-6 bg-stone-300" />}
                  <span className={`flex items-center gap-2 rounded-full border px-3 py-1.5 ${paso === n ? 'border-amber-800 bg-amber-800 text-white' : 'border-stone-200 bg-white text-stone-400'}`}>
                    <b>{n}</b> {nombre}
                  </span>
                </li>
              );
            })}
          </ol>
        </div>

        <AvisosCarrito cambios={cambios} />

        {pedidoCreado && !enviando && (
          <div role="status" className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <p className="font-semibold mb-1">Tu pedido <b>{pedidoCreado.orderNumber}</b> ya está anotado y falta el pago.</p>
            <p>No lo vas a duplicar: podés reintentar acá, con otra tarjeta o desde MercadoPago.</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
          <div className="lg:col-span-2 min-w-0 space-y-6">
            {paso === 1 && (<form id="datos-compra" onSubmit={confirmar} noValidate className="space-y-6">
            {/* 1. datos */}
            <fieldset className={tarjeta} disabled={!!pedidoCreado}>
              <legend className="sr-only">Tus datos</legend>
              <h2 className="font-serif font-bold text-lg text-stone-800 mb-1">Tus datos</h2>
              <p className="text-xs text-stone-500 mb-5">Los usamos para tu pedido. <a href="/privacidad" target="_blank" className="underline">Privacidad</a> · <a href="/terminos" target="_blank" className="underline">Términos y condiciones</a></p>
              <div className="grid sm:grid-cols-2 gap-4">
                <Campo id="fullName" label="Nombre y apellido" requerido error={errores.fullName} className="sm:col-span-2">
                  {(p) => <input {...p} value={f.fullName} onChange={set('fullName')} autoComplete="name" maxLength={100} />}
                </Campo>
                <Campo id="email" label="Email" requerido error={errores.email} ayuda="Te mandamos ahí la confirmación del pedido.">
                  {(p) => <input {...p} type="email" value={f.email} onChange={set('email')} autoComplete="email" inputMode="email" />}
                </Campo>
                <Campo id="phone" label="Teléfono / WhatsApp" requerido error={errores.phone} ayuda="Con código de área.">
                  {(p) => <input {...p} type="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" placeholder="387 4000000" />}
                </Campo>
                <Campo id="document" label="DNI o CUIT" error={errores.document} ayuda="Si lo dejás, MercadoPago no te lo vuelve a pedir." className="sm:col-span-2">
                  {(p) => <input {...p} value={f.document} onChange={set('document')} inputMode="numeric" autoComplete="off" />}
                </Campo>
              </div>
            </fieldset>

            {/* 2. entrega */}
            <fieldset className={tarjeta} disabled={!!pedidoCreado}>
              <legend className="sr-only">Cómo recibir tu pedido</legend>
              <h2 className="font-serif font-bold text-lg text-stone-800 mb-5">Cómo lo recibís</h2>

              <div id="metodo-entrega" tabIndex={-1} role="radiogroup" aria-label="Forma de entrega" aria-invalid={!!errores.method || undefined} aria-describedby={errores.method ? 'method-error' : undefined} className="grid gap-3 outline-none">
                {OPCIONES.map(({ valor, icono: Icono, titulo, detalle, precio }) => {
                  const costo = valor === 'shipping' && f.method === 'shipping' && envio?.ok ? (envio.costo === 0 ? 'Gratis' : formatARS(envio.costo)) : precio;
                  return (
                    <label key={valor} className="block cursor-pointer">
                      <input type="radio" name="metodo" value={valor} checked={f.method === valor} onChange={() => elegirMetodo(valor)} className="peer sr-only" />
                      <span className="flex items-start gap-3 rounded-xl border-2 border-stone-200 p-3.5 sm:p-4 transition-colors peer-checked:border-amber-700 peer-checked:bg-amber-50/60 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-700 hover:border-stone-300">
                        <Icono size={20} className="mt-0.5 shrink-0 text-amber-700" />
                        <span className="flex-1 min-w-0">
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="font-semibold text-stone-800">{titulo}</span>
                            {costo && <span className="shrink-0 text-sm font-bold text-amber-900">{costo}</span>}
                          </span>
                          <span className="block text-sm text-stone-500 mt-0.5 leading-relaxed">{detalle}</span>
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
              {errores.method && <p id="method-error" role="alert" className="mt-2 text-xs font-medium text-red-600">{errores.method}</p>}
              {aCotizar && (
                <div role="alert" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  <p className="font-semibold mb-1">Tu pedido tiene más de {TIENDA.envioInterior.maxUnidadesTarifaPlana} productos</p>
                  <p className="mb-3">El envío de un bulto más grande cuesta distinto y lo confirmamos nosotros. Escribinos y te pasamos el costo.</p>
                  <a href={linkCotizar(unidades, f.province)} target="_blank" rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-full bg-green-600 hover:bg-green-700 text-white font-medium px-5 py-2.5">
                    Cotizar el envío por WhatsApp
                  </a>
                </div>
              )}
              {envio && !envio.ok && !aCotizar && <p role="alert" className="mt-2 text-xs font-medium text-red-600">{envio.error === 'envio_local_solo_salta' ? 'El envío gratis es sólo para la ciudad de Salta.' : 'Revisá la forma de entrega.'}</p>}

              {f.method && f.method !== 'pickup' && (
                <div className="grid sm:grid-cols-2 gap-4 mt-6 pt-6 border-t border-stone-100">
                  <Campo id="address" label="Calle y número" requerido error={errores.address} className="sm:col-span-2" ayuda="Podés sumar piso, depto o referencias.">
                    {(p) => <input {...p} value={f.address} onChange={set('address')} autoComplete="street-address" maxLength={200} />}
                  </Campo>
                  <Campo id="city" label="Ciudad" requerido error={errores.city}>
                    {(p) => <input {...p} value={f.city} onChange={set('city')} autoComplete="address-level2" disabled={f.method === 'local_delivery'} />}
                  </Campo>
                  <Campo id="province" label="Provincia" requerido error={errores.province}>
                    {(p) => (
                      <select {...p} value={f.province} onChange={set('province')} autoComplete="address-level1" disabled={f.method === 'local_delivery'}>
                        <option value="">Elegí una provincia</option>
                        {PROVINCIAS.map((n) => <option key={n} value={n}>{n}</option>)}
                      </select>
                    )}
                  </Campo>
                  <Campo id="postalCode" label="Código postal" error={errores.postalCode}>
                    {(p) => <input {...p} value={f.postalCode} onChange={set('postalCode')} autoComplete="postal-code" inputMode="text" maxLength={8} />}
                  </Campo>
                </div>
              )}

              <Campo id="notes" label="Comentarios sobre tu pedido" error={errores.notes} className="mt-6" ayuda="Por ejemplo: horario para recibirlo o cómo llegar.">
                {(p) => <textarea {...p} rows={3} value={f.notes} onChange={set('notes')} maxLength={TIENDA.limites.maxNotas} />}
              </Campo>
            </fieldset>
            {!pedidoCreado && <SumaAntesDePagar />}
            </form>)}

            {paso === 2 && (
              <div className={tarjeta}>
                <h2 className="font-serif font-bold text-lg text-stone-800 mb-4">Revisá y pagá</h2>
                <dl className="divide-y divide-stone-100 text-sm">
                  {[
                    ['Contacto', [f.fullName, f.email, f.phone].filter(Boolean).join(' · ')],
                    ['Entrega', [OPCIONES.find((o) => o.valor === f.method)?.titulo, f.method !== 'pickup' && [f.address, f.city, f.province].filter(Boolean).join(', ')].filter(Boolean).join(' · ')],
                    ...(f.notes ? [['Comentarios', f.notes]] : []),
                  ].map(([titulo, valor]) => (
                    <div key={titulo} className="flex items-start gap-3 py-3">
                      <dt className="w-24 shrink-0 text-stone-400">{titulo}</dt>
                      <dd className="flex-1 min-w-0 [overflow-wrap:anywhere] text-stone-700">{valor}</dd>
                      {!pedidoCreado && <button type="button" onClick={() => irAlPaso(1)} aria-label={`Editar ${titulo.toLowerCase()}`} className="shrink-0 text-amber-800 hover:underline">Editar</button>}
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {paso === 2 && (
              <div className={tarjeta}>
                <h2 className="font-serif font-bold text-lg text-stone-800 mb-4">¿Cómo querés pagar?</h2>
                {medio !== 'transferencia' && <div className="mb-5"><CompraSegura /></div>}
                {medios.length > 1 && (
                  <div role="radiogroup" aria-label="Medio de pago" className={`grid gap-3 mb-5 ${medios.length === 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
                    {medios.map(({ valor, icono: Icono, titulo, detalle }) => (
                      <label key={valor} className="block cursor-pointer">
                        <input type="radio" name="medio" value={valor} checked={medio === valor} disabled={enviando} onChange={() => { setMedio(valor); setErrorGeneral(''); }} className="peer sr-only" />
                        <span className="flex h-full items-start gap-3 rounded-xl border-2 border-stone-200 p-3.5 transition-colors peer-checked:border-amber-700 peer-checked:bg-amber-50/60 peer-focus-visible:ring-2 peer-focus-visible:ring-amber-700 hover:border-stone-300">
                          <Icono size={20} className="mt-0.5 shrink-0 text-amber-700" />
                          <span>
                            <span className="block font-semibold text-stone-800">{titulo}</span>
                            <span className="block text-sm text-stone-500">{detalle}</span>
                          </span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}
                {cobrado ? (
                  <p role="status" className="flex items-center gap-2 text-sm text-stone-600"><Loader2 size={16} className="animate-spin" /> Listo. Abriendo tu pedido…</p>
                ) : medio === 'transferencia' ? (
                    <p className="flex items-start gap-2 rounded-xl bg-stone-50 border border-stone-100 p-3 text-sm text-stone-600">
                      <Landmark size={16} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>Confirmás el pedido y te mostramos el alias para transferir. Lo preparamos cuando veamos la transferencia.</span>
                    </p>
                  ) : medio === 'tarjeta'
                  ? <PagoTarjeta key={total} monto={total} email={f.email} onPagar={pagarConTarjeta} />
                  : (
                    <p className="flex items-start gap-2 rounded-xl bg-stone-50 border border-stone-100 p-3 text-sm text-stone-600">
                      <Lock size={16} className="mt-0.5 shrink-0 text-amber-700" />
                      <span>Vas al sitio de MercadoPago a completar el pago. Después volvés acá con tu pedido.</span>
                    </p>
                  )}
              </div>
            )}
          </div>

          {/* resumen */}
          <aside className="lg:sticky lg:top-28 p-6 bg-white rounded-2xl border border-stone-100 shadow-sm">
            <h2 className="font-serif font-bold text-lg text-stone-800 mb-4">Tu pedido</h2>
            <ul className="space-y-3 mb-5 max-h-64 overflow-y-auto pr-1">
              {items.map((i) => (
                <li key={i.productId} className="flex items-center gap-3 text-sm">
                  <div className="relative h-12 w-12 shrink-0 rounded-lg bg-stone-50 flex items-center justify-center overflow-hidden">
                    {i.image ? <Image src={i.image} alt="" fill sizes="48px" className="object-contain p-0.5 mix-blend-multiply" /> : <Leaf size={16} className="text-stone-300" />}
                  </div>
                  <span className="flex-1 min-w-0 text-stone-700 leading-snug">{i.name} <span className="text-stone-400">× {i.quantity}</span></span>
                  <span className="font-medium text-stone-800 tabular-nums">{formatARS(i.price * i.quantity)}</span>
                </li>
              ))}
            </ul>
            <div className="space-y-1.5 text-sm pt-4 border-t border-stone-100">
              <div className="flex justify-between text-stone-600"><span>Subtotal</span><span className="tabular-nums">{formatARS(subtotal)}</span></div>
              {descuento > 0 && <div className="flex justify-between text-emerald-700"><span>Descuento por transferencia</span><span className="tabular-nums">-{formatARS(descuento)}</span></div>}
              <div className="flex justify-between text-stone-600">
                <span>Envío</span>
                <span className="tabular-nums">{!envio ? 'Elegí cómo recibirlo' : envio.ok ? (envio.costo === 0 ? 'Gratis' : formatARS(envio.costo)) : aCotizar ? 'A cotizar' : '—'}</span>
              </div>
            </div>
            <div className="flex justify-between items-baseline pt-4 mt-4 border-t border-stone-100 mb-5">
              <span className="font-semibold text-stone-700">Total</span>
              <span className="text-2xl font-bold text-amber-900 tabular-nums" aria-live="polite">{formatARS(total)}</span>
            </div>

            {errorGeneral && (
              <p role="alert" className="mb-4 flex items-start gap-2 rounded-xl bg-red-50 border border-red-100 p-3 text-sm text-red-700">
                <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {errorGeneral}
              </p>
            )}

            {/* Con tarjeta, el botón de pagar es el del formulario de MercadoPago. */}
            {paso === 2 && medio === 'tarjeta' ? (
              <p className="text-center text-xs text-stone-500" aria-live="polite">
                {enviando && <><Loader2 size={14} className="inline animate-spin mr-1.5" /> Procesando el pago, no cierres la página…</>}
              </p>
            ) : (
              /* e.detail > 1 = segundo clic de un doble clic: sin esto, doble clic en "Continuar" paga de una */
              <Button
                type={paso === 1 ? 'submit' : 'button'} form={paso === 1 ? 'datos-compra' : undefined}
                onClick={(e) => { if (e.detail > 1) { e.preventDefault(); return; } if (paso === 2) confirmar(); }}
                disabled={enviando || aCotizar} className="w-full bg-amber-800 hover:bg-amber-900 disabled:opacity-70 text-white rounded-full py-6 text-base shadow-lg shadow-amber-900/10">
                {enviando
                  ? <><Loader2 size={18} className="animate-spin mr-2" /> Un momento…</>
                  : paso === 1 ? 'Continuar al pago'
                    : medio === 'transferencia' ? 'Confirmar pedido'
                      : <><Lock size={16} className="mr-2" /> Pagar con MercadoPago</>}
              </Button>
            )}
          </aside>
        </div>
      </div>
    </section>
  );
}
