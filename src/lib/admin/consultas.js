// Lógica de la pestaña Consultas. Una "consulta" es un clic en un botón de WhatsApp del sitio:
// guarda qué se miró (tipo y nombre), no quién. Funciones puras.

export const ESTADOS = [
  { id: 'new', label: 'Nuevas' },
  { id: 'contacted', label: 'En seguimiento' },
  { id: 'completed', label: 'Cerradas' },
  { id: 'todas', label: 'Todas' },
];

const DIA = 24 * 3600_000;

export function filtrar(consultas, { estado = 'todas', tipo = '', busqueda = '' } = {}) {
  const q = busqueda.trim().toLowerCase();
  return consultas.filter((c) =>
    (estado === 'todas' || c.status === estado) &&
    (!tipo || c.type === tipo) &&
    (!q || String(c.item_name || '').toLowerCase().includes(q)));
}

// Qué se preguntó más en los últimos N días.
export function masConsultados(consultas, { dias = 30, max = 5, ahora = Date.now() } = {}) {
  const desde = ahora - dias * DIA;
  const cuenta = new Map();
  let total = 0;
  for (const c of consultas) {
    if (new Date(c.created_at).getTime() < desde) continue;
    total += 1;
    const clave = c.type + '|' + c.item_name;
    const e = cuenta.get(clave) || { tipo: c.type, nombre: c.item_name, veces: 0 };
    e.veces += 1;
    cuenta.set(clave, e);
  }
  const lista = [...cuenta.values()].sort((a, b) => b.veces - a.veces || a.nombre.localeCompare(b.nombre, 'es')).slice(0, max);
  return { total, lista };
}

// Las que siguen abiertas y ya son viejas: candidatas a cerrar en bloque.
export function viejasSinCerrar(consultas, { dias = 30, ahora = Date.now() } = {}) {
  const limite = ahora - dias * DIA;
  return consultas.filter((c) => c.status !== 'completed' && new Date(c.created_at).getTime() < limite);
}
