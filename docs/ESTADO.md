# ESTADO — Matukana

> **Única fuente de verdad del estado del proyecto.** Actualizar al cambiar de estado.
> Detalle de la migración → [`MIGRACION-NEXT.md`](MIGRACION-NEXT.md) ·
> Seguridad → [`auditoria-rls.sql`](auditoria-rls.sql) ·
> Correos → [`email-templates/README.md`](email-templates/README.md) ·
> Plan de la base de tiendas → `/dev/TIENDA-BASE` · Roadmap → [`ROADMAP.md`](ROADMAP.md) · Base local → [`../supabase/README.md`](../supabase/README.md)

**Última actualización: 2026-11-10** — 🟢 **EN PRODUCCIÓN** · 🟡 **rama `feat/navegacion-rutas` lista para validar, sin pushear**

---

## Dónde estamos

🟢 **El sitio Next está en producción en `vivematukana.com`.** Mergeado a `main` y deployado el
2026-09-27. Verificado en vivo: sirve `/_next/static` (ya no el build de Vite), el HTML trae las
7 secciones y el JSON-LD, `/admin` responde con `noindex` real, la fuente se sirve del propio
dominio.

Agus validó el preview completo antes del merge: catálogo, login, edición y **subida de imagen
a Storage con usuario autenticado** — que era la primera vez que se ejercitaba el blindaje
aplicado el día anterior.

**El panel viejo ya no existe.** Agus tiene su panel en `vivematukana.com/admin`, con login real.

## Hecho

### Migración a Next 15 (mergeada y en producción desde el 2026-09-27)
Stack igual al de POV Store. Diseño intacto, ~20 componentes portados sin tocarles el markup.
HTML renderizado en el server (antes el crawler recibía un div vacío). Detalle y gotchas en
[`MIGRACION-NEXT.md`](MIGRACION-NEXT.md).

### Autenticación real del admin
Antes: la contraseña se comparaba **en el navegador** contra un string del código, visible en
el bundle. Ahora: `supabase.auth.signInWithPassword`, sesión por `onAuthStateChange` (sobrevive
al refresh), `signOut()` de verdad.

Usuario: **`kumikeagustin@gmail.com`**, creado por Admin API con `email_confirm: true` — sin
mandarle ningún correo. Login verificado punta a punta. Contraseña temporal entregada aparte:
**que la cambie**.

### Seguridad de la base — el hallazgo más grave, ya cerrado
Estaba **completamente abierta**: RLS apagada en las 5 tablas, 0 políticas, y `anon` con
SELECT/INSERT/UPDATE/DELETE/**TRUNCATE** en todas. Storage con una sola política `ALL` para el
rol `public` y sin techo. Cualquiera con la anon key (pública por diseño) podía vaciar el
catálogo desde la consola del navegador.

Ahora: RLS activa, 12 políticas en `public` + 2 en `storage`, `anon` reducido a leer el
catálogo e insertar en `inquiries`, bucket con techo de 5 MB y sólo imágenes.
Verificado desde afuera: catálogo e imágenes siguen cargando; `inquiries` da 401.

### Correos transaccionales
Las 5 plantillas de Supabase Auth reemplazadas por las de Matukana (logo, paleta stone+amber,
asuntos en castellano), cargadas por Management API. Fuente en [`email-templates/`](email-templates/).
`site_url` corregido a `https://vivematukana.com` y `uri_allow_list` con `http://localhost:3000/**`.

---

### Bloque A del plan de tienda — navegación e imágenes (2026-11-09, rama `feat/navegacion-rutas`)

**Todavía NO está en producción**: está commiteado en la rama y validado en localhost
(`npm run dev -p 3020`). Falta que Gonzalo lo mire y se mergee.

- **`/productos`, `/terapias` y `/experiencias` como rutas propias**, con su título, descripción,
  canonical y un único `<h1>` (los textos SEO salen de `src/lib/seoBySection.js`). Era el pedido
  de Agus —*"tres botones: productos, servicios, caminatas"*— y a la vez la deuda de SEO parada.
- **Hero con tres entradas** (Productos destacado, Terapias, Experiencias) y WhatsApp debajo.
- **Header y Footer con links reales** (`<a href>`), no `<button>`: los buscadores no siguen botones.
  Sobre Agustín, Galería y Contacto siguen siendo anclas de la home y funcionan desde cualquier página.
- **El catálogo ahora viaja en el HTML**: las secciones reciben los datos leídos en el servidor
  (`src/lib/catalogo.js`) y se renuevan cada 60 s (ISR). Además se vuelven a pedir en el navegador,
  así lo que Agus edita en el panel se ve al instante. Si el servidor falla, la sección los pide sola.
- **Imágenes (regla de la casa de `AGENTS.md`)**: todo el sitio público pasa a `next/image`, y el
  `ImageUploader` achica antes de subir (1600 px, JPEG q82, uuid, caché de un año).
- **Navegabilidad** (pedido de Gonzalo): botón flotante para **volver arriba** (aparece tras bajar
  ~700 px y se esconde cuando el footer, que ya tiene el suyo, entra en pantalla); **migas de pan**
  ("Inicio › Productos") en las tres páginas, que también salen como `BreadcrumbList` para Google; y
  una **página 404 propia**. No se hizo un botón "Volver" literal: falla cuando alguien llega directo
  desde Google o un link de WhatsApp (no hay a dónde volver), y las migas cumplen ese papel siempre.
  El 404 era un callejón sin salida (pantalla pelada de Next, sin header ni un solo link).
- **Arreglos de paso**: ids de sección duplicados en el HTML (6 repetidos, ahora 0); el hero del
  iPhone, donde WhatsApp quedaba cortado y los botones de sección fuera de pantalla.

**Medido en esta pasada** (Playwright, Chromium + WebKit iPhone 13): 32 imágenes por el optimizador
y **0 directas a Storage**, 128 KB en total contra ~8,7 MB de originales; sin errores de consola;
el ancla `/#contacto` no queda tapada por el header; build de producción OK.

## 🛒 Bloque B — la tienda (rama `feat/tienda`, 6 commits, SIN pushear, nada en producción)

> **Cómo retomar** (en la máquina donde está el trabajo):
> `git checkout feat/tienda` · `npm run stack:up` · `npm run dev:local` → sitio en `localhost:3021`
> con base local y un MercadoPago FALSO. Verificar que todo sigue verde: `npm test` ·
> `npm run stack:test` · `npm run stack:check` · `npm run tienda:e2e`. Las pruebas de navegador
> están en `/dev/TIENDA-BASE/herramientas/` (`tienda-ui.cjs` 68, `admin-pedidos.cjs` 34, `admin-productos.cjs` 21). Panel local:
> `dev@matukana.local` / `dev-local-123456` (se recrea solo; `npm run admin:local` a mano). **Si el trabajo está sólo en una máquina,
> pushear `feat/tienda` es lo primero** (hoy existe nada más que en este disco).

### ✅ Hecho y probado

| Pieza | Cómo se probó |
|---|---|
| **Base de datos**: precio numérico (`price_ars`) sincronizado con el texto, `slug`, `is_active`, `orders`, `order_items`, creación transaccional con idempotencia. Migración **aditiva**: segura de aplicar en producción sin romper el sitio vivo ni el panel viejo | 32 pruebas SQL (transacción que se deshace) + 20 por la API real |
| **Backend**: `create-order`, `mp-preference`, `mp-webhook`, `order-details`. Precios siempre de la base, firma HMAC, monto y moneda verificados, token por pedido | 71 unitarias + 62 de punta a punta + 15 mutaciones rompiendo reglas a propósito (todas detectadas) |
| **Front**: carrito (localStorage, conciliado con el catálogo), checkout, página del pedido, ícono en el header, botón "Agregar" en la tarjeta | 46 puntos en navegador real (Chromium + iPhone 13): compra aprobada, doble clic, rechazo y reintento, precio que cambia, volver atrás desde MP, token falso, celular |
| **Panel de Pedidos** (2026-11-10): filtros por "qué tengo que hacer", buscador, un clic por paso (listo → enviado → entregado), transportista y guía que ve el cliente, aviso por WhatsApp con el mensaje ya escrito, advertencias al cancelar un pedido pagado. La base **no deja** despachar un pedido sin pagar | 34 puntos en navegador + 3 mutaciones detectadas + prueba SQL del candado (verificado que SÍ falla sin él) |
| **Entorno**: base local aislada y MercadoPago falso que firma los avisos como el real | `npm run dev:local` |

### ❌ Falta construir (en este orden)

| # | Pieza | Por qué importa | Tamaño |
|---|---|---|---|
| 1 | ~~Pestaña "Pedidos" en el panel~~ ✅ **hecha** | — | — |
| 2 | ~~**Página de producto `/productos/[slug]`** + JSON-LD + sitemap dinámico~~ ✅ **hecha** | **Hoy la tarjeta y el carrito ya enlazan ahí y da 404.** Además es el link que Agus manda por WhatsApp | ~1 día |
| 3 | ~~**Panel de productos**: precio como número y "visible en la tienda"~~ ✅ **hecho** (21 puntos en navegador) | Hoy edita el precio como texto. Funciona (el trigger lo sincroniza) pero es frágil. Requiere un ajuste chico en la migración | ½ día |
| 4 | **Correos de pedido (B7)**: confirmación al cliente y aviso de venta a Agus, por Resend | Hoy `notificaciones.js` es un stub: **no se manda ningún correo**. El webhook ya lo llama una sola vez al acreditarse el pago | ~1 día |
| 5 | ~~**Límite de pedidos por IP**~~ ✅ **hecho** (propio, sin dependencias; Upstash opcional) | Nadie frena a quien spamee `/api/create-order`. Hay que ver si se usa Upstash como en POV | ½ día |
| 6 | ~~`robots.txt`~~ ✅ hecho · **páginas legales: NO** (esperan al contador/abogado) | Ver "decisiones" | ½ día |

> ⚠️ **Mientras no estén los correos (#4), a Agus no le llega ningún aviso de una venta nueva**: se entera al abrir el panel (la pestaña "Pedidos" muestra el contador de los que hay que preparar y se actualiza cada 30 s). MercadoPago suele mandarle un mail propio por cada cobro, pero **no lo verifiqué**.

### 🧩 Pantallas y panel (2026-12-29, sólo local)

- Carrito lateral y checkout en 2 pasos, como POV.
- Resumen de ventas en el panel; pestaña Consultas rehecha como lista con filtros.
- **Editor de encuadre** para las fotos de productos (portado de POV): cuadrado 1200×1200, fondo blanco,
  JPEG 82, siempre archivo nuevo. La tarjeta pasó a 580 px de alto con la foto más grande; una foto
  16:9 sin encuadrar se ve igual que antes. Al salir, Agus puede reencuadrar las que ya tiene.
  Prueba: `TIENDA-BASE/herramientas/admin-encuadre.cjs`.

**Decisión (Gonzalo, 2026-12-29):** sale **todo junto**; el arreglo de Consultas no se publica por separado.

### 💳 Pago con tarjeta en la página y correos (2026-12-29, sólo local)

- **Card Payment Brick** como en POV, y además “Mercado Pago” (redirección) para saldo y otros medios.
  Sin `NEXT_PUBLIC_MP_PUBLIC_KEY` sólo aparece la redirección.
- Cobro y webhook aplican el resultado con la misma función (`lib/tienda/aplicarPago.js`): sin correos dobles.
- **Correos (Resend):** confirmación al comprador, aviso de venta al correo cargado en /admin → Ajustes y aviso de envío al
  marcar “Enviado”. Probado contra un Resend falso; **no salió ningún correo real**.
- `MP_PRUEBA=1 PORT=3022 MP_FALSO_PORT=4556 npm run dev:local` usa el MercadoPago real en modo prueba.
- ⚠️ **Sin verificar:** un cobro real con el formulario. Con las credenciales de prueba actuales
  `/v1/payments` responde 401 “Unauthorized use of live credentials” (también llamando directo).
  La preferencia (redirección) sí se crea. Hipótesis: la app de MP se dio de alta como Checkout Pro.
- Falta: cuenta de Resend + DNS en Spaceship; variables `NEXT_PUBLIC_MP_PUBLIC_KEY` y `RESEND_API_KEY`
  en Vercel.

- Aviso de compra segura (`CompraSegura.jsx`) en producto, carrito lateral, carrito y checkout.
- **MercadoPago (2026-12-31):** la app "Matukana Tienda" es Checkout Pro; para la tarjeta embebida se crea
  "Matukana Bricks" (Checkout API, **API de Payments**). Deuda: la consola avisa que esa API "será descontinuada
  pronto" (sin fecha publicada); falta migrar a la API de Orders (cobro, webhooks y pruebas).
- ✅ **Tarjeta embebida probada (2026-12-31)** con las credenciales `TEST-` de "Matukana Bricks": aprobado y
  acreditado. La preferencia (botón Mercado Pago) se crea bien con URL https; en localhost MP la rechaza por
  `auto_return`. Falta: credenciales de **producción** y webhook de esa app, y ver la página de MP en la compra real.
- **Resend verificado (2026-12-29):** dominio `vivematukana.com` en São Paulo (DKIM, `rsend`, `send`, DMARC en
  Spaceship). Clave solo-envío en `~/.dmg-ops/matukana-resend.env`; falta cargarla en Vercel. Correos con marca y
  encabezado animado (`public/email/`, `scripts/correo-gif.mjs`); muestras con `scripts/correo-muestra.mjs`.
- ⚠️ **El dominio vence el 2027-01-06.** Renovar.
- **Correos, decidido (Gonzalo, 2026-12-29):** salen desde `info@vivematukana.com`; el aviso de cada venta va
  al Gmail personal de Agus (se carga en /admin → Ajustes). Comprobar que la casilla `info@` reciba.
- **Transferencia (decidido 2026-12-29, construida, sólo local):** opción en el checkout, datos en la página
  del pedido y por correo, y Agus confirma desde el panel (“La plata llegó”). Se enciende y se edita en **/admin → Ajustes**
  (tabla `store_settings`, migración `20261229000000_ajustes.sql`): alias, titular, CBU/CVU, banco,
  descuento y correo de avisos, sin tocar Vercel. Cambiar la cuenta pide confirmación.
- **A cargar en Ajustes al publicar:** datos de la constancia de CVU del 2026-12-29 (no van en el repo),
  **10% llevando 3 productos o más** (Agus, 2026-12-29; reemplaza el 5% de ese mismo día; con menos,
  nada; se cuentan unidades) y su correo de avisos.
- **Kits (2026-12-29, como en POV; construidos, sólo local):** en /admin → Productos, “Es un kit” y se elige qué
  trae. Precio propio; muestra el ahorro. Para el envío cuenta lo que trae; el 10% por transferencia **no** los
  alcanza. El pedido guarda el contenido. Columnas `products.kit_items` y `order_items.kit_contents` (en la
  migración de la tienda). **Falta de Agus:** qué kits y precios; confirmar que el 10% no se suma a un kit.
- **Legales (2026-12-29, sólo local):** `/terminos`, `/privacidad`, `/arrepentimiento` (Disposición 954/2025:
  botón arriba en todo el sitio y en el pie, sin registro, código `ARR-…`, aviso por correo y en /admin → Pedidos).
  Datos del vendedor en /admin → Ajustes. Migración `20261229010000_legales.sql` (aplicar después de ajustes).
  Los textos son una base redactada con la norma, **no revisada por un abogado o contador**. Falta: domicilio de
  Agus, que él lea los textos, y preguntar al contador por el QR de Data Fiscal (sin verificar).
  El dueño tiene que responder cada arrepentimiento (el código sale solo, dentro de las 24 h que pide la norma).
- **Cuotas (Agus preguntó, 2026-12-29):** en MercadoPago la cuenta está en “cuotas con interés”: el interés
  lo paga el comprador y Agus recibe el total junto (hoy a 18 días, 3,39% + IVA). **No poner recargo por
  tarjeta:** la Ley 25.065 (art. 37 c) prohíbe diferencias de precio en un pago.
  La migración de la tienda cambió (columna `discount`,
  medio `transferencia`); como no estaba aplicada en producción, se editó el mismo archivo.

### 💬 Respuestas de Agus (2026-11-10, por WhatsApp) — aplicadas

| # | Tema | Lo que respondió | Estado |
|---|---|---|---|
| 1 | Envío al interior | *"Hasta 8 productos 30 mil ok. Y luego se reconfirma según el bulto."* | ✅ **Aplicado**: $30.000 fijos hasta **8 unidades**. Con más de 8 (y menos de $300.000) **no se cobra online**: el checkout muestra "A cotizar", deshabilita el pago y ofrece un botón de WhatsApp con el pedido ya escrito. El servidor lo rechaza aunque alguien lo fuerce. ⚠️ **Supuestos sin confirmar**: que "8 productos" son 8 *unidades* (no 8 distintos), y que desde $300.000 el envío es gratis *aunque* pasen de 8 unidades |
| 2 | Envío en Salta | *"En la ciudad únicamente. Lo entrego yo."* | ✅ Gratis sólo en la ciudad de Salta |
| 3 | Retiro en el local | *"Sí, sacamos la opción"* | ✅ **Apagado** con `TIENDA.retiro.habilitado = false`: el checkout no lo ofrece y el servidor no lo acepta. El código lo sigue soportando (otros clientes lo van a querer) |
| 4 | Horario | *"Sí. Estandarizar todo en ese horario por favor"* (lunes a lunes de 8 a 20) | ✅ **Un solo horario en todo el sitio**: "Todos los días de 8 a 20 hs" en la config, el JSON-LD (los 7 días de 08:00 a 20:00), la descripción de la home y los dos textos SEO. Se verificó que no queda "12 a 20" en ningún lado |
| 5 | Medios de pago | *"Lo que vos consideres más ágil y mejor"* | ✅ MercadoPago (tarjeta en el sitio o redirigiendo para pagar con saldo) **y transferencia**, sumada el 2026-12-29: la confirma Agus a mano desde /admin. Antes se había decidido no construirla |
| 6 | Plazos | *"Entre las 24 y 48 horas despachamos. En Salta, el mismo día o dentro de las 48 hs, de lunes a viernes de 8 a 21 hs, previa coordinación conmigo, según disponibilidad."* | ✅ Aparece en el checkout y en la página del pedido, con sus palabras, sin prometer más. ⚠️ **Ojo:** el horario del sitio es 8 a 20 todos los días y las entregas son de lunes a viernes de 8 a 21: se implementaron las dos cosas por separado; confirmar que es lo que quiso decir |
| — | Terapias y caminatas | *"Así es"* | ✅ No se cobran online |
| — | Dominio | Lo manejamos nosotros | ✅ DNS en Spaceship |
| — | Cuenta de MercadoPago | (sin responder) | ⏳ Falta la sesión de 15 minutos |
| — | Mail `info@vivematukana.com` | (sin responder) | ⏳ DNS bien (MX → Spacemail); **el buzón sólo se confirma entrando al webmail** |
| — | Facturación / contador | No factura, sin contador (informal) | ⚠️ Ver `/dev/TIENDA-BASE/docs/ONBOARDING-CLIENTE.md` |
| — | Devoluciones | "No habría devoluciones de las cremas" | ⚠️ No se publica como política sin verificar la ley |

### 🚦 Límite de intentos (2026-11-10)

`src/lib/rateLimit.js`: ventana fija por IP, sin dependencias. `create-order` 20 cada 10 min,
`mp-preference` 30, `order-details` 120; el **webhook de MercadoPago no se limita**. Responde 429 con
`Retry-After`. **Fail-open**: si el almacén falla, la compra pasa.

- ⚠️ **Sin Upstash, el contador es por instancia de Vercel y NO alcanza como defensa real.** Para que
  funcione de verdad hay que cargar `UPSTASH_REDIS_REST_URL` y `UPSTASH_REDIS_REST_TOKEN`
  (el token de **lectura y escritura**, no el read-only: con ese falla en silencio).
- `dev:local` lo apaga (`RATE_LIMIT_OFF=1`) porque las pruebas comparten IP; el 429 se prueba aparte
  en `src/app/api/limites.test.js`, contra las rutas reales.
- Sin medir: si detrás de Vercel `x-forwarded-for` trae la IP real (es lo documentado); verificarlo en el primer deploy.

### ⚠️ Dato roto en producción
"Aceite de Orégano" tiene una 2ª foto (`products/Logo_Matukana.png`) que no existe en Storage.
La galería nueva la oculta sola; Agus debería sacarla desde el panel. No se tocó el dato.

### ⏳ Todavía depende de alguien

1. **Agus:** confirmar los dos supuestos del envío (8 = unidades; gratis desde $300.000 aunque pasen de 8), el horario de las entregas, y una sesión de 15 minutos para las credenciales de MercadoPago TEST (**por videollamada, nunca por chat**).
2. **Gonzalo:** entrar al webmail de Spacemail y confirmar que `info@vivematukana.com` funciona (si el plan venció, reactivarlo antes de prometer avisos por mail). Después, cuenta de Resend y sus registros en Spaceship.
3. **Un contador o abogado** (Agus no tiene): qué exige la ley para vender online siendo informal, y el punto 9. **No tengo certeza** de los requisitos exactos y no se construyó nada legal sin confirmarlo. Mi entendimiento, **sin verificar**, es que en una venta a distancia el consumidor tiene un derecho de arrepentimiento de unos 10 días que el vendedor no puede descartar, así que "no hay devoluciones" no puede ir como política tal cual. Además los productos se describen con propiedades medicinales (analgésico, antifúngico…): conviene preguntar si requieren algún registro para venderse online.
4. **Credenciales de MercadoPago TEST y un webhook público** para probar la integración real. Hoy todo se probó contra un MercadoPago falso.

### 🚀 Para llevarlo a producción (nada de esto está hecho)

1. Mergear `feat/navegacion-rutas` y luego `feat/tienda` (la segunda sale de la primera).
2. **Aplicar las migraciones `20261109000000_tienda.sql`, `20261229000000_ajustes.sql` y `20261229010000_legales.sql`, en ese orden, a mano** en el SQL Editor de producción, con el OK de Gonzalo. Es aditiva. **Antes**, confirmar índices/triggers/CHECKs de producción (ver `supabase/README.md`).
3. Variables en Vercel: `SUPABASE_SERVICE_ROLE_KEY`, `MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `ORDER_LOOKUP_SECRET` (generar uno propio), `NEXT_PUBLIC_SITE_URL=https://vivematukana.com`. Ver `.env.example`.
4. En MercadoPago, apuntar el webhook a `https://vivematukana.com/api/mp-webhook`.
5. **Pasar el proyecto del Vercel Hobby al Pro** (el Hobby prohíbe uso comercial: una tienda que cobra lo es).
6. Probar una compra real de monto bajo con credenciales de test y después una real.

### 🔎 Cosas a mirar con los ojos (no se pueden probar con scripts)

- El checkout en `localhost:3021/checkout`: ¿el flujo y el texto le cierran a Agus? Se vio en capturas, no con él.
- Las dos primeras opciones de entrega se ven resaltadas a la vez en una captura; probablemente sea una transición de la animación, **no confirmado**: mirar a mano.

## Entorno local aislado (2026-11-09)

Para construir la tienda **sin tocar producción** hay una réplica local de la base:
`npm run stack:up` y `npm run dev:local` (sitio en `localhost:3021`). Detalle y reglas en
[`supabase/README.md`](../supabase/README.md).

- ⚠️ **`npm run dev` (puerto 3020) apunta a la base REAL**: un cambio hecho en `/admin` ahí modifica
  el catálogo publicado. Para probar escrituras, usar `dev:local`.
- La réplica se verificó: 39 columnas idénticas a producción y **14/14 pruebas de seguridad**
  (`npm run stack:check`). No verificado: índices extra, triggers y CHECKs de producción.
- Los dos servers conviven: 3020 contra producción, 3021 contra la base local.

## Pendiente

| # | Qué | Bloquea |
|---|---|---|
| 1 | ~~Deploy del Next a Vercel~~ ✅ **hecho el 2026-09-27** | — |
| 2 | **Resend**: cuenta + verificar el dominio (SPF/DKIM) | Que los correos salgan con remitente propio. Junto con los de pedido, no antes |
| 3 | ~~Validación visual~~ ✅ hecha en el preview | — |
| 4 | Que Agus cambie su contraseña temporal | Ya hay botón **"Contraseña"** en el header del panel |
| 6 | **Mirar `feat/navegacion-rutas` en localhost y mergear** | Es lo que sube el Bloque A a producción |
| 7 | ~~Nombre de la tercera sección~~ ✅ se queda **Experiencias** | — |
| 5 | **Mover el proyecto al Vercel Pro**: hoy está en un team **Hobby**, que prohíbe el uso comercial | Riesgo de términos de servicio, más cuando la tienda cobre |

### Sobre el punto 2 — el correo

Acá hay **dos decisiones distintas** que conviene no mezclar:

#### A. Dónde LEE Agus su correo — no es asunto del proyecto

`info@vivematukana.com` vive en **Spacemail** (Spaceship). Que Agus lo lea desde el webmail de
Spacemail, desde Gmail con reenvío, o mudando el dominio a Google Workspace **no afecta en nada
al sitio ni a la tienda**. Es comodidad suya y no bloquea ningún trabajo.

Si pregunta: el reenvío a un Gmail + "Enviar como" con el SMTP de Spacemail sale **$0**, es
reversible y le da la app de Gmail. Workspace (~USD 6–7/usuario/mes) sólo se justifica si quiere
además Calendar, Meet y Drive corporativos. **Decisión de Agus, no nuestra.**

#### B. Cómo ENVÍA correo la aplicación — esto sí es nuestro

Dos tipos, y hoy **ninguno de los dos está en el camino crítico**:

| Tipo | Ejemplos | Urgencia real |
|---|---|---|
| **Auth** (Supabase) | recuperar contraseña, invitación | Ninguna: hay un solo usuario y su contraseña se resetea desde el dashboard |
| **Pedido** (la app) | confirmación al comprador, aviso de venta al dueño | Cuando exista la tienda. **No está construido** |

**Decisión tomada (2026-09-27): el envío va por Resend, no por el SMTP de Spacemail.**

Se evaluó conectar Supabase Auth al SMTP de Spacemail (`mail.spacemail.com:465`, usuario
`info@vivematukana.com`). Funciona y son dos minutos, pero se descartó por tres razones:

1. **Ata el envío al buzón.** Si Agus mañana se muda a Workspace o cambia de proveedor, el
   envío de la app se rompe y hay que rehacerlo.
2. **Un buzón común no es para correo transaccional**: límites bajos y entrega mediocre.
   Terminás en spam justo con el mail que confirma que alguien pagó.
3. **Vamos a necesitar Resend igual** para los correos de pedido. Hacer el trabajo de DNS una
   sola vez y apuntar ahí *ambos* tipos de correo es una configuración, no dos.

Lo que implica, para cuando se haga: cuenta de Resend, verificar `vivematukana.com` (registros
TXT/CNAME para SPF y DKIM en el DNS de Spaceship) y apuntar el SMTP de Supabase a
`smtp.resend.com`. Buena práctica: usar un subdominio de envío (`mail.vivematukana.com`) para
aislar la reputación de entrega de la casilla donde Agus lee.

**Mientras tanto**: los correos de Auth salen desde `noreply@mail.app.supabase.io`. Como no hay
ningún flujo que los dispare hoy, no molesta a nadie.

⚠️ **Los correos de pedido no existen todavía en Matukana.** Corrección (2026-12-29): acá decía que POV
Store no mandaba ninguno: era cierto el 27/09 y **dejó de serlo** el 2026-09-29 (`POVSTOREUY/src/lib/email/`, Resend).
Se **portan** de ahí en vez de construirlos de cero; POV avisa al cliente, falta sumar el aviso al dueño.

---

## Deuda técnica (no bloquea, pero está anotada)

1. ~~Imágenes en `<img>` plano~~ ✅ resuelto en `feat/navegacion-rutas`
2. ~~Catálogo y galería sólo en `useEffect`~~ ✅ resuelto en `feat/navegacion-rutas`
3. **Las fotos que ya están subidas siguen pesando lo mismo en Storage** (873 KB de promedio, la
   más pesada 6,4 MB). `next/image` hace que el visitante baje la versión chica, pero los originales
   siguen ahí: el optimizador los baja una vez por tamaño y los guarda un año. Reoptimizarlos y
   resubirlos con nombre nuevo es un trabajo aparte que **modifica datos de producción**: se hace
   sólo con el OK de Gonzalo.
4. **`.noise-overlay` se ve como un cuadrado de ruido de colores en WebKit** (arriba a la izquierda,
   ~180 px). Está también en **producción actual**, no lo introdujo ningún cambio de esta rama. Se vio
   en Playwright; **sin confirmar en un iPhone real**. Si se confirma, la causa está en
   `src/styles/globals.css` (`feTurbulence` en un `position: fixed` con `opacity: .05`).
5. `SupabaseAuthContext.jsx` es código muerto (nadie lo importa)
6. React 18, no 19 (POV usa 19) — converger cuando llegue el motor de tienda
7. `favicon.svg` y `apple-touch-icon.png` referenciados pero ausentes de `public/`
8. "Olvidé mi contraseña" no está implementado (requiere ruta `/admin/reset` **y SMTP**).
   Sí existe el **cambio de contraseña desde adentro del panel**
   (`src/components/admin/CambiarPassword.jsx`), que no manda correo ni depende del SMTP.
   Si Agus se la olvida estando afuera, se resetea desde el dashboard de Supabase.

---

## Decisión: la tercera sección se llama **Experiencias** (2026-11-09)

Agus había dicho *"caminatas"*, pero la sección incluye también *Cocina Regional Consciente*,
*Retiro de Silencio*, *Temazcal*, *Ritual de Haywarikuy* y *Meditación en los cerros*. **Gonzalo
decidió quedarse con "Experiencias"** y ver después cómo se acomodan las caminatas ahí adentro
(opciones: filtro por tipo, o destacarlas arriba de la lista). Cuando se arme eso, tomar la oferta de
Agus de definir **dos excursiones con precio, horas y cupo fijos**: un precio publicado convierte
mejor que un "consultar".

## En estudio: gift cards (2026-11-09)

Idea de Gonzalo; Agus ya las entrega a mano. **Nada decidido ni construido.** El análisis completo
está en [`PLAN-TIENDA.md`](PLAN-TIENDA.md#gift-cards). Resumen: es la forma de **cobrar online
terapias y experiencias sin tocar la agenda**, y entra después del Bloque B.

## Lo que viene ahora

La tienda: portar el motor de POV Store con **MercadoPago Argentina**.
Alcance decidido: **sin agenda** — la disponibilidad de terapias y experiencias se coordina por
WhatsApp y después se paga; Agus manda el link del producto, que ya existe en `/products/[slug]`.
