-- =====================================================================
-- Gestor do Site v2 — o item do site é uma "vitrine" e cada opção aponta
-- para o produto real do PDV.
--
-- No PDV cada tamanho/sabor é um produto ("Na Brasa Clássico - Duplo",
-- "Coca-Cola lata"). No site o cliente vê um item só com opções.
--
--   site_items          item exibido no site (nome, foto, descrição, selos…)
--   site_item_options   tamanho / porção / sabor → products.id do PDV
--                       preço = products.price, salvo price_override
--   site_addons         adicionais do site → products.id (categoria Adicionais)
--
-- Substitui o modelo da migration 20261210120000 (colunas site_* em
-- products), que criava produtos duplicados no PDV. Esta migration remove
-- essas colunas e os produtos/adicionais criados pela importação anterior.
-- Configurações do site continuam em establishments.settings -> 'site'.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1) Desfaz o modelo anterior (só se ele foi aplicado)
-- ---------------------------------------------------------------------
DO $cleanup$
DECLARE
  v_import_ts TIMESTAMPTZ;
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'products' AND column_name = 'site_legacy_id'
  ) THEN
    -- Adicionais criados pela importação anterior: mesma transação (mesmo created_at)
    SELECT min(created_at) INTO v_import_ts FROM public.products WHERE site_legacy_id IS NOT NULL;
    IF v_import_ts IS NOT NULL THEN
      DELETE FROM public.addons WHERE site_visible AND created_at = v_import_ts;
    END IF;

    -- Produtos-vitrine criados pela importação anterior (nenhum pedido usa)
    DELETE FROM public.products WHERE site_legacy_id IS NOT NULL;
  END IF;
END
$cleanup$;

DROP INDEX IF EXISTS public.products_site_legacy_id_unique;
DROP INDEX IF EXISTS public.idx_products_site_visible;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_site_kind_check;
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_site_price_check;
ALTER TABLE public.products
  DROP COLUMN IF EXISTS site_visible,
  DROP COLUMN IF EXISTS site_paused,
  DROP COLUMN IF EXISTS site_kind,
  DROP COLUMN IF EXISTS site_price,
  DROP COLUMN IF EXISTS site_sort_order,
  DROP COLUMN IF EXISTS site_legacy_id,
  DROP COLUMN IF EXISTS site_options;
ALTER TABLE public.addons DROP COLUMN IF EXISTS site_visible;

-- ---------------------------------------------------------------------
-- 2) Tabelas
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_items (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  category_id      UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  legacy_id        TEXT,          -- ID antigo do data.ts do site ('1','2'…)
  kind             TEXT NOT NULL CHECK (kind IN ('burger', 'side', 'drink')),
  name             TEXT NOT NULL,
  description      TEXT,
  image_url        TEXT,
  visible          BOOLEAN NOT NULL DEFAULT true,
  paused           BOOLEAN NOT NULL DEFAULT false,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  tags             JSONB NOT NULL DEFAULT '[]'::jsonb,   -- ["🔥 NOVIDADE"]
  premium          BOOLEAN NOT NULL DEFAULT false,
  premade_combo    BOOLEAN NOT NULL DEFAULT false,
  allow_combo      BOOLEAN NOT NULL DEFAULT true,        -- hambúrguer pode virar combo
  allow_addons     BOOLEAN NOT NULL DEFAULT true,        -- hambúrguer aceita adicionais
  sauces           JSONB,                                -- NULL = padrão; [] = sem molho
  drink_type       TEXT,                                 -- refri-lata, suco, creme… (combos)
  loaded_price     NUMERIC(10,2),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS site_items_legacy_unique
  ON public.site_items (establishment_id, legacy_id) WHERE legacy_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_site_items_establishment
  ON public.site_items (establishment_id, sort_order);

CREATE TABLE IF NOT EXISTS public.site_item_options (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id        UUID NOT NULL REFERENCES public.site_items(id) ON DELETE CASCADE,
  name           TEXT NOT NULL,                       -- "Duplo", "M", "Coca-Cola lata"
  description    TEXT,
  product_id     UUID REFERENCES public.products(id) ON DELETE SET NULL,
  price_override NUMERIC(10,2) CHECK (price_override IS NULL OR price_override >= 0),
  paused         BOOLEAN NOT NULL DEFAULT false,
  sort_order     INTEGER NOT NULL DEFAULT 0,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_site_item_options_item
  ON public.site_item_options (item_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_site_item_options_product
  ON public.site_item_options (product_id);

CREATE TABLE IF NOT EXISTS public.site_addons (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  establishment_id UUID NOT NULL REFERENCES public.establishments(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,
  product_id       UUID REFERENCES public.products(id) ON DELETE SET NULL,
  price_override   NUMERIC(10,2) CHECK (price_override IS NULL OR price_override >= 0),
  visible          BOOLEAN NOT NULL DEFAULT true,
  paused           BOOLEAN NOT NULL DEFAULT false,
  sort_order       INTEGER NOT NULL DEFAULT 0,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS site_addons_name_unique
  ON public.site_addons (establishment_id, lower(name));

DROP TRIGGER IF EXISTS update_site_items_updated_at ON public.site_items;
CREATE TRIGGER update_site_items_updated_at BEFORE UPDATE ON public.site_items
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_site_item_options_updated_at ON public.site_item_options;
CREATE TRIGGER update_site_item_options_updated_at BEFORE UPDATE ON public.site_item_options
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
DROP TRIGGER IF EXISTS update_site_addons_updated_at ON public.site_addons;
CREATE TRIGGER update_site_addons_updated_at BEFORE UPDATE ON public.site_addons
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- ---------------------------------------------------------------------
-- 3) RLS — equipe da loja gerencia o próprio site. Público lê via RPC.
-- ---------------------------------------------------------------------
ALTER TABLE public.site_items        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_item_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.site_addons       ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Equipe gerencia site_items" ON public.site_items;
CREATE POLICY "Equipe gerencia site_items" ON public.site_items
  FOR ALL TO authenticated
  USING (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()))
  WITH CHECK (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()));

DROP POLICY IF EXISTS "Equipe gerencia site_item_options" ON public.site_item_options;
CREATE POLICY "Equipe gerencia site_item_options" ON public.site_item_options
  FOR ALL TO authenticated
  USING (item_id IN (
    SELECT i.id FROM public.site_items i
    JOIN public.profiles p ON p.establishment_id = i.establishment_id
    WHERE p.user_id = auth.uid()))
  WITH CHECK (item_id IN (
    SELECT i.id FROM public.site_items i
    JOIN public.profiles p ON p.establishment_id = i.establishment_id
    WHERE p.user_id = auth.uid()));

DROP POLICY IF EXISTS "Equipe gerencia site_addons" ON public.site_addons;
CREATE POLICY "Equipe gerencia site_addons" ON public.site_addons
  FOR ALL TO authenticated
  USING (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()))
  WITH CHECK (establishment_id IN (SELECT establishment_id FROM public.profiles WHERE user_id = auth.uid()));

-- ---------------------------------------------------------------------
-- 4) Cardápio público do site
--    POST /rest/v1/rpc/get_site_catalog {"p_unit_slug":"brazlandia"}
--    Preço de cada opção = price_override ou preço do produto do PDV.
--    Opção pausada, ou ligada a produto inativo, sai como paused = true.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_site_catalog(p_unit_slug TEXT)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est   public.establishments%ROWTYPE;
  v_today DATE := (now() AT TIME ZONE 'America/Sao_Paulo')::date;
BEGIN
  SELECT * INTO v_est
  FROM public.establishments
  WHERE site_unit_slug = public.normalize_site_unit_slug(p_unit_slug)
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  RETURN jsonb_build_object(
    'unit', jsonb_build_object('slug', v_est.site_unit_slug, 'name', v_est.name),
    'settings', COALESCE(v_est.settings -> 'site', '{}'::jsonb),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sort_order', c.sort_order)
                       ORDER BY c.sort_order NULLS LAST, c.name)
      FROM public.categories c
      WHERE c.establishment_id = v_est.id
        AND EXISTS (SELECT 1 FROM public.site_items i WHERE i.category_id = c.id AND i.visible)
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', i.id,
               'legacy_id', i.legacy_id,
               'category_id', i.category_id,
               'kind', i.kind,
               'name', i.name,
               'description', i.description,
               'image', i.image_url,
               'paused', i.paused,
               'tags', i.tags,
               'premium', i.premium,
               'premade_combo', i.premade_combo,
               'allow_combo', i.allow_combo,
               'allow_addons', i.allow_addons,
               'sauces', i.sauces,
               'drink_type', i.drink_type,
               'loaded_price', i.loaded_price,
               'options', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object(
                          'id', o.id,
                          'name', o.name,
                          'description', o.description,
                          'product_id', o.product_id,
                          'price', COALESCE(o.price_override, pr.price),
                          'paused', o.paused OR (pr.id IS NOT NULL AND NOT COALESCE(pr.active, true))
                        ) ORDER BY o.sort_order, o.name)
                 FROM public.site_item_options o
                 LEFT JOIN public.products pr ON pr.id = o.product_id
                 WHERE o.item_id = i.id
               ), '[]'::jsonb)
             ) ORDER BY i.sort_order, i.name)
      FROM public.site_items i
      WHERE i.establishment_id = v_est.id AND i.visible
    ), '[]'::jsonb),
    'addons', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', a.id,
               'name', a.name,
               'product_id', a.product_id,
               'price', COALESCE(a.price_override, pr.price),
               'paused', a.paused OR (pr.id IS NOT NULL AND NOT COALESCE(pr.active, true))
             ) ORDER BY a.sort_order, a.name)
      FROM public.site_addons a
      LEFT JOIN public.products pr ON pr.id = a.product_id
      WHERE a.establishment_id = v_est.id AND a.visible
    ), '[]'::jsonb),
    'promotions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', pm.id,
               'name', pm.name,
               'description', pm.description,
               'type', pm.type,
               'discount_type', pm.discount_type,
               'discount_value', pm.discount_value,
               'target_id', pm.target_id,
               'start_date', pm.start_date,
               'end_date', pm.end_date,
               'start_time', pm.start_time,
               'end_time', pm.end_time,
               'products', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object('product_id', pp.product_id, 'fixed_price', pp.fixed_price))
                 FROM public.promotion_products pp WHERE pp.promotion_id = pm.id
               ), '[]'::jsonb)
             ))
      FROM public.promotions pm
      WHERE pm.establishment_id = v_est.id
        AND COALESCE(pm.active, true)
        AND pm.start_date <= v_today
        AND pm.end_date   >= v_today
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_site_catalog(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_site_catalog(TEXT) TO anon, authenticated, service_role;
