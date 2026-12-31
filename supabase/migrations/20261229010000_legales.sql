-- Legales de la tienda: datos del vendedor (se muestran en las páginas legales y se editan en
-- /admin → Ajustes) y solicitudes del BOTÓN DE ARREPENTIMIENTO (Disposición 954/2025).

ALTER TABLE public.store_settings
  ADD COLUMN seller_name text NOT NULL DEFAULT '' CHECK (length(seller_name) <= 120),
  ADD COLUMN seller_tax_id text NOT NULL DEFAULT '' CHECK (length(seller_tax_id) <= 20),
  ADD COLUMN seller_address text NOT NULL DEFAULT '' CHECK (length(seller_address) <= 200),
  ADD COLUMN contact_email text NOT NULL DEFAULT '' CHECK (length(contact_email) <= 200);

GRANT SELECT (seller_name, seller_tax_id, seller_address, contact_email) ON public.store_settings TO anon;
GRANT UPDATE (seller_name, seller_tax_id, seller_address, contact_email) ON public.store_settings TO authenticated;

CREATE TABLE public.withdrawals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (length(email) <= 200),
  order_number text NOT NULL DEFAULT '' CHECK (length(order_number) <= 40),
  message text NOT NULL DEFAULT '' CHECK (length(message) <= 1000),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'done')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Las crea sólo el servidor; el dueño las lee y las marca resueltas. Nadie las borra desde la API.
ALTER TABLE public.withdrawals ENABLE ROW LEVEL SECURITY;
CREATE POLICY withdrawals_select_admin ON public.withdrawals FOR SELECT TO authenticated USING (true);
CREATE POLICY withdrawals_update_admin ON public.withdrawals FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
REVOKE ALL ON public.withdrawals FROM anon, authenticated;
GRANT SELECT ON public.withdrawals TO authenticated;
GRANT UPDATE (status) ON public.withdrawals TO authenticated;
GRANT ALL ON public.withdrawals TO service_role;
