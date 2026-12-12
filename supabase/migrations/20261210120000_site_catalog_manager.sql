-- =====================================================================
-- Gestor do Site — cardápio do site (hamburguerianabrasa.com.br) passa a
-- vir do sistema. Produtos do site = produtos do PDV (mesmo ID).
--
-- Colunas novas em products:
--   site_visible     aparece no site
--   site_paused      item pausado (aparece como "Indisponível")
--   site_kind        burger | side | drink (define o fluxo no site)
--   site_price       preço no site (NULL = usa products.price)
--   site_sort_order  ordem no site
--   site_legacy_id   ID antigo do data.ts do site ('1','2'...) — usado
--                    pelo online-order-intake durante a transição
--   site_options     jsonb com as opções do item:
--     {
--       "sizes":    [{"name":"Simples","price_delta":0}, ...],   -- hambúrgueres/baguete
--       "sauces":   ["Bacon","Alho"] | [] | null,                -- null = molhos padrão; [] = sem molho
--       "portions": [{"name":"M","price":20,"description":"..."}],-- acompanhamentos
--       "variants": [{"name":"Coca-Cola lata","price":6}],        -- bebidas
--       "drink_type": "refri-lata",
--       "loaded_price": 12,
--       "tags": ["🔥 NOVIDADE"],
--       "premium": true,
--       "premade_combo": false
--     }
--
-- Configurações do site ficam em establishments.settings -> 'site'.
-- Adicionais do site: addons.site_visible = true.
-- =====================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS site_visible    BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS site_paused     BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS site_kind       TEXT,
  ADD COLUMN IF NOT EXISTS site_price      NUMERIC(10,2),
  ADD COLUMN IF NOT EXISTS site_sort_order INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS site_legacy_id  TEXT,
  ADD COLUMN IF NOT EXISTS site_options    JSONB NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_site_kind_check;
ALTER TABLE public.products ADD CONSTRAINT products_site_kind_check
  CHECK (site_kind IS NULL OR site_kind IN ('burger', 'side', 'drink'));

ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_site_price_check;
ALTER TABLE public.products ADD CONSTRAINT products_site_price_check
  CHECK (site_price IS NULL OR site_price >= 0);

CREATE UNIQUE INDEX IF NOT EXISTS products_site_legacy_id_unique
  ON public.products (establishment_id, site_legacy_id)
  WHERE site_legacy_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_products_site_visible
  ON public.products (establishment_id, site_sort_order)
  WHERE site_visible = true;

ALTER TABLE public.addons
  ADD COLUMN IF NOT EXISTS site_visible BOOLEAN NOT NULL DEFAULT false;

-- ---------------------------------------------------------------------
-- Cardápio público do site.
-- Chamado pelo servidor do site: POST /rest/v1/rpc/get_site_catalog
-- Retorna somente dados públicos (nada de custo, margem, estoque, chaves).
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
    'unit', jsonb_build_object(
      'slug', v_est.site_unit_slug,
      'name', v_est.name
    ),
    'settings', COALESCE(v_est.settings -> 'site', '{}'::jsonb),
    'updated_at', GREATEST(
      v_est.updated_at,
      (SELECT max(updated_at) FROM public.products WHERE establishment_id = v_est.id AND site_visible),
      (SELECT max(updated_at) FROM public.addons   WHERE establishment_id = v_est.id AND site_visible)
    ),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', c.id,
               'name', c.name,
               'sort_order', c.sort_order
             ) ORDER BY c.sort_order NULLS LAST, c.name)
      FROM public.categories c
      WHERE c.establishment_id = v_est.id
        AND COALESCE(c.active, true)
        AND EXISTS (
          SELECT 1 FROM public.products p
          WHERE p.category_id = c.id AND p.site_visible AND COALESCE(p.active, true)
        )
    ), '[]'::jsonb),
    'products', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', p.id,
               'legacy_id', p.site_legacy_id,
               'category_id', p.category_id,
               'name', p.name,
               'description', p.description,
               'image', p.image_url,
               'price', COALESCE(p.site_price, p.price),
               'kind', p.site_kind,
               'paused', p.site_paused,
               'sort_order', p.site_sort_order,
               'options', p.site_options
             ) ORDER BY p.site_sort_order, p.name)
      FROM public.products p
      WHERE p.establishment_id = v_est.id
        AND p.site_visible
        AND COALESCE(p.active, true)
    ), '[]'::jsonb),
    'addons', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', a.id,
               'name', a.name,
               'price', a.price
             ) ORDER BY a.sort_order, a.name)
      FROM public.addons a
      WHERE a.establishment_id = v_est.id
        AND a.site_visible
        AND COALESCE(a.active, true)
    ), '[]'::jsonb),
    'promotions', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', pr.id,
               'name', pr.name,
               'description', pr.description,
               'type', pr.type,
               'discount_type', pr.discount_type,
               'discount_value', pr.discount_value,
               'target_id', pr.target_id,
               'start_date', pr.start_date,
               'end_date', pr.end_date,
               'start_time', pr.start_time,
               'end_time', pr.end_time,
               'products', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object(
                          'product_id', pp.product_id,
                          'fixed_price', pp.fixed_price))
                 FROM public.promotion_products pp
                 WHERE pp.promotion_id = pr.id
               ), '[]'::jsonb)
             ))
      FROM public.promotions pr
      WHERE pr.establishment_id = v_est.id
        AND COALESCE(pr.active, true)
        AND pr.start_date::date <= v_today
        AND pr.end_date::date   >= v_today
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_site_catalog(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_site_catalog(TEXT) TO anon, authenticated, service_role;

COMMENT ON FUNCTION public.get_site_catalog(TEXT) IS
  'Cardápio público do site por unidade (site_unit_slug). Usado por hamburguerianabrasa.com.br.';
