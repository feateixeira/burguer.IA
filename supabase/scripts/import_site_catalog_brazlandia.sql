-- =====================================================================
-- Importação do cardápio do site para o Gestor do Site — unidade: brazlandia
-- GERADO por scripts/site-catalog/generate-import-sql.mjs — não edite à mão.
-- Requer a migration 20261210130000_site_items.sql.
-- Pode rodar de novo: apaga e recria o cardápio do site desta unidade.
-- No fim mostra a tabela de conferência (opção do site → produto do PDV).
-- =====================================================================

-- Produto do PDV pelo nome (sem acento/maiúscula/pontuação), na ordem dos candidatos.
CREATE OR REPLACE FUNCTION pg_temp.find_product(p_est UUID, p_names TEXT[])
RETURNS public.products LANGUAGE sql STABLE AS $f$
  SELECT pr.*
  FROM unnest(p_names) WITH ORDINALITY AS c(name, ord)
  JOIN public.products pr
    ON pr.establishment_id = p_est
   AND public.normalize_site_unit_slug(pr.name) = public.normalize_site_unit_slug(c.name)
  ORDER BY c.ord, COALESCE(pr.active, true) DESC, pr.created_at
  LIMIT 1
$f$;

CREATE OR REPLACE FUNCTION pg_temp.category_id(p_est UUID, p_name TEXT)
RETURNS UUID LANGUAGE sql STABLE AS $f$
  SELECT id FROM public.categories
  WHERE establishment_id = p_est
    AND public.normalize_site_unit_slug(name) = public.normalize_site_unit_slug(p_name)
  ORDER BY COALESCE(active, true) DESC, created_at
  LIMIT 1
$f$;

CREATE OR REPLACE FUNCTION pg_temp.add_option(p_item UUID, p_name TEXT, p_desc TEXT, p_site_price NUMERIC,
                                              p_sort INT, p_pdv TEXT[])
RETURNS VOID LANGUAGE plpgsql AS $f$
DECLARE
  v_est UUID;
  v_pr  public.products;
BEGIN
  SELECT establishment_id INTO v_est FROM public.site_items WHERE id = p_item;
  v_pr := pg_temp.find_product(v_est, p_pdv);
  INSERT INTO public.site_item_options (item_id, name, description, product_id, price_override, sort_order)
  VALUES (p_item, p_name, p_desc, v_pr.id,
          CASE WHEN v_pr.id IS NOT NULL AND v_pr.price = p_site_price THEN NULL ELSE p_site_price END,
          p_sort);
END
$f$;

CREATE OR REPLACE FUNCTION pg_temp.add_addon(p_est UUID, p_name TEXT, p_site_price NUMERIC, p_sort INT, p_pdv TEXT[])
RETURNS VOID LANGUAGE plpgsql AS $f$
DECLARE
  v_pr public.products;
BEGIN
  v_pr := pg_temp.find_product(p_est, p_pdv);
  INSERT INTO public.site_addons (establishment_id, name, product_id, price_override, sort_order)
  VALUES (p_est, p_name, v_pr.id,
          CASE WHEN v_pr.id IS NOT NULL AND v_pr.price = p_site_price THEN NULL ELSE p_site_price END,
          p_sort);
END
$f$;

DO $import$
DECLARE
  v_est  UUID;
  v_item UUID;
BEGIN
  SELECT id INTO v_est FROM public.establishments
  WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia');
  IF v_est IS NULL THEN
    RAISE EXCEPTION 'Estabelecimento com site_unit_slug = % não encontrado', 'brazlandia';
  END IF;

  -- Recomeça do zero (o cardápio do site desta unidade)
  DELETE FROM public.site_items  WHERE establishment_id = v_est;
  DELETE FROM public.site_addons WHERE establishment_id = v_est;

  -- Configurações do site
  UPDATE public.establishments
  SET settings = COALESCE(settings, '{}'::jsonb)
                 || jsonb_build_object('site', COALESCE(settings -> 'site', '{}'::jsonb) || '{"delivery_enabled":true,"delivery_fee":4,"free_delivery":false,"whatsapp":"5561993709608","address":"Quadra 35 Conjunto i Lote 23 - Brazlândia-DF","hours_text":"Qua-Seg: 19h às 23h","google_place_id":"ChIJPeK2VACxW5MRD_0bNk3GX8A","default_sauces":["Bacon","Alho","Ervas","Mostarda & Mel"],"free_sauces":2,"extra_sauce_price":2,"combo":{"refri":{"label":"Refri","price":10,"drink_type":"refri-lata"},"suco":{"label":"Suco","price":16,"drink_type":"suco"},"creme":{"label":"Creme","price":18,"drink_type":"creme"}}}'::jsonb)
  WHERE id = v_est;

  -- 1. Na Brasa Smash
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '1', 'burger', 'Na Brasa Smash',
    'Pao brioche selado na manteiga, Smash 80g com crostinha irresistivel, coberto por muito cheddar e o doce da cebola caramelizada.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780844752/smash_triplo_i9g53r.webp', false, 10, '["🔥 NOVIDADE"]'::jsonb, true,
    false, true, '[]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 22.99, 10, ARRAY['Na Brasa Smash - Duplo']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Triplo', NULL, 27.99, 20, ARRAY['Na Brasa Smash - Triplo']::text[]);

  -- 2. Na Brasa Supremo
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '2', 'burger', 'Na Brasa Supremo',
    'Blend artesanal 130g super suculento, cheddar derretido, bacon crocante em cubos, cebola roxa fresca e alface no pao brioche macio.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845150/supremo_simples_c3jwtp.webp', false, 20, '[]'::jsonb, true,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 22.99, 10, ARRAY['Na Brasa Supremo - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 30.99, 20, ARRAY['Na Brasa Supremo - Duplo']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Triplo', NULL, 35.99, 30, ARRAY['Na Brasa Supremo - Triplo']::text[]);

  -- 3. Na Brasa Especial
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '3', 'burger', 'Na Brasa Especial',
    'A combinacao perfeita: Blend 130g, cheddar cremoso, fartura de bacon e nossa cebola caramelizada especial para realcar o sabor.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845058/especial_simples_vuug6d.webp', false, 30, '[]'::jsonb, true,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 22.99, 10, ARRAY['Na Brasa Especial - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 30.99, 20, ARRAY['Na Brasa Especial - Duplo']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Triplo', NULL, 35.99, 30, ARRAY['Na Brasa Especial - Triplo']::text[]);

  -- 4. Na Brasa Frango Supremo
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '4', 'burger', 'Na Brasa Frango Supremo',
    'Crocancia extrema: File de frango empanado e douradinho, cheddar, salada fresca (alface, tomate e cebola roxa) no pao brioche.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845325/frango_supremo_simples_fjjy22.webp', false, 40, '["🔥 NOVIDADE"]'::jsonb, true,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 24.99, 10, ARRAY['Na Brasa Frango Supremo - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 32.99, 20, ARRAY['Na Brasa Frango Supremo - Duplo']::text[]);

  -- 5. Na Brasa Eno
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '5', 'burger', 'Na Brasa Eno',
    'Para quem tem fome de verdade: Meio quilo de carne (4 blends), quadrupla camada de cheddar, farofa de bacon e Onion Rings crocantes. Voce aguenta?', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845372/eno_gxpaxb.webp', false, 50, '["🔥 NOVIDADE","🧌 MOOOONSTRO"]'::jsonb, true,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Monstro', NULL, 46.99, 10, ARRAY['Na Brasa Eno - Monstro']::text[]);

  -- 6. Na Brasa Clássico
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '6', 'burger', 'Na Brasa Clássico',
    'O simples perfeito: Pao brioche fofinho, blend artesanal 130g no ponto certo, cheddar e alface.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780844939/classico_simples_wb24ri.webp', false, 60, '["🏷️ MAIS POPULAR"]'::jsonb, false,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 15.00, 10, ARRAY['Na Brasa Clássico - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 23.00, 20, ARRAY['Na Brasa Clássico - Duplo']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Triplo', NULL, 30.00, 30, ARRAY['Na Brasa Clássico - Triplo']::text[]);

  -- 7. Na Brasa Salada
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '7', 'burger', 'Na Brasa Salada',
    'Leve e saboroso: Blend 130g, queijo cheddar derretido e o frescor da alface com tomate selecionado.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845457/salada_simples_ikubd8.webp', true, 70, '[]'::jsonb, false,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 16.00, 10, ARRAY['Na Brasa Salada - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 24.00, 20, ARRAY['Na Brasa Salada - Duplo']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Triplo', NULL, 31.00, 30, ARRAY['Na Brasa Salada - Triplo']::text[]);

  -- 8. Na Brasa Frango
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '8', 'burger', 'Na Brasa Frango',
    'Frango 100% peito, empanamento crocante sequinho, queijo cheddar e alface no pao brioche.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845524/frango_simples_hvxa4k.webp', false, 80, '[]'::jsonb, false,
    false, true, '["Bacon","Alho","Ervas","Mostarda & Mel"]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Simples', NULL, 22.00, 10, ARRAY['Na Brasa Frango - Simples']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Duplo', NULL, 30.00, 20, ARRAY['Na Brasa Frango - Duplo']::text[]);

  -- 9. Baguete na brasa
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Hambúrgueres'), '9', 'burger', 'Baguete na brasa',
    'Baguete crocante por fora e macia por dentro, recheada com frango, carne ou coracao, queijo gratinado e MOLHO ESPECIAL.', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780845593/baguiete_de_carne_duu3bc.webp', false, 90, '["🔥 NOVIDADE"]'::jsonb, false,
    false, false, '[]'::jsonb, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Frango cremoso', NULL, 18.00, 10, ARRAY['Baguete na brasa - Frango cremoso']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Carne pedaços', NULL, 20.00, 20, ARRAY['Baguete na brasa - Carne pedaços']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Coraçãozinho', NULL, 22.00, 30, ARRAY['Baguete na brasa - Coraçãozinho']::text[]);

  -- 10. Cebolas Empanadas
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '10', 'side', 'Cebolas Empanadas',
    'Cebolas empanadas crocantes + acompanha ketchup', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846216/cebola_empanadas_tpr1rx.webp', false, 100, '[]'::jsonb, false,
    false, false, NULL, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'M', '300g de cebolas empanadas + acompanha ketchup', 20.00, 10, ARRAY['Cebolas Empanadas - M']::text[]);
  PERFORM pg_temp.add_option(v_item, 'G', '500g de cebolas empanadas + acompanha ketchup', 30.00, 20, ARRAY['Cebolas Empanadas - G']::text[]);

  -- 11. Batata Frita Pequena
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '11', 'side', 'Batata Frita Pequena',
    'Porção de batatas fritas crocantes (150g)', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846298/batata_oequena_mkkjjy.webp', false, 110, '[]'::jsonb, false,
    false, false, NULL, NULL, 12.00)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Normal', 'Porção de batatas fritas crocantes (150g)', 8.00, 10, ARRAY['Batata Frita Pequena - Normal']::text[]);

  -- 12. Batata Frita Média
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '12', 'side', 'Batata Frita Média',
    'Porção de batatas fritas, queijo cheddar e bacon crocante (300g)', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846386/DSC02124_zt7khw.webp', false, 120, '[]'::jsonb, false,
    false, false, NULL, NULL, 16.00)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Normal', 'Porção de batatas fritas crocantes (300g)', 16.00, 10, ARRAY['Batata Frita Média - Normal']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Recheada', 'Porção de batatas fritas crocantes (300g) com queijo cheddar e bacon crocante', 22.00, 20, ARRAY['Batata Frita Média - Recheada']::text[]);

  -- 13. Batata Frita Grande
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '13', 'side', 'Batata Frita Grande',
    'Porção de batatas fritas crocantes (400g)', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846472/batata_grande_endkgj.webp', false, 130, '[]'::jsonb, false,
    false, false, NULL, NULL, 25.00)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Normal', 'Porção de batatas fritas crocantes (400g)', 25.00, 10, ARRAY['Batata Frita Grande - Normal']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Recheada', 'Porção de batatas fritas crocantes (400g) com queijo cheddar e bacon crocante', 32.00, 20, ARRAY['Batata Frita Grande - Recheada']::text[]);

  -- 14. Fritas especiais da casa
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '14', 'side', 'Fritas especiais da casa',
    'Porção de Batata frita com frango frito, cheddar e bacon & com muito recheio', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846069/especial_da_casa_grande_hzu4cz.webp', false, 140, '["Super Especial","Muuuito Recheio"]'::jsonb, false,
    false, false, NULL, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'M', 'Porção média de batata frita com frango, cheddar e bacon', 30.00, 10, ARRAY['Fritas especiais da casa - M']::text[]);
  PERFORM pg_temp.add_option(v_item, 'G', 'Porção grande de batata frita com frango, cheddar e bacon', 45.00, 20, ARRAY['Fritas especiais da casa - G']::text[]);

  -- 15. Frango no Pote
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Acompanhamentos'), '15', 'side', 'Frango no Pote',
    'Filé de peito de frango empanado na farinha Panko com temperos especiais + acompanha molhos barbecue e rosê', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846563/frango_frito_pequena_kcmvgn.webp', false, 150, '[]'::jsonb, false,
    false, false, NULL, NULL, NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'P', 'Porção pequena de frango empanado (200gramas em média) + acompanha molhos Barbecue e Rosê', 20.00, 10, ARRAY['Frango no Pote - P']::text[]);
  PERFORM pg_temp.add_option(v_item, 'M', 'Porção média de frango empanado (500gramas em média) + acompanha molhos Barbecue e Rosê', 30.00, 20, ARRAY['Frango no Pote - M']::text[]);
  PERFORM pg_temp.add_option(v_item, 'G', 'Porção grande de frango empanado (750gramas em média) + acompanha molhos Barbecue e Rosê', 50.00, 30, ARRAY['Frango no Pote - G']::text[]);

  -- 16. Refrigerante Lata
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '16', 'drink', 'Refrigerante Lata',
    '350ml', 'https://images.unsplash.com/photo-1622483767028-3f66f32aef97?w=500', false, 160, '[]'::jsonb, false,
    false, false, NULL, 'refri-lata', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Coca-Cola Zero lata', NULL, 6.00, 10, ARRAY['Coca-Cola Zero lata', 'Refrigerante Lata - Coca-Cola Zero lata']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Coca-Cola lata', NULL, 6.00, 20, ARRAY['Coca-Cola lata', 'Refrigerante Lata - Coca-Cola lata']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Guaraná lata', NULL, 6.00, 30, ARRAY['Guaraná lata', 'Refrigerante Lata - Guaraná lata']::text[]);

  -- 17. Refrigerante 600ml
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '17', 'drink', 'Refrigerante 600ml',
    '600ml', 'https://images.unsplash.com/photo-1605712916345-6ef6bcc2e29c?q=80&w=1972&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D?w=500', false, 170, '[]'::jsonb, false,
    false, false, NULL, 'refri-600', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Coca-Cola 600ml', NULL, 9.00, 10, ARRAY['Coca-Cola 600ml', 'Refrigerante 600ml - Coca-Cola 600ml']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Guaraná 600ml', NULL, 9.00, 20, ARRAY['Guaraná 600ml', 'Refrigerante 600ml - Guaraná 600ml']::text[]);

  -- 19. Refrigerante 2 litros
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '19', 'drink', 'Refrigerante 2 litros',
    '2 litros', 'https://images.unsplash.com/photo-1733909295574-debb36b2fdb1?q=80&w=1936&auto=format&fit=crop&ixlib=rb-4.0.3&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D?w=500', false, 180, '[]'::jsonb, false,
    false, false, NULL, 'refri-2litros', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Coca-Cola 2l', NULL, 13.00, 10, ARRAY['Coca-Cola 2l', 'Refrigerante 2 litros - Coca Cola', 'Refrigerante 2 litros - Coca-Cola 2l']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Coca-Cola Zero 2l', NULL, 13.00, 20, ARRAY['Coca-Cola Zero 2l', 'Refrigerante 2 litros - Coca Cola Zero', 'Refrigerante 2 litros - Coca-Cola Zero 2l']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Guaraná 2l', NULL, 13.00, 30, ARRAY['Guaraná 2l', 'Refrigerante 2 litros - Guaraná', 'Refrigerante 2 litros - Guaraná 2l']::text[]);

  -- 20. Água
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '20', 'drink', 'Água',
    'Água', 'https://imgur.com/LPcCVPL.jpg', false, 190, '[]'::jsonb, false,
    false, false, NULL, 'agua', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Água com gás', NULL, 4.00, 10, ARRAY['Água com gás', 'Água - Água com gás']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Água sem gás', NULL, 3.00, 20, ARRAY['Água sem gás', 'Água - Água sem gás']::text[]);

  -- 21. Sucos Na Brasa 500ml
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '21', 'drink', 'Sucos Na Brasa 500ml',
    'Sucos naturais', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846719/DSC02107_r3rhky.webp', false, 200, '[]'::jsonb, false,
    false, false, NULL, 'suco', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Suco de Morango 500ml', NULL, 12.00, 10, ARRAY['Suco de Morango 500ml', 'Sucos Na Brasa 500ml - Suco de Morango 500ml']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Suco de Maracujá 500ml', NULL, 12.00, 20, ARRAY['Suco de Maracujá 500ml', 'Sucos Na Brasa 500ml - Suco de Maracujá 500ml']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Suco de Acerola 500ml', NULL, 12.00, 30, ARRAY['Suco de Acerola 500ml', 'Sucos Na Brasa 500ml - Suco de Acerola 500ml']::text[]);

  -- 22. Cremes Na Brasa 500ml
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '22', 'drink', 'Cremes Na Brasa 500ml',
    'Cremes naturais', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846775/DSC02117_mwjnxm.webp', false, 210, '[]'::jsonb, false,
    false, false, NULL, 'creme', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Creme de Maracujá 500ml', NULL, 14.00, 10, ARRAY['Creme de Maracujá 500ml', 'Cremes Na Brasa 500ml - Creme de Maracujá 500ml']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Creme de Morango 500ml', NULL, 14.00, 20, ARRAY['Creme de Morango 500ml', 'Cremes Na Brasa 500ml - Creme de Morango 500ml']::text[]);

  -- 23. Lemonades 500ml
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, 'Bebidas'), '23', 'drink', 'Lemonades 500ml',
    'lemonades gaseificadas', 'https://res.cloudinary.com/dcsail6rn/image/upload/w_600,q_auto,f_auto/v1780846838/drinks_vhxhsa.webp', false, 220, '["🔥 NOVIDADE"]'::jsonb, false,
    false, false, NULL, 'drink', NULL)
  RETURNING id INTO v_item;
  PERFORM pg_temp.add_option(v_item, 'Lemonade de Limão 500ml', NULL, 15.00, 10, ARRAY['Lemonade de Limão 500ml', 'Lemonade Limão 500ml', 'Lemonades 500ml - Lemonade de Limão 500ml']::text[]);
  PERFORM pg_temp.add_option(v_item, 'Pink Lemonade 500ml', NULL, 15.00, 20, ARRAY['Pink Lemonade 500ml', 'Lemonades 500ml - Pink Lemonade 500ml']::text[]);

  -- Adicionais
  PERFORM pg_temp.add_addon(v_est, 'Blend carne 130g', 8.00, 10, ARRAY['Blend carne 130g']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Blend de frango frito', 8.00, 20, ARRAY['Blend de frango frito', 'Blend Frango Frito']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Farofa de bacon', 4.00, 30, ARRAY['Farofa de bacon']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Mussarela em fatia', 2.00, 40, ARRAY['Mussarela em fatia', 'Fatia Mussarela']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Alface', 2.00, 50, ARRAY['Alface']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Tomate', 2.00, 60, ARRAY['Tomate']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Cebola roxa', 4.00, 70, ARRAY['Cebola roxa']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Cebola caramelizada', 4.00, 80, ARRAY['Cebola caramelizada']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Molho', 3.00, 90, ARRAY['Molho']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Anel de cebola(3 un)', 4.00, 100, ARRAY['Anel de cebola(3 un)', 'Anel de Cebola']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Blend smash 80g', 6.00, 110, ARRAY['Blend smash 80g']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Ovo frito (1 un)', 4.00, 120, ARRAY['Ovo frito (1 un)', 'Ovo Frito Unidade']::text[]);
  PERFORM pg_temp.add_addon(v_est, 'Picles', 3.00, 130, ARRAY['Picles']::text[]);
END
$import$;

-- ---------------------------------------------------------------------
-- Conferência: cada opção do site e o produto do PDV ligado.
--   produto_pdv vazio  → não achou no PDV (fica só com o preço do site)
--   preco_site_fixo    → preço do site diferente do PDV (o site mantém o dele)
-- ---------------------------------------------------------------------
SELECT i.legacy_id AS id_site, i.name AS item, o.name AS opcao,
       pr.name AS produto_pdv, pr.price AS preco_pdv, o.price_override AS preco_site_fixo
FROM public.site_items i
JOIN public.site_item_options o ON o.item_id = i.id
LEFT JOIN public.products pr ON pr.id = o.product_id
WHERE i.establishment_id = (SELECT id FROM public.establishments
                            WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia'))
UNION ALL
SELECT 'adicional', a.name, NULL, pr.name, pr.price, a.price_override
FROM public.site_addons a
LEFT JOIN public.products pr ON pr.id = a.product_id
WHERE a.establishment_id = (SELECT id FROM public.establishments
                            WHERE site_unit_slug = public.normalize_site_unit_slug('brazlandia'))
ORDER BY 1, 2, 3;
