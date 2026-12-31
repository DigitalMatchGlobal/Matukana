import CarritoView from '@/components/tienda/CarritoView';

// El carrito es de cada visitante: no tiene sentido que aparezca en Google.
export const metadata = {
  title: { absolute: 'Tu carrito | Matukana' },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <CarritoView />;
}
