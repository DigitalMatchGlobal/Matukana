-- Ajustes de la tienda que el dueño cambia desde /admin, sin tocar Vercel ni volver a desplegar:
-- los datos para transferir, el descuento y a qué correo avisar las ventas.
-- Es UNA sola fila. Los secretos (claves de MercadoPago, Resend, Supabase) NO van acá.

CREATE TABLE public.store_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  transfer_enabled boolean NOT NULL DEFAULT false,
  transfer_alias text NOT NULL DEFAULT '' CHECK (transfer_alias = '' OR transfer_alias ~ '^[A-Za-z0-9.-]{6,20}$'),
  transfer_holder text NOT NULL DEFAULT '' CHECK (length(transfer_holder) <= 100),
  transfer_cbu text NOT NULL DEFAULT '' CHECK (transfer_cbu = '' OR transfer_cbu ~ '^[0-9]{22}$'),
  transfer_bank text NOT NULL DEFAULT '' CHECK (length(transfer_bank) <= 60),
  transfer_discount_pct smallint NOT NULL DEFAULT 0 CHECK (transfer_discount_pct BETWEEN 0 AND 50),
  -- El descuento vale a partir de esta cantidad de unidades en el pedido (1 = siempre).
  transfer_discount_min_units smallint NOT NULL DEFAULT 1 CHECK (transfer_discount_min_units BETWEEN 1 AND 50),
  sales_email text NOT NULL DEFAULT '' CHECK (length(sales_email) <= 200),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (NOT transfer_enabled OR (transfer_alias <> '' AND transfer_holder <> ''))
);

INSERT INTO public.store_settings (id) VALUES (1);

CREATE TRIGGER store_settings_updated_at BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY store_settings_select ON public.store_settings FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY store_settings_update_admin ON public.store_settings FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

-- El comprador ve los datos para transferir (igual los ve en pantalla), pero NO el correo de avisos.
-- Nadie crea ni borra filas desde la API.
REVOKE ALL ON public.store_settings FROM anon, authenticated;
GRANT SELECT (id, transfer_enabled, transfer_alias, transfer_holder, transfer_cbu, transfer_bank, transfer_discount_pct, transfer_discount_min_units)
  ON public.store_settings TO anon;
GRANT SELECT ON public.store_settings TO authenticated;
GRANT UPDATE (transfer_enabled, transfer_alias, transfer_holder, transfer_cbu, transfer_bank, transfer_discount_pct, transfer_discount_min_units, sales_email)
  ON public.store_settings TO authenticated;
GRANT ALL ON public.store_settings TO service_role;
