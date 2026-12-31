// Ajustes que el dueño edita en /admin (tabla store_settings). Sirve en el navegador y en el servidor.

// Lo que puede leer cualquiera. El correo de avisos queda afuera a propósito (ver la migración).
export const COLUMNAS_PUBLICAS = 'transfer_enabled, transfer_alias, transfer_holder, transfer_cbu, transfer_bank, transfer_discount_pct, transfer_discount_min_units';

export function aTransferencia(fila) {
  const t = {
    alias: fila?.transfer_alias || '',
    titular: fila?.transfer_holder || '',
    cbu: fila?.transfer_cbu || '',
    banco: fila?.transfer_bank || '',
    descuentoPct: Number(fila?.transfer_discount_pct) || 0,
    descuentoMinUnidades: Number(fila?.transfer_discount_min_units) || 1,
  };
  return { ...t, habilitada: Boolean(fila?.transfer_enabled && t.alias && t.titular) };
}

// Si no se puede leer, la transferencia queda apagada: mejor no ofrecerla que mostrar datos a medias.
export async function leerTransferencia(supabase) {
  const { data, error } = await supabase.from('store_settings').select(COLUMNAS_PUBLICAS).eq('id', 1).maybeSingle();
  if (error) console.error('[ajustes] transferencia:', error.message);
  return aTransferencia(data);
}

/** Sólo servidor (o admin con sesión). */
export async function leerCorreoAvisos(supabase) {
  const { data, error } = await supabase.from('store_settings').select('sales_email').eq('id', 1).maybeSingle();
  if (error) console.error('[ajustes] correo de avisos:', error.message);
  return data?.sales_email || '';
}

// Dígitos verificadores de un CBU o CVU: atrapa un número mal copiado antes de que alguien le transfiera.
const verificador = (digitos, pesos) => (10 - (pesos.reduce((s, peso, i) => s + peso * Number(digitos[i]), 0) % 10)) % 10;
export const cbuValido = (cbu) =>
  /^\d{22}$/.test(cbu) &&
  verificador(cbu, [7, 1, 3, 9, 7, 1, 3]) === Number(cbu[7]) &&
  verificador(cbu.slice(8), [3, 9, 7, 1, 3, 9, 7, 1, 3, 9, 7, 1, 3]) === Number(cbu[21]);

/** Valida el formulario de Ajustes. Devuelve { errores, fila } con la fila lista para guardar. */
export function validarAjustes(f) {
  const fila = {
    transfer_enabled: Boolean(f.transfer_enabled),
    transfer_alias: String(f.transfer_alias || '').trim(),
    transfer_holder: String(f.transfer_holder || '').trim(),
    transfer_cbu: String(f.transfer_cbu || '').replace(/\s/g, ''),
    transfer_bank: String(f.transfer_bank || '').trim(),
    transfer_discount_pct: String(f.transfer_discount_pct ?? '').trim() === '' ? 0 : Number(f.transfer_discount_pct),
    transfer_discount_min_units: String(f.transfer_discount_min_units ?? '').trim() === '' ? 1 : Number(f.transfer_discount_min_units),
    sales_email: String(f.sales_email || '').trim(),
    seller_name: String(f.seller_name || '').trim(),
    seller_tax_id: String(f.seller_tax_id || '').trim(),
    seller_address: String(f.seller_address || '').trim(),
    contact_email: String(f.contact_email || '').trim(),
  };
  const errores = {};
  if (fila.transfer_alias && !/^[A-Za-z0-9.-]{6,20}$/.test(fila.transfer_alias)) errores.transfer_alias = 'Entre 6 y 20 caracteres: letras, números, punto o guion.';
  if (fila.transfer_enabled && !fila.transfer_alias) errores.transfer_alias = 'Falta el alias.';
  if (fila.transfer_enabled && !fila.transfer_holder) errores.transfer_holder = 'Falta el titular.';
  if (fila.transfer_cbu && !cbuValido(fila.transfer_cbu)) errores.transfer_cbu = 'El número no es válido. Revisá los 22 dígitos.';
  if (!Number.isInteger(fila.transfer_discount_pct) || fila.transfer_discount_pct < 0 || fila.transfer_discount_pct > 50) errores.transfer_discount_pct = 'Un número entero entre 0 y 50.';
  if (!Number.isInteger(fila.transfer_discount_min_units) || fila.transfer_discount_min_units < 1 || fila.transfer_discount_min_units > 50) errores.transfer_discount_min_units = 'Un número entero entre 1 y 50.';
  if (fila.sales_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fila.sales_email)) errores.sales_email = 'El correo no es válido.';
  if (fila.seller_tax_id && fila.seller_tax_id.replace(/\D/g, '').length !== 11) errores.seller_tax_id = 'El CUIT tiene 11 números.';
  if (fila.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fila.contact_email)) errores.contact_email = 'El correo no es válido.';
  return { errores, fila };
}
