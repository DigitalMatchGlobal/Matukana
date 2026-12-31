/** @type {import('next').NextConfig} */
// Si el sitio corre contra el stack local (npm run dev:local), el Storage vive en
// 127.0.0.1:<puerto> y next/image tiene que poder pedirle las fotos.
const supa = (() => {
  try { return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL || ''); } catch { return null; }
})();
const storageLocal =
  supa && ['127.0.0.1', 'localhost'].includes(supa.hostname)
    ? [{ protocol: supa.protocol.replace(':', ''), hostname: supa.hostname, port: supa.port }]
    : [];

const nextConfig = {
  reactStrictMode: true,

  // Carpeta de build propia por entorno: dev:local usa .next-local para no pisar el
  // .next del server contra producción (comparten archivos y se corrompen).
  distDir: process.env.DIST_DIR || '.next',

  // Imágenes de los correos: llevan versión en el nombre, así que se cachean un año.
  async headers() {
    return [{ source: '/email/:archivo*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] }];
  },

  // Las imágenes de productos/terapias/experiencias/galería viven en Supabase
  // Storage y las páginas públicas las muestran con next/image.
  images: {
    // Las fotos nuevas se suben con nombre único (uuid) y nunca se pisan, así que
    // el optimizador puede guardarlas un año. Con el valor por defecto (60 s)
    // volvería a bajar el ORIGINAL desde Supabase cada minuto: el mismo egress
    // que se quiere evitar. Ver AGENTS.md, "Imágenes, tráfico y caché".
    minimumCacheTTL: 31536000,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
      },
      ...storageLocal,
    ],
  },
};

export default nextConfig;
