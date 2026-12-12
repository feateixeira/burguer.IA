-- =====================================================================
-- Admin do site (hamburguerianabrasa.com.br/admin)
--
-- A loja entra com o mesmo login do Burguer.IA. As alterações em
-- site_items / site_item_options / site_addons já são protegidas pelas
-- políticas "Equipe gerencia ..." (só a equipe da própria loja).
-- Aqui ficam:
--   get_site_admin()            cardápio da loja logada, com preço do PDV
--   update_site_settings(patch) entrega ligada/desligada, taxa, frete grátis
-- Rodar no SQL Editor do Supabase. Pode rodar mais de uma vez.
-- =====================================================================

CREATE OR REPLACE FUNCTION public.get_site_admin()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est public.establishments%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT e.* INTO v_est
  FROM public.establishments e
  JOIN public.profiles p ON p.establishment_id = e.id
  WHERE p.user_id = auth.uid()
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'no_establishment' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'establishment', jsonb_build_object(
      'id', v_est.id,
      'name', v_est.name,
      'site_unit_slug', v_est.site_unit_slug
    ),
    'settings', COALESCE(v_est.settings -> 'site', '{}'::jsonb),
    'categories', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name)
                       ORDER BY c.sort_order NULLS LAST, c.name)
      FROM public.categories c
      WHERE c.establishment_id = v_est.id
        AND EXISTS (SELECT 1 FROM public.site_items i WHERE i.category_id = c.id)
    ), '[]'::jsonb),
    'items', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', i.id,
               'category_id', i.category_id,
               'kind', i.kind,
               'name', i.name,
               'description', i.description,
               'image', i.image_url,
               'visible', i.visible,
               'paused', i.paused,
               'options', COALESCE((
                 SELECT jsonb_agg(jsonb_build_object(
                          'id', o.id,
                          'name', o.name,
                          'paused', o.paused,
                          'price_override', o.price_override,
                          'pdv_price', pr.price,
                          'pdv_name', pr.name,
                          'pdv_active', COALESCE(pr.active, true)
                        ) ORDER BY o.sort_order, o.name)
                 FROM public.site_item_options o
                 LEFT JOIN public.products pr ON pr.id = o.product_id
                 WHERE o.item_id = i.id
               ), '[]'::jsonb)
             ) ORDER BY i.sort_order, i.name)
      FROM public.site_items i
      WHERE i.establishment_id = v_est.id
    ), '[]'::jsonb),
    'addons', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
               'id', a.id,
               'name', a.name,
               'visible', a.visible,
               'paused', a.paused,
               'price_override', a.price_override,
               'pdv_price', pr.price,
               'pdv_active', COALESCE(pr.active, true)
             ) ORDER BY a.sort_order, a.name)
      FROM public.site_addons a
      LEFT JOIN public.products pr ON pr.id = a.product_id
      WHERE a.establishment_id = v_est.id
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.get_site_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_site_admin() TO authenticated;

-- Só estas chaves de settings.site podem ser mudadas pelo admin do site.
CREATE OR REPLACE FUNCTION public.update_site_settings(p_patch JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_est_id UUID;
  v_clean  JSONB := '{}'::jsonb;
  v_result JSONB;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'not_authenticated' USING ERRCODE = '28000';
  END IF;

  SELECT p.establishment_id INTO v_est_id
  FROM public.profiles p
  WHERE p.user_id = auth.uid() AND p.establishment_id IS NOT NULL
  LIMIT 1;

  IF v_est_id IS NULL THEN
    RAISE EXCEPTION 'no_establishment' USING ERRCODE = '42501';
  END IF;

  IF p_patch ? 'delivery_enabled' THEN
    IF jsonb_typeof(p_patch -> 'delivery_enabled') <> 'boolean' THEN
      RAISE EXCEPTION 'delivery_enabled inválido';
    END IF;
    v_clean := v_clean || jsonb_build_object('delivery_enabled', p_patch -> 'delivery_enabled');
  END IF;

  IF p_patch ? 'free_delivery' THEN
    IF jsonb_typeof(p_patch -> 'free_delivery') <> 'boolean' THEN
      RAISE EXCEPTION 'free_delivery inválido';
    END IF;
    v_clean := v_clean || jsonb_build_object('free_delivery', p_patch -> 'free_delivery');
  END IF;

  IF p_patch ? 'delivery_fee' THEN
    IF jsonb_typeof(p_patch -> 'delivery_fee') <> 'number'
       OR (p_patch ->> 'delivery_fee')::numeric < 0
       OR (p_patch ->> 'delivery_fee')::numeric > 100 THEN
      RAISE EXCEPTION 'delivery_fee inválido';
    END IF;
    v_clean := v_clean || jsonb_build_object('delivery_fee', round((p_patch ->> 'delivery_fee')::numeric, 2));
  END IF;

  UPDATE public.establishments
  SET settings = jsonb_set(
        COALESCE(settings, '{}'::jsonb),
        '{site}',
        COALESCE(settings -> 'site', '{}'::jsonb) || v_clean,
        true
      )
  WHERE id = v_est_id
  RETURNING settings -> 'site' INTO v_result;

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.update_site_settings(JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.update_site_settings(JSONB) TO authenticated;

-- Conferência: as duas funções existem
SELECT proname FROM pg_proc
WHERE proname IN ('get_site_admin', 'update_site_settings')
ORDER BY proname;
