// Cliente mínimo de Resend sobre fetch (mismo criterio que POV Store). Sólo servidor.
// Sin RESEND_API_KEY no manda nada y lo deja en el log. NUNCA lanza: un correo que falla no
// puede tumbar un cobro. RESEND_API_BASE existe para las pruebas locales.
export async function enviarCorreo({ para, asunto, html, texto, responderA }) {
  const clave = process.env.RESEND_API_KEY;
  if (!clave) { console.warn(`[correo] sin RESEND_API_KEY: "${asunto}" NO enviado`); return { enviado: false, motivo: 'sin_clave' }; }
  try {
    const r = await fetch(`${process.env.RESEND_API_BASE || 'https://api.resend.com'}/emails`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${clave}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM || 'Matukana <info@vivematukana.com>',
        to: [para],
        reply_to: responderA || process.env.EMAIL_REPLY_TO || 'info@vivematukana.com',
        subject: asunto,
        html,
        text: texto,
      }),
    });
    if (!r.ok) { console.error(`[correo] Resend ${r.status}: ${(await r.text().catch(() => '')).slice(0, 200)}`); return { enviado: false, motivo: `resend_${r.status}` }; }
    return { enviado: true };
  } catch (e) {
    console.error('[correo] sin conexión con Resend:', e.message);
    return { enviado: false, motivo: 'red' };
  }
}
