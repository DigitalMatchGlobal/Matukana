# Plan de la tienda

Actualizado el **2026-11-07** con las respuestas de Agus. Reemplaza la versión del 2026-09-27,
que asumía que se venderían también terapias y experiencias.

---

## Lo que Agus decidió

> *"Los productos son la papa y es lo único que se puede vender o cobrar al instante."*
> *"La terapia no vamos a hacer que la paguen. Las excursiones tampoco, todo con consulta previa."*

**Se cobra online: sólo los productos.** Terapias y caminatas siguen como hoy — consulta por
WhatsApp y se arregla con él. Lo que pide para esas dos es **más consultas**, no un carrito.

Esto **achica la tienda a la mitad** respecto del plan anterior: no hay que modelar servicios
vendibles, ni seña, ni fecha a confirmar, ni precio por cantidad de personas.

> ⚠ **Un punto a confirmar con él.** En la primera respuesta dijo *"si podemos vender las
> terapias pero CON FECHA A CONFIRMAR previa consulta"*, y más tarde cerró con *"la terapia no
> vamos a hacer que la paguen"*. Tomamos lo segundo, que es más tajante y más reciente.
> Conviene confirmárselo en una línea antes de arrancar.

### Envíos

| Caso | Qué pasa |
|---|---|
| Ciudad de Salta | **Envío gratis** (lo lleva él, un cadete, o lo pasan a buscar por Ameghino 653) |
| Resto del país | **Lo paga el cliente**. Correo Argentino o Andreani. Referencia que dio: ~$30.000 por un bulto de 8 a 10 productos |
| Compra mayor a **$300.000** | **Envío gratis** a todo el país |
| Exterior | **No se envía.** Si quieren, mandan a alguien a buscarlo |

**El problema a resolver:** *"según tarifa de la empresa que se encargue"* no se puede cobrar en
un checkout. La web tiene que decir un número **antes** de que la persona pague.

**Propuesta:** una tarifa plana fuera de Salta (los ~$30.000 que él mismo estimó), gratis dentro
de Salta, y gratis arriba de $300.000. Es un número que se cambia en un campo de configuración
cuando el correo aumente. **Falta que Agus confirme ese número.**

Y su frase ordena la prioridad: *"eso no nos tiene que frenar, hay que vender y cobrar los
productos"*. Si el número lo traba, se sale con "sólo retiro + Salta gratis" y el envío al
interior se suma después.

### Stock

> *"Siempre hay stock de todos los productos. Mínimo 20 de c/u."*

**No hace falta control de stock.** No se muestra cantidad, no se bloquea la venta, no hay
"últimas unidades". Una cosa menos que mantener y un motivo menos de venta perdida.

### Precios

- **Productos: los que están, están OK.** No se actualizan — *"no actualicé todavía para que la
  gente se anime"*.
- **Terapias y caminatas:** como no se cobran online, no hacen falta en la base para vender.
  Sí conviene mostrarlos para que la consulta llegue mejor filtrada.
- **Caminatas: el precio es relativo y él lo sabe.** Día entero ~$200.000 (hasta 2–3 personas);
  3 h con auto $80.000–$120.000; 6 h en Cachi $150.000; grupo de 10 ~$600.000 ($60.000 por
  persona); 20 personas ~$900.000–$1.000.000.
  **Se ofreció a armar dos excursiones con precio, horas y cupo fijos** *"como para darle
  estructura"*. **Hay que tomarle esa oferta**: dos excursiones con precio publicado convierten
  mucho mejor que un "consultar".

---

## Lo otro que pidió Agus, y que vale tanto como la tienda

> *"La gente que entra está viendo los productos y después tiene que seguir bajando para ver los
> servicios y seguir bajando para ver la camioneta. Quizá podemos hacer tres botones: productos,
> servicios y caminatas."*

Tiene razón y hay una coincidencia afortunada: **esto es exactamente la deuda de SEO que quedó
parada en la migración.** Hoy el sitio es una sola página larga; las secciones existen pero no
son direcciones propias.

**Propuesta:** `/productos`, `/terapias` y `/experiencias` como rutas reales, con los tres
botones arriba. Eso le da:

- lo que pidió: entrar directo a lo que a cada uno le interesa;
- un link para mandar por WhatsApp a cada cosa;
- páginas que Google puede indexar por separado — hoy todo compite por una sola;
- y los textos de SEO de cada sección **ya están escritos y guardados** en
  `src/lib/seoBySection.js`, esperando justo esto.

Además deja el terreno listo para la tienda: el checkout necesita que cada producto tenga su
propia dirección.

---

## Qué hay que hacer

> **Estado al 2026-11-10**: B1–B6 hechos y probados en la rama `feat/tienda`; B7 (correos) sólo tiene el punto de enganche. Faltan además el panel de pedidos y la página de producto, que no estaban en esta tabla. Detalle en [`ESTADO.md`](ESTADO.md#-bloque-b--la-tienda-rama-feattienda-5-commits-sin-pushear-nada-en-producción).

> **Base local lista (2026-11-09).** El Bloque B se construye contra una réplica local de la base
> (`npm run stack:up` / `dev:local`, ver [`../supabase/README.md`](../supabase/README.md)), no contra
> producción. **`price` hoy es texto y el sitio publicado lo muestra tal cual**: convertirlo en producción
> rompería el sitio vivo, así que esa migración sólo se aplica allá, a mano, junto con el deploy.

### Bloque A — la navegación que pidió Agus (no depende de nada)

| # | Trabajo | Tamaño |
|---|---|---|
| A1 | ✅ `/productos`, `/terapias`, `/experiencias` como rutas, con los textos SEO ya escritos | 1–1,5 días |
| A2 | ✅ Los tres botones arriba + que la home siga funcionando para el que scrollea | ½ día |
| A3 | ✅ Pasar las imágenes a `next/image` y optimizar al subir — **hoy es regla de la casa** (ver abajo) | ½ día |

### Bloque B — la tienda (sólo productos)

| # | Trabajo | Tamaño |
|---|---|---|
| B1 ✅ | `products` al modelo de POV: **`price` de texto a numérico**, `slug`, `is_active`. **Sin `item_type`**: como sólo se cobran productos, el catálogo único de tres tipos ya no hace falta | ½ día (son 10 filas) |
| B2 ✅ | Traer `orders`, `order_items`, `cart_items` y las RPCs de POV | ½ día |
| B3 ✅ | **MercadoPago Argentina**: `currency_id` a `ARS`, cuotas, `payer.identification` (DNI/CUIT) | 1 día ← lo único nuevo de verdad |
| B4 ✅ | Provincias argentinas en lugar del ENUM de departamentos uruguayos | ½ día |
| B5 ✅ | Envío: gratis en Salta / tarifa plana al interior / gratis > $300.000 / retiro | ½ día |
| B6 ✅ | Carrito, checkout y confirmación con la identidad de Matukana | 1,5 días |
| B7 ⏳ | **Correos de pedido** + Resend + verificar el dominio | 1 día |

**Bloque A: 2–2,5 días — hecho el 2026-11-09 en la rama `feat/navegacion-rutas` (falta validar y mergear). Bloque B: 5–5,5 días.**

Se pueden hacer en ese orden y entregar el A primero: es lo que Agus va a *ver*, y no depende
de que confirme nada.

---

## Novedad grande: POV ya no es el mismo motor de septiembre

Entre el 27/09 y hoy, POV Store sumó cosas que antes había que construir desde cero:

| Lo que hay ahora en POV | Qué significa para Matukana |
|---|---|
| **Mails transaccionales por Resend** (`src/lib/email/`), sin SDK, fail-open si falta la key | B7 pasa de "construir" a "portar". En septiembre esto no existía |
| **Página pública de seguimiento de pedidos** | Se puede traer casi gratis |
| **Integración con MatchBot**: catálogo firmado, checkout desde el bot | El "circuito virtuoso" que buscábamos ya existe en código |
| Arquitectura de correo probada: **se envía por Resend, se recibe por Spacemail**, sin tocar el MX | Matukana tiene exactamente el mismo esquema (`info@vivematukana.com` en Spacemail) |

⚠ Ojo con el detalle del SPF que dejó documentado POV: **dos registros SPF en el mismo host se
invalidan entre sí**. Si Resend pidiera uno en la raíz, hay que mergearlo en un único TXT con el
de Spacemail.

---

## Reglas de la casa que ahora aplican (y antes no existían)

`AGENTS.md` sumó el 31/10 la regla de imágenes, nacida del egress de Killa TV. Toca de lleno a
este proyecto, que es una galería con subida de fotos por el cliente:

1. **Nunca guardar el original que sube el usuario.** Optimizar al subir: lado mayor 1600 px,
   JPEG q82 (~150 KB). Referencia: `KILLA/killa-web/lib/editorial/image.ts`.
2. **Nombre con uuid, `upsert: false`, `cacheControl: 31536000`.** Para cambiar una imagen se
   sube con nombre nuevo; nunca se pisa una URL con caché largo.
3. **`next/image` en las páginas públicas**, nunca `<img>` apuntando directo a Storage.
4. **`og:image` ≤ 250 KB**, o WhatsApp la descarta y muestra el ícono del sitio.
5. **Supabase en Pro antes de entregar** y revisar Usage a la semana de salir.

Matukana incumplía 1, 2 y 3 (el `ImageUploader` subía el archivo tal cual y todo el sitio usaba
`<img>`; la primera foto de cada producto pesaba 873 KB de promedio y la más pesada 6,4 MB). **Resuelto en A3.**
Queda pendiente el punto 5 (Supabase en Pro) y reoptimizar las fotos que ya están subidas — ver `ESTADO.md`.

---

## Lo que falta de Agus

1. **Confirmar que las terapias no se cobran online** (dijo las dos cosas).
2. **El número de la tarifa plana de envío al interior** — ¿los $30.000 sirven como número fijo?
3. **Las dos excursiones con precio, horas y cupo fijos** que se ofreció a armar.
4. Los precios de las terapias, si se van a mostrar (para que la consulta llegue filtrada).

---

## Gift cards

*Idea de Gonzalo, 2026-11-09. Agus ya las entrega hoy a mano (se lo vio en un estado de WhatsApp).
En el sitio y en el catálogo no existe nada: 0 coincidencias de "regalo" o "gift" en las cuatro tablas.*

### Por qué encaja mejor de lo que parece

Agus fue claro: **terapias y experiencias no se cobran online**, porque él puede estar en Cachi cuando
alguien las compra y la fecha se vuelve *"un clavo"*. Pero una gift card **no fija ninguna fecha**: se
compra hoy y se canjea después. El conflicto de agenda que lo frena desaparece, y el flujo que ya le
funciona —coordinar por WhatsApp— queda intacto. Es la única forma de **cobrar un servicio online
sin construir una agenda**.

Además:

- **El que recibe es un cliente nuevo.** Agus pidió explícitamente *"que haya muchas consultas de las
  terapias y de las caminatas"*. Cada gift card canjeada es una consulta que llega sola.
- **Cobra al instante**, que es lo que él pide, y **cobra antes de prestar el servicio**.
- Parte de lo que se vende **no se canjea nunca** (en el rubro se llama *breakage*). Es plata que
  entra sin servicio; conviene saberlo, pero no contar con ella.
- Es el **módulo más reusable de toda la base de tiendas**: sirve a cualquier negocio de servicios sin
  agenda (peluquerías, spa, talleres, consultorios). Va al template.

### La decisión que define todo: ¿por monto o por servicio?

| | **Por monto** ($30.000, $50.000, $100.000…) | **Por servicio** ("Un Masaje Descontracturante") |
|---|---|---|
| Para quien regala | Fácil, pero "frío" | Concreto y emotivo: sabe qué regala |
| Para Agus | Flexible: se canjea por lo que sea, incluso productos | Más simple de operar: es una sesión |
| **Inflación** | **La sufre quien recibe**: dentro de 6 meses esos $50.000 compran menos y vienen los reclamos | **La sufre Agus**: si sube el precio, honra el viejo |
| Saldo | Si se usa en parte, hay que llevar un saldo | No hay saldo: se usa o no se usa |

En Argentina la inflación pesa en las dos direcciones, por eso **la vigencia corta importa tanto como
el tipo de tarjeta**. *Propuesta a validar con Agus*: **por servicio** para los 2–3 más pedidos (el
Masaje Descontracturante es lo más consultado del sitio: 8 de 56 consultas), **más una "libre" por
monto** con 3 valores, y vigencia corta. Los valores y el plazo los define él.

### Cómo funcionaría

1. Quien regala elige la tarjeta, escribe **para quién y un mensaje**, y paga con el checkout normal.
2. Cuando el pago se acredita (el webhook de MercadoPago, el mismo punto donde hoy se confirma una
   orden) se **emite la tarjeta con un código único**, una sola vez aunque el webhook llegue repetido.
3. Se genera una **página pública y compartible**, `/regalo/<código>`, con la tarjeta ya linda: para
   quién, de parte de quién, el mensaje, qué incluye y hasta cuándo vale. **Quien regala la manda por
   WhatsApp** (o la imprime). No hace falta generar ningún PDF.
4. El que recibe toca **"Canjear"** y se le abre un WhatsApp a Agus con el código ya escrito. Ahí
   coordinan el día, como siempre.
5. Agus marca la tarjeta como canjeada en su panel, ingresando el código.

**Seguridad:** el código es lo único que protege la tarjeta, así que tiene que ser **imposible de
adivinar** (12 caracteres de un alfabeto sin letras confundibles, ~60 bits) y el listado de tarjetas
**no es público**: se lee del servidor y sólo el admin ve la lista. Los accesos por código se limitan
con el mismo rate-limit que ya usa POV.

### Qué hay y qué falta

| Pieza | Estado |
|---|---|
| Checkout, MercadoPago y confirmación de pago | **Viene en el Bloque B** (de POV) |
| Punto de enganche para emitir la tarjeta | Existe: el webhook de pago de POV, que ya dispara el stock-once y el correo |
| Tabla de tarjetas, emisión idempotente, página `/regalo/…`, canje en el panel | **A construir** |
| Correo con el link de la tarjeta | Depende de **Resend** (B7) |
| Ni POV ni Matukana tienen cupones, códigos ni saldos | Confirmado en el código |

### Tamaño

| Alcance | Tiempo | Para qué sirve |
|---|---|---|
| **MVP asistido** | ~1 día | Gift card como un producto más, con campos "para quién" y "mensaje". Agus recibe el aviso de la venta y **manda la tarjeta él**, como hoy. Sin tabla de códigos |
| **Completo** | ~3,5–4 días | Todo lo de arriba: emisión automática, página compartible, canje en el panel |

Ambos van **después del Bloque B**, porque necesitan el checkout.

### El calendario manda

Estamos a 9 de noviembre. **Navidad es en ~6 semanas** y es la temporada fuerte de regalos. Con el
Bloque B (5–5,5 días) más el MVP asistido (1 día) se llega con holgura si se arranca pronto. El
completo es más justo. **Propuesta:** apuntar al MVP asistido para Navidad y construir el completo
después, con ventas reales que digan qué ajustar.

### Falta definir con Agus

1. **¿Cómo las hace hoy?** ¿Una imagen que arma él? ¿Impresa? ¿Qué le suelen regalar y para quién?
2. **¿Por monto, por servicio, o las dos?** ¿Se pueden canjear por productos también?
3. **Valores y vigencia.** ¿Cuánto tiempo vale una tarjeta?
4. **¿Entrega digital, en mano, o las dos?** Hoy a veces las entrega personalmente.
5. **¿Qué pasa si quiere cambiarla o devolverla?**
6. **Facturación.** Si se factura al vender o al canjear lo define su contador; no es una decisión de
   la tienda, pero condiciona qué comprobante se emite.
7. **Plazo legal de vigencia.** No tengo certeza de qué mínimo exige la normativa de defensa del
   consumidor para este tipo de tarjetas; **hay que consultarlo con un contador o abogado** antes de
   fijar el plazo.
