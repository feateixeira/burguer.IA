-- Na Brasa Clássico (Simples): 1 molho grátis. Os demais continuam com free_sauces.
-- Rodar no SQL Editor SÓ DEPOIS de publicar a função online-order-intake e o site.
-- Pode rodar mais de uma vez. Rodar de novo se o cardápio for reimportado (os ids mudam).
DO $$
DECLARE
  v_est UUID;
  v_opt UUID;
BEGIN
  SELECT id INTO STRICT v_est FROM public.establishments
  WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia');

  SELECT o.id INTO STRICT v_opt
  FROM public.site_item_options o
  JOIN public.site_items i ON i.id = o.item_id
  WHERE i.establishment_id = v_est AND i.legacy_id = '6'
    AND i.name = 'Na Brasa Clássico' AND o.name = 'Simples';

  UPDATE public.establishments
  SET settings = jsonb_set(settings, '{site,free_sauces_by_option}', jsonb_build_object(v_opt::text, 1), true)
  WHERE id = v_est;
END $$;

SELECT settings -> 'site' -> 'free_sauces_by_option' AS molhos_gratis_por_opcao
FROM public.establishments
WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia');

-- Para desfazer:
-- UPDATE public.establishments SET settings = settings #- '{site,free_sauces_by_option}'
-- WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia');
