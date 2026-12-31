'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { initMercadoPago, CardPayment } from '@mercadopago/sdk-react';
import { Loader2 } from 'lucide-react';

// Formulario de tarjeta de MercadoPago dentro de la página (Card Payment Brick), como en POV Store.
export const CLAVE_PUBLICA_MP = process.env.NEXT_PUBLIC_MP_PUBLIC_KEY?.trim() || '';

let iniciado = false;

/** `onPagar(datos)` devuelve true si el pago siguió adelante; false re-habilita el formulario. */
export default function PagoTarjeta({ monto, email, onPagar }) {
  const [listo, setListo] = useState(false);
  const [sdk, setSdk] = useState(false);
  const [fallo, setFallo] = useState(false);
  const pagar = useRef(onPagar);
  pagar.current = onPagar;

  useEffect(() => {
    if (!iniciado) { initMercadoPago(CLAVE_PUBLICA_MP, { locale: 'es-AR' }); iniciado = true; }
    setSdk(true);
  }, []);

  // El SDK vuelve a montar el formulario (y borra lo escrito) si cambian estos objetos o
  // funciones: por eso van memorizados.
  const props = useMemo(() => ({
    initialization: { amount: monto, payer: { email } },
    customization: {
      paymentMethods: { maxInstallments: 12 },
      visual: { style: { theme: 'default', customVariables: { baseColor: '#92400e', borderRadiusMedium: '12px', borderRadiusLarge: '16px' } } },
    },
    onReady: () => setListo(true),
    onError: (e) => { console.error('[PagoTarjeta]', e); if (e?.type === 'critical') setFallo(true); },
    onSubmit: async (datos) => {
      if (!(await pagar.current(datos))) throw new Error('pago no completado');
    },
  }), [monto, email]);

  if (fallo) {
    return <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">No pudimos cargar el formulario de tarjeta. Elegí “Mercado Pago” para pagar.</p>;
  }
  return (
    <div>
      {!listo && <div className="flex justify-center py-10 text-stone-400" role="status" aria-label="Cargando el formulario de tarjeta"><Loader2 className="animate-spin" /></div>}
      {sdk && <CardPayment {...props} />}
    </div>
  );
}
