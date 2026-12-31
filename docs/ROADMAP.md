# Roadmap — Matukana

Qué se hace, en qué orden, y qué queda estacionado a propósito.
Estado operativo → [`ESTADO.md`](ESTADO.md) · Detalle de la tienda → [`PLAN-TIENDA.md`](PLAN-TIENDA.md)

## Ahora

- **Validar y mergear `feat/navegacion-rutas`** (rutas, imágenes, navegabilidad). Es el Bloque A.
- **Bloque B — la tienda de productos** con MercadoPago Argentina, construida contra la **base local**
  (`npm run stack:up` / `dev:local`) y llevada a producción sólo con OK explícito.

## Después

- **Correos de pedido + Resend** (B7): confirmación al comprador y aviso de venta al dueño. Va junto
  con la tienda, no antes.
- **Mover el proyecto al Vercel Pro.** Hoy está en Hobby, que prohíbe el uso comercial; con la tienda
  cobrando deja de ser opcional.
- **Caminatas dentro de Experiencias**, con las dos excursiones de precio, horas y cupo fijos que Agus
  se ofreció a armar.
- **Reoptimizar las fotos que ya están subidas** (873 KB de promedio, la más pesada 6,4 MB). Modifica
  datos de producción: sólo con OK de Gonzalo.

## Más adelante — estacionado

### 🎁 Gift cards

Idea de Gonzalo (2026-11-09). **Se deja en el roadmap**: no se construye ahora.

Por qué vale la pena volver: es la única forma de **cobrar un servicio online sin construir una
agenda**, porque la fecha se coordina al canjear y no al comprar. Eso resuelve exactamente el
bloqueo que Agus puso para terapias y experiencias, y cada tarjeta canjeada trae un cliente nuevo.

Por qué se estaciona: es chica de construir (~1 día la versión asistida, ~3,5–4 la completa) pero
**tiene decisiones abiertas que son de Agus** (¿por monto o por servicio?, vigencia, entrega, y un
plazo legal sin verificar) y **depende del checkout** del Bloque B.

Condición para retomarla: el Bloque B funcionando y las respuestas de Agus. El calendario sí
importa: **Navidad cae a ~6 semanas** y es la temporada de regalos; si se quiere llegar, la versión
asistida es la apuesta realista.

Análisis completo y mensaje para Agus: [`PLAN-TIENDA.md`](PLAN-TIENDA.md#gift-cards).

### Otros

- "Olvidé mi contraseña" desde afuera del panel (requiere SMTP).
- Pasar el sitio a React 19 (POV ya lo usa); converger cuando entre el motor de tienda.
- Revisar el cuadrado de ruido de `.noise-overlay` en WebKit, si se confirma en un iPhone real.
