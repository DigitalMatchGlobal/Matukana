import React from 'react';
import { TIENDA } from '@/config/tienda';
import { Bloque } from './PaginaLegal';

// Quién vende y cómo reclamarle. Lo que no esté cargado en /admin → Ajustes no se muestra.
export default function DatosVendedor({ vendedor }) {
  const filas = [
    ['Nombre comercial', TIENDA.nombre], ['Titular', vendedor.nombre], ['CUIT', vendedor.cuit],
    ['Domicilio', vendedor.domicilio], ['Correo', vendedor.correo],
  ].filter(([, v]) => v);
  return (
    <Bloque titulo="Quién vende y atención al cliente">
      <dl>{filas.map(([k, v]) => <div key={k}><dt className="inline font-medium text-stone-700">{k}: </dt><dd className="inline">{v}</dd></div>)}</dl>
      <p>
        Consultas y reclamos: <a className="text-amber-800 underline" href={'https://wa.me/' + TIENDA.whatsapp} target="_blank" rel="noopener noreferrer">WhatsApp +{TIENDA.whatsapp}</a> o al correo.
        El área de atención al cliente atiende {TIENDA.horario.texto.toLowerCase()}.
      </p>
    </Bloque>
  );
}
