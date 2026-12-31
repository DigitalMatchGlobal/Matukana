// Validación de una solicitud de arrepentimiento. No se pide cuenta ni ningún otro trámite
// (Disposición 954/2025): alcanza con saber quién es y cómo contestarle.
const texto = (v, max) => String(v ?? '').trim().slice(0, max);

export function validarArrepentimiento(cuerpo) {
  const datos = {
    name: texto(cuerpo?.name, 120),
    email: texto(cuerpo?.email, 200),
    order_number: texto(cuerpo?.orderNumber, 40),
    message: texto(cuerpo?.message, 1000),
  };
  const errores = {};
  if (!datos.name) errores.name = 'Decinos tu nombre.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email)) errores.email = 'Revisá el correo: ahí te contestamos.';
  return { ok: Object.keys(errores).length === 0, errores, datos };
}
