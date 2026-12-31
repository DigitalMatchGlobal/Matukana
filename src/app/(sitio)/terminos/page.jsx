import React from 'react';
import Link from 'next/link';
import PaginaLegal, { Bloque } from '@/components/legales/PaginaLegal';
import DatosVendedor from '@/components/legales/DatosVendedor';
import { getVendedor } from '@/lib/catalogo';
import { formatARS } from '@/lib/tienda/dinero';
import { TIENDA } from '@/config/tienda';

export const revalidate = 60;
export const metadata = { title: 'Términos y condiciones', alternates: { canonical: '/terminos' } };

export default async function Terminos() {
  const vendedor = await getVendedor();
  const i = TIENDA.envioInterior;
  return (
    <PaginaLegal titulo="Términos y condiciones">
      <DatosVendedor vendedor={vendedor} />
      <Bloque titulo="Productos y precios">
        <p>Los precios están en pesos argentinos. El precio que vale es el que ves al confirmar tu pedido; el envío se muestra aparte antes de pagar.</p>
        <p>Los productos son de elaboración natural y no reemplazan la consulta ni el tratamiento médico.</p>
      </Bloque>
      <Bloque titulo="Medios de pago">
        <p>Tarjeta y saldo a través de Mercado Pago, y transferencia bancaria cuando está disponible. Los descuentos se muestran antes de confirmar. No guardamos los datos de tu tarjeta.</p>
        <p>Los pedidos por transferencia se preparan cuando vemos el pago acreditado.</p>
      </Bloque>
      <Bloque titulo="Envíos">
        <p>{TIENDA.plazos.entregaLocal} En la ciudad de Salta el envío es gratis.</p>
        <p>Al resto del país enviamos por {TIENDA.transportistas.join(' o ')}. {TIENDA.plazos.despacho} El envío cuesta {formatARS(i.tarifaPlana)} hasta {i.maxUnidadesTarifaPlana} unidades y es gratis desde {formatARS(i.gratisDesde)}; los pedidos más grandes se cotizan por WhatsApp.</p>
      </Bloque>
      <Bloque titulo="Arrepentimiento y devoluciones">
        <p>Tenés 10 días corridos para revocar la compra, contados desde que recibís el producto o desde que comprás, lo que ocurra último (art. 34, Ley 24.240). No tiene costo para vos y no necesitás registrarte: usá el <Link className="text-amber-800 underline" href="/arrepentimiento">botón de arrepentimiento</Link>. Dentro de las 24 horas tenés tu código de gestión.</p>
        <p>El derecho no alcanza a productos perecederos, ya usados o consumidos, hechos a tu medida o personalizados, o que por su naturaleza no puedan devolverse o puedan deteriorarse con rapidez (art. 1116, Código Civil y Comercial).</p>
        <p>Si tu pedido llega dañado o no es lo que compraste, escribinos y lo resolvemos sin costo.</p>
      </Bloque>
      <Bloque titulo="Tus datos">
        <p>Cómo los usamos está en la <Link className="text-amber-800 underline" href="/privacidad">política de privacidad</Link>.</p>
      </Bloque>
    </PaginaLegal>
  );
}
