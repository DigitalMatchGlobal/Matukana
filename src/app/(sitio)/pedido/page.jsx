import { Suspense } from 'react';
import PedidoView from '@/components/tienda/PedidoView';

// Es la página de UN pedido, protegida por el token del enlace: nada para Google.
export const metadata = {
  title: { absolute: 'Tu pedido | Matukana' },
  robots: { index: false, follow: false },
};

export default function Page() {
  // useSearchParams necesita un Suspense para poder prerenderizar la página.
  return (
    <Suspense fallback={<section className="pt-28 pb-24 min-h-[70vh]" />}>
      <PedidoView />
    </Suspense>
  );
}
