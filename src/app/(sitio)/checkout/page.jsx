import CheckoutView from '@/components/tienda/CheckoutView';

export const metadata = {
  title: { absolute: 'Finalizar compra | Matukana' },
  robots: { index: false, follow: false },
};

export default function Page() {
  return <CheckoutView />;
}
