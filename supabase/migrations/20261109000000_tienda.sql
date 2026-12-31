-- ─────────────────────────────────────────────────────────────────────────────
-- TIENDA — pedidos y precios numéricos
--
-- Migración ADITIVA: agrega columnas y tablas, no modifica ni borra nada existente.
-- Por eso es segura de aplicar en producción en cualquier momento sin romper el sitio
-- publicado ni el panel viejo (ver "compatibilidad" más abajo).
--
-- ⚠ Se aplica a producción A MANO, con el OK de Gonzalo, pegándola en el SQL Editor.
--   Nunca con `supabase db push` (esta carpeta no está vinculada a producción).
-- ─────────────────────────────────────────────────────────────────────────────

-- ═══ 1. PRODUCTOS: precio numérico, slug y baja lógica ═══════════════════════
ALTER TABLE public.products
  ADD COLUMN price_ars numeric(12,2) CHECK (price_ars IS NULL OR price_ars >= 0),
  ADD COLUMN slug      text,
  ADD COLUMN is_active boolean NOT NULL DEFAULT true,
  -- Kit: qué productos trae ([{product_id, quantity}]). Vacío = producto común.
  ADD COLUMN kit_items jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(kit_items) = 'array');

-- "$50.000" → 50000. Se queda con los dígitos: los precios son pesos enteros.
CREATE FUNCTION public.parse_price_ars(p text) RETURNS numeric
LANGUAGE sql IMMUTABLE AS $$
  SELECT NULLIF(regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g'), '')::numeric
$$;

-- 50000 → "$50.000" (el formato que ya usa el sitio en la columna de texto).
CREATE FUNCTION public.format_price_ars(n numeric) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT '$' || replace(to_char(n, 'FM999G999G999'), ',', '.')
$$;

-- "Ungüento Único de la Puna (120grs)" → "unguento-unico-de-la-puna-120grs"
CREATE FUNCTION public.slugify(p text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT trim(both '-' from regexp_replace(
           translate(lower(coalesce(p, '')), 'áàäâéèëêíìïîóòöôúùüûñ', 'aaaaeeeeiiiioooouuuun'),
           '[^a-z0-9]+', '-', 'g'))
$$;

-- Compatibilidad: el sitio publicado y el panel viejo escriben `price` (texto) y no saben
-- que existen `price_ars` ni `slug`. Este trigger mantiene todo coherente venga la
-- edición de donde venga, así la tienda nunca cobra un precio distinto del que se muestra:
--   · cambia el texto  → se recalcula el número
--   · cambia el número → se reescribe el texto
--   · producto nuevo sin slug → se genera, único
--
-- SECURITY DEFINER: el trigger corre cuando EDITA el admin (rol `authenticated`), y las funciones
-- auxiliares de arriba no son ejecutables por ese rol (son internas, no se exponen como RPC).
-- Sin esto, crear o editar un producto desde el panel falla con "permission denied".
CREATE FUNCTION public.products_sync() RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  base text; candidato text; n int := 1;
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- El panel nuevo manda sólo el número y la columna de texto es NOT NULL: se completa acá
    -- (la restricción NOT NULL se evalúa DESPUÉS de los triggers BEFORE).
    IF NEW.price IS NULL AND NEW.price_ars IS NOT NULL THEN NEW.price := public.format_price_ars(NEW.price_ars); END IF;
    IF NEW.price_ars IS NULL THEN NEW.price_ars := public.parse_price_ars(NEW.price); END IF;
  ELSE
    IF NEW.price IS DISTINCT FROM OLD.price AND NEW.price_ars IS NOT DISTINCT FROM OLD.price_ars THEN
      NEW.price_ars := public.parse_price_ars(NEW.price);
    ELSIF NEW.price_ars IS DISTINCT FROM OLD.price_ars AND NEW.price IS NOT DISTINCT FROM OLD.price THEN
      NEW.price := public.format_price_ars(NEW.price_ars);
    END IF;
  END IF;

  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    base := public.slugify(NEW.name);
    IF base = '' THEN base := 'producto'; END IF;
    candidato := base;
    WHILE EXISTS (SELECT 1 FROM public.products WHERE slug = candidato AND id <> NEW.id) LOOP
      n := n + 1; candidato := base || '-' || n;
    END LOOP;
    NEW.slug := candidato;
  END IF;
  RETURN NEW;
END $$;

-- Productos existentes: el trigger de UPDATE no se dispara por cambios de precio acá
-- (no tocamos `price`), así que se completan a mano, una sola vez.
UPDATE public.products SET price_ars = public.parse_price_ars(price) WHERE price_ars IS NULL;

DO $$
DECLARE r record; base text; candidato text; n int;
BEGIN
  FOR r IN SELECT id, name FROM public.products WHERE slug IS NULL ORDER BY created_at, id LOOP
    base := public.slugify(r.name); IF base = '' THEN base := 'producto'; END IF;
    candidato := base; n := 1;
    WHILE EXISTS (SELECT 1 FROM public.products WHERE slug = candidato) LOOP
      n := n + 1; candidato := base || '-' || n;
    END LOOP;
    UPDATE public.products SET slug = candidato WHERE id = r.id;
  END LOOP;
END $$;

CREATE TRIGGER products_sync_ins BEFORE INSERT ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_sync();
CREATE TRIGGER products_sync_upd BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.products_sync();

-- Cuando todos tienen valor, se vuelven obligatorios para lo que ya existe y para lo nuevo.
ALTER TABLE public.products ALTER COLUMN slug SET NOT NULL;
CREATE UNIQUE INDEX products_slug_key ON public.products (slug);

-- Estas funciones son de uso interno: no se exponen como RPC.
REVOKE EXECUTE ON FUNCTION public.parse_price_ars(text), public.format_price_ars(numeric),
                           public.slugify(text), public.products_sync()
  FROM PUBLIC, anon, authenticated;

-- ═══ 2. PEDIDOS ══════════════════════════════════════════════════════════════
-- clock_timestamp() y no now(): now() es el inicio de la transacción, así que dos cambios dentro de
-- la misma transacción tendrían el mismo updated_at.
CREATE FUNCTION public.set_updated_at() RETURNS trigger
LANGUAGE plpgsql AS $$ BEGIN NEW.updated_at := clock_timestamp(); RETURN NEW; END $$;
REVOKE EXECUTE ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;

CREATE TABLE public.orders (
  id                        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number              text NOT NULL UNIQUE,

  customer_name             text NOT NULL,
  customer_email            text NOT NULL,
  customer_phone            text NOT NULL,
  customer_document         text,                 -- DNI/CUIT, opcional

  -- pickup: retira por el local · local_delivery: lo lleva él en Salta · shipping: correo al interior
  delivery_method           text NOT NULL CHECK (delivery_method IN ('pickup', 'local_delivery', 'shipping')),
  shipping_address          text,
  shipping_city             text,
  shipping_province         text,
  shipping_postal_code      text,

  subtotal                  numeric(12,2) NOT NULL CHECK (subtotal >= 0),
  discount                  numeric(12,2) NOT NULL DEFAULT 0 CHECK (discount >= 0 AND discount <= subtotal), -- por transferencia
  shipping_cost             numeric(12,2) NOT NULL DEFAULT 0 CHECK (shipping_cost >= 0),
  total                     numeric(12,2) NOT NULL CHECK (total >= 0),

  order_status              text NOT NULL DEFAULT 'pending'
                              CHECK (order_status IN ('pending', 'processing', 'ready', 'shipped', 'completed', 'cancelled')),
  payment_status            text NOT NULL DEFAULT 'pending'
                              CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
  payment_method            text NOT NULL DEFAULT 'mercadopago' CHECK (payment_method IN ('mercadopago', 'transferencia')),
  payment_id                text,
  mp_preference_id          text,
  mp_init_point             text,
  mp_status                 text,
  mp_status_detail          text,

  carrier                   text,                 -- "Correo Argentino" / "Andreani"
  tracking_number           text,
  notes                     text,                 -- lo que escribió el cliente
  admin_notes               text,                 -- notas internas de Agus

  idempotency_key           text,
  idempotency_payload_hash  text,

  paid_at                   timestamptz,
  confirmation_email_sent_at timestamptz,
  created_at                timestamptz NOT NULL DEFAULT now(),
  updated_at                timestamptz NOT NULL DEFAULT now(),

  -- Integridad que no depende del código de la app:
  CONSTRAINT orders_total_coherente CHECK (total = subtotal - discount + shipping_cost),
  -- Un pedido sin pagar no puede estar "en preparación", "enviado" ni "entregado": sólo
  -- pendiente o cancelado. Así ni un error del panel ni un bug futuro despachan algo no cobrado.
  CONSTRAINT orders_estado_requiere_pago CHECK (
    order_status IN ('pending', 'cancelled') OR payment_status IN ('completed', 'refunded')
  ),
  CONSTRAINT orders_domicilio_completo CHECK (
    delivery_method = 'pickup'
    OR (coalesce(shipping_address, '') <> '' AND coalesce(shipping_city, '') <> '' AND coalesce(shipping_province, '') <> '')
  )
);

-- Una misma clave de idempotencia no puede crear dos pedidos.
CREATE UNIQUE INDEX orders_idempotency_key_uidx ON public.orders (idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX orders_created_at_idx ON public.orders (created_at DESC);
CREATE INDEX orders_payment_id_idx ON public.orders (payment_id) WHERE payment_id IS NOT NULL;
CREATE TRIGGER orders_updated_at BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.order_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id          uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id        uuid REFERENCES public.products(id) ON DELETE SET NULL,
  -- Foto del producto AL MOMENTO de la compra: si Agus cambia el nombre o el precio
  -- después, el pedido conserva lo que el cliente realmente compró.
  product_name      text NOT NULL,
  product_image_url text,
  unit_price        numeric(12,2) NOT NULL CHECK (unit_price >= 0),
  quantity          integer NOT NULL CHECK (quantity > 0),
  total_price       numeric(12,2) NOT NULL CHECK (total_price >= 0),
  -- Si es un kit, qué traía AL MOMENTO de la compra ([{name, quantity}] por cada kit).
  kit_contents      jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT order_items_total_coherente CHECK (total_price = unit_price * quantity)
);
CREATE INDEX order_items_order_id_idx ON public.order_items (order_id);

-- ═══ 3. CREACIÓN TRANSACCIONAL ═══════════════════════════════════════════════
-- Pedido + ítems en UNA transacción, con idempotencia: si el cliente reintenta (doble clic,
-- red caída) con la misma clave y el mismo contenido, recibe el mismo pedido y no se crea otro.
-- Con la misma clave pero otro contenido, se avisa (payload_mismatch) en vez de pisar.
CREATE FUNCTION public.create_order_transactional(p_order jsonb, p_items jsonb)
RETURNS TABLE (order_id uuid, order_number text, total numeric, status text)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_id uuid; v_number text; v_total numeric; v_hash text;
  v_try int := 0;
BEGIN
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'order_without_items' USING ERRCODE = '22023';
  END IF;

  LOOP
    v_try := v_try + 1;
    -- Número legible para el cliente: MTK-123456. Si choca, se reintenta con otro.
    v_number := 'MTK-' || lpad((floor(random() * 900000) + 100000)::int::text, 6, '0');
    BEGIN
      INSERT INTO public.orders (
        order_number, customer_name, customer_email, customer_phone, customer_document,
        delivery_method, shipping_address, shipping_city, shipping_province, shipping_postal_code,
        subtotal, discount, shipping_cost, total, payment_method, notes, idempotency_key, idempotency_payload_hash
      ) VALUES (
        v_number,
        p_order->>'customer_name', p_order->>'customer_email', p_order->>'customer_phone',
        NULLIF(p_order->>'customer_document', ''),
        p_order->>'delivery_method',
        NULLIF(p_order->>'shipping_address', ''), NULLIF(p_order->>'shipping_city', ''),
        NULLIF(p_order->>'shipping_province', ''), NULLIF(p_order->>'shipping_postal_code', ''),
        (p_order->>'subtotal')::numeric, coalesce((p_order->>'discount')::numeric, 0),
        (p_order->>'shipping_cost')::numeric, (p_order->>'total')::numeric,
        coalesce(NULLIF(p_order->>'payment_method', ''), 'mercadopago'),
        NULLIF(p_order->>'notes', ''),
        NULLIF(p_order->>'idempotency_key', ''), NULLIF(p_order->>'idempotency_payload_hash', '')
      )
      RETURNING orders.id, orders.order_number, orders.total INTO v_id, v_number, v_total;
      EXIT;  -- creado
    EXCEPTION WHEN unique_violation THEN
      -- ¿Chocó la clave de idempotencia (reintento del cliente) o sólo el número?
      SELECT o.id, o.order_number, o.total, o.idempotency_payload_hash
        INTO v_id, v_number, v_total, v_hash
        FROM public.orders o
       WHERE o.idempotency_key = NULLIF(p_order->>'idempotency_key', '')
       LIMIT 1;
      IF FOUND THEN
        RETURN QUERY SELECT v_id, v_number, v_total,
          CASE WHEN v_hash IS NOT DISTINCT FROM NULLIF(p_order->>'idempotency_payload_hash', '')
               THEN 'idempotent_replay' ELSE 'payload_mismatch' END;
        RETURN;
      END IF;
      IF v_try >= 10 THEN RAISE; END IF;   -- sólo chocó el número: se reintenta
    END;
  END LOOP;

  INSERT INTO public.order_items (order_id, product_id, product_name, product_image_url, unit_price, quantity, total_price, kit_contents)
  SELECT v_id,
         NULLIF(i->>'product_id', '')::uuid,
         i->>'product_name',
         NULLIF(i->>'product_image_url', ''),
         (i->>'unit_price')::numeric,
         (i->>'quantity')::int,
         (i->>'total_price')::numeric,
         coalesce(i->'kit_contents', '[]'::jsonb)
    FROM jsonb_array_elements(p_items) AS i;

  RETURN QUERY SELECT v_id, v_number, v_total, 'created'::text;
END $$;

-- Sólo el servidor (service_role) crea pedidos. Nadie más puede llamar esta función.
REVOKE EXECUTE ON FUNCTION public.create_order_transactional(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT  EXECUTE ON FUNCTION public.create_order_transactional(jsonb, jsonb) TO service_role;

-- ═══ 4. SEGURIDAD ════════════════════════════════════════════════════════════
-- El visitante NO ve ni toca pedidos: se crean y consultan desde el servidor con la
-- service_role (que ignora RLS). Agus, logueado, los ve y puede cambiar sólo el
-- seguimiento: estado, transportista, número de guía y notas internas.
-- ⚠ Mientras el registro de usuarios siga apagado, "authenticated" = Agus. Si algún día
--   se habilitan cuentas de clientes, estas políticas hay que acotarlas a un rol admin.
ALTER TABLE public.orders      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY orders_select_admin      ON public.orders      FOR SELECT TO authenticated USING (true);
CREATE POLICY orders_update_admin      ON public.orders      FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY order_items_select_admin ON public.order_items FOR SELECT TO authenticated USING (true);

REVOKE ALL ON public.orders, public.order_items FROM anon, authenticated;
GRANT  SELECT ON public.orders, public.order_items TO authenticated;
-- Permiso por COLUMNA: aunque alguien robara la sesión de Agus, desde el navegador no
-- podría reescribir totales, pagos ni datos del cliente, sólo el seguimiento.
GRANT  UPDATE (order_status, carrier, tracking_number, admin_notes) ON public.orders TO authenticated;
GRANT  ALL ON public.orders, public.order_items TO service_role;
