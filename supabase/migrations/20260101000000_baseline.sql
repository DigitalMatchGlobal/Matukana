-- ─────────────────────────────────────────────────────────────────────────────
-- BASELINE — réplica local de la base de producción de Matukana
--
-- Reconstruida el 2026-11-09 a partir de (a) los metadatos REST de producción
-- (columnas, tipos, defaults, claves primarias) y (b) las políticas que se
-- aplicaron el 2026-09-27 (ver docs/auditoria-rls.sql).
--
-- ⚠ NO VERIFICADO contra producción: índices extra, triggers y CHECKs. Se hizo sin
-- acceso SQL (el PAT estaba revocado). Si alguno existe, no está acá. Para
-- confirmarlo, correr en el SQL Editor de producción las consultas de
-- pg_indexes, pg_trigger y pg_constraint.
--
-- ⚠ Esta carpeta NO está vinculada a producción y no debe estarlo: nada de
-- `supabase link`, `db push` ni `config push`. Una migración nueva se aplica a
-- producción A MANO, con el OK explícito de Gonzalo.
-- ─────────────────────────────────────────────────────────────────────────────

CREATE TABLE public.products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL,
  use_text    text NOT NULL,
  price       text NOT NULL,
  featured    boolean DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  images      jsonb,
  details     text
);

CREATE TABLE public.therapies (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL,
  description text NOT NULL,
  duration    text NOT NULL,
  benefits    text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  images      jsonb
);

CREATE TABLE public.experiences (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL,
  description  text NOT NULL,
  availability text NOT NULL,
  duration     text NOT NULL,
  includes     text NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  date         timestamptz,
  capacity     integer,
  status       text DEFAULT 'to_coordinate',
  images       jsonb
);

CREATE TABLE public.gallery (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title       text,
  description text,
  category    text,
  image_url   text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE TABLE public.inquiries (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type       text NOT NULL,
  item_name  text NOT NULL,
  status     text DEFAULT 'new',
  created_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc'::text, now())
);

-- ── Seguridad: lo mismo que se aplicó en producción el 2026-09-27 ─────────────
-- Catálogo: lo lee todo el mundo, lo escribe sólo el admin logueado.
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','therapies','experiences','gallery']
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING (true)', t||'_select_public', t);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (true) WITH CHECK (true)', t||'_write_admin', t);
    -- Se declara el estado FINAL de los permisos en vez de "revocar lo que sobra": en
    -- el stack local las tablas nuevas no heredan los GRANT por defecto que sí tenía
    -- producción, y un REVOKE sobre algo que nunca se otorgó no deja nada andando.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    EXECUTE format('GRANT SELECT ON public.%I TO anon', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
END $$;

-- Consultas: las carga el público, las lee y gestiona el admin.
ALTER TABLE public.inquiries ENABLE ROW LEVEL SECURITY;
CREATE POLICY inquiries_insert_public ON public.inquiries FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY inquiries_select_admin  ON public.inquiries FOR SELECT TO authenticated USING (true);
CREATE POLICY inquiries_update_admin  ON public.inquiries FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY inquiries_delete_admin  ON public.inquiries FOR DELETE TO authenticated USING (true);
REVOKE ALL ON public.inquiries FROM anon, authenticated;
GRANT INSERT ON public.inquiries TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.inquiries TO authenticated;
GRANT ALL ON public.inquiries TO service_role;

-- Storage: mira todo el mundo, sube sólo el admin. El bucket `media` (público, 5 MB,
-- sólo imágenes) se declara en supabase/config.toml.
CREATE POLICY media_select_public ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'media');
CREATE POLICY media_write_admin   ON storage.objects FOR ALL TO authenticated USING (bucket_id = 'media') WITH CHECK (bucket_id = 'media');
