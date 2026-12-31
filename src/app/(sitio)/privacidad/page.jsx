import React from 'react';
import PaginaLegal, { Bloque } from '@/components/legales/PaginaLegal';
import { getVendedor } from '@/lib/catalogo';
import { TIENDA } from '@/config/tienda';

export const revalidate = 60;
export const metadata = { title: 'Política de privacidad', alternates: { canonical: '/privacidad' } };

export default async function Privacidad() {
  const v = await getVendedor();
  return (
    <PaginaLegal titulo="Política de privacidad">
      <Bloque titulo="Responsable">
        <p>{v.nombre ? `${v.nombre} (${TIENDA.nombre})` : TIENDA.nombre}{v.domicilio ? `, ${v.domicilio}` : ''}. Correo: {v.correo}.</p>
      </Bloque>
      <Bloque titulo="Qué datos pedimos y para qué">
        <p>Para comprar: nombre, correo, teléfono, dirección de entrega si hay envío y, si querés, tu documento. Los usamos para cobrar, preparar y entregar el pedido, avisarte cómo va y atender reclamos.</p>
        <p>Para una solicitud de arrepentimiento: nombre, correo y lo que nos escribas.</p>
        <p>Sin esos datos no podemos tomar el pedido. No los vendemos ni los usamos para publicidad.</p>
      </Bloque>
      <Bloque titulo="Con quién se comparten">
        <p>Sólo con quienes hacen falta para la compra: Mercado Pago (cobro), {TIENDA.transportistas.join(' y ')} (envío) y los proveedores que alojan el sitio y la base de datos y envían los correos, que pueden tener servidores fuera de Argentina.</p>
      </Bloque>
      <Bloque titulo="En tu navegador">
        <p>Guardamos el carrito en tu dispositivo para que no se pierda. El sitio no usa cookies de publicidad ni de seguimiento.</p>
      </Bloque>
      <Bloque titulo="Tus derechos">
        <p>Podés pedir acceder, corregir, actualizar o borrar tus datos escribiendo a {v.correo}. El acceso es gratuito a intervalos no inferiores a seis meses, salvo que acredites un interés legítimo (art. 14, Ley 25.326).</p>
        <p>LA AGENCIA DE ACCESO A LA INFORMACIÓN PÚBLICA, en su carácter de Órgano de Control de la Ley N° 25.326, tiene la atribución de atender las denuncias y reclamos que interpongan quienes resulten afectados en sus derechos por incumplimiento de las normas vigentes en materia de protección de datos personales.</p>
      </Bloque>
    </PaginaLegal>
  );
}
