import { TIENDA } from '@/config/tienda';
import { normalizar } from '@/lib/tienda/provincias';

/**
 * Cuánto cuesta el envío. Función pura: la usan el servidor (que es el que manda, porque el
 * total se calcula allá) y el checkout (para mostrarle el costo al cliente antes de pagar).
 *
 * @param {{ subtotal: number, unidades?: number, metodo: 'pickup'|'local_delivery'|'shipping', provincia?: string, ciudad?: string }} p
 * @returns {{ ok: true, costo: number, gratis: boolean, motivo: string } | { ok: false, error: string }}
 */
export function calcularEnvio({ subtotal, unidades = 0, metodo, provincia, ciudad }) {
  if (metodo === 'pickup') return { ok: true, costo: 0, gratis: true, motivo: 'retiro' };

  if (metodo === 'local_delivery') {
    const esLocal =
      normalizar(provincia) === normalizar(TIENDA.envioLocal.provincia) &&
      TIENDA.envioLocal.ciudades.includes(normalizar(ciudad));
    // El envío gratis en la ciudad vale SÓLO en la ciudad: no se puede pedir "local" para otro lado.
    if (!esLocal) return { ok: false, error: 'envio_local_solo_salta' };
    return { ok: true, costo: 0, gratis: true, motivo: 'local' };
  }

  if (metodo === 'shipping') {
    if (subtotal >= TIENDA.envioInterior.gratisDesde) return { ok: true, costo: 0, gratis: true, motivo: 'monto' };
    // Un bulto más grande cuesta distinto y Agus lo confirma a mano: no se puede cobrar un número
    // que no se sabe. Se corta acá, en la regla, así ni el checkout ni el servidor lo dejan pasar.
    if (unidades > TIENDA.envioInterior.maxUnidadesTarifaPlana) return { ok: false, error: 'envio_a_cotizar' };
    return { ok: true, costo: TIENDA.envioInterior.tarifaPlana, gratis: false, motivo: 'tarifa' };
  }

  return { ok: false, error: 'metodo_invalido' };
}
