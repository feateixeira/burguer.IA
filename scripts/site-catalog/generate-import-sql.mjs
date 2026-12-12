#!/usr/bin/env node
/**
 * Gera o SQL que importa o cardápio atual do site (brasa-order-hub/src/data)
 * para as tabelas do Gestor do Site (site_items / site_item_options /
 * site_addons). Roda uma vez só, na migração.
 *
 * Uso:
 *   node scripts/site-catalog/generate-import-sql.mjs ../brasa-order-hub brazlandia
 *
 * Saída: supabase/scripts/import_site_catalog_<unidade>.sql
 * Requer a migration 20261210130000_site_items.sql.
 *
 * Cada opção do site (tamanho, porção, sabor) é ligada ao produto do PDV
 * que tem o mesmo nome — "Na Brasa Clássico" + "Duplo" → "Na Brasa Clássico - Duplo".
 * Comparação sem acento, maiúsculas ou pontuação. Nomes que não seguem o
 * padrão ficam em ALIASES abaixo.
 * Se o preço do site for diferente do PDV (ou não achar o produto), o preço
 * do site é mantido em price_override — o cliente não vê mudança nenhuma.
 * Pode rodar de novo: apaga e recria o cardápio do site da unidade.
 */
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, '..', '..');

const siteRoot = resolve(process.argv[2] ?? join(repoRoot, '..', 'brasa-order-hub'));
const unitSlug = process.argv[3] ?? 'brazlandia';

/** Nome no site → nome do produto no PDV, quando não segue o padrão. */
const ALIASES = {
  'Coca-Cola 2l': ['Refrigerante 2 litros - Coca Cola'],
  'Coca-Cola Zero 2l': ['Refrigerante 2 litros - Coca Cola Zero'],
  'Guaraná 2l': ['Refrigerante 2 litros - Guaraná'],
  'Lemonade de Limão 500ml': ['Lemonade Limão 500ml'],
  // adicionais
  'Blend de frango frito': ['Blend Frango Frito'],
  'Mussarela em fatia': ['Fatia Mussarela'],
  'Anel de cebola(3 un)': ['Anel de Cebola'],
  'Ovo frito (1 un)': ['Ovo Frito Unidade'],
};

/** Carrega um .ts de dados do site sem depender do projeto (remove imports de tipos). */
async function loadSiteData(file) {
  const src = readFileSync(join(siteRoot, 'src', 'data', file), 'utf8')
    .replace(/^import[^;]*from\s+['"][^'"]+['"];?\s*$/gm, '');
  const dir = mkdtempSync(join(tmpdir(), 'site-catalog-'));
  const out = join(dir, file.replace(/\.ts$/, '.mts'));
  writeFileSync(out, src);
  return import(pathToFileURL(out).href);
}

const data = await loadSiteData('data.ts');
const catalogSrc = readFileSync(join(siteRoot, 'src', 'data', 'catalog.ts'), 'utf8');
const unitsSrc = readFileSync(join(siteRoot, 'src', 'config', 'units.ts'), 'utf8');
const deliverySrc = readFileSync(join(siteRoot, 'src', 'config', 'delivery.ts'), 'utf8');
const rulesSrc = readFileSync(join(siteRoot, 'src', 'utils', 'burger-rules.ts'), 'utf8');

function pick(src, re, label) {
  const m = src.match(re);
  if (!m) throw new Error(`Não encontrei ${label} no código do site`);
  return m[1];
}

const defaultSauces = JSON.parse(
  pick(catalogSrc, /BURGER_SAUCES_BRAZLANDIA\s*=\s*(\[[^\]]*\])/, 'molhos padrão').replace(/'/g, '"'),
);
const comboBlock = pick(catalogSrc, /brazlandia:\s*(\{\s*refri[^}]*\})/, 'acréscimos de combo');
const comboUpcharge = Object.fromEntries(
  [...comboBlock.matchAll(/(\w+):\s*([\d.]+)/g)].map(([, k, v]) => [k, Number(v)]),
);
const settings = {
  delivery_enabled: /deliveryEnabled:\s*true/.test(unitsSrc),
  delivery_fee: Number(pick(deliverySrc, /DELIVERY_FEE\s*=\s*([\d.]+)/, 'taxa de entrega')),
  free_delivery: /FREE_DELIVERY\s*=\s*true/.test(deliverySrc),
  whatsapp: pick(unitsSrc, /whatsapp:\s*'([^']+)'/, 'WhatsApp'),
  address: pick(unitsSrc, /address:\s*'([^']+)'/, 'endereço'),
  hours_text: pick(unitsSrc, /hours:\s*'([^']+)'/, 'horário'),
  google_place_id: pick(unitsSrc, /placeId:\s*'([^']+)'/, 'placeId'),
  default_sauces: defaultSauces,
  free_sauces: Number(pick(rulesSrc, /FREE_SAUCES_PER_BURGER\s*=\s*(\d+)/, 'molhos grátis')),
  extra_sauce_price: Number(pick(rulesSrc, /EXTRA_SAUCE_PRICE\s*=\s*([\d.]+)/, 'preço do molho extra')),
  combo: {
    refri: { label: 'Refri', price: comboUpcharge.refri, drink_type: 'refri-lata' },
    suco: { label: 'Suco', price: comboUpcharge.suco, drink_type: 'suco' },
    creme: { label: 'Creme', price: comboUpcharge.creme, drink_type: 'creme' },
  },
};

const CATEGORY_BY_KIND = { burger: 'Hambúrgueres', side: 'Acompanhamentos', drink: 'Bebidas' };

const candidates = (...names) => [...new Set(names.flatMap((n) => [n, ...(ALIASES[n] ?? [])]))];

/** Converte um produto do data.ts para item + opções. */
function toSiteItem(p, index) {
  let options = [];
  let sauces = null;
  if (p.type === 'burger') {
    const sizes = data.burgerSizes[p.burgerSizeGroup] ?? [];
    options = sizes.map((s) => ({
      name: s.name,
      description: null,
      site_price: p.price + s.priceIncrease,
      pdv: candidates(`${p.name} - ${s.name}`),
    }));
    // Mesma regra de getProductSauces(): smash e baguete não têm molho.
    const noSauce =
      p.burgerSizeGroup === 'groupBaguete' ||
      p.burgerSizeGroup === 'group7' ||
      p.name.toLowerCase().includes('smash');
    sauces = noSauce ? [] : (p.availableSauces?.length ? p.availableSauces : null);
  } else if (p.potatoOptions?.length) {
    options = p.potatoOptions.map((o) => ({
      name: o.name,
      description: o.description,
      site_price: o.price,
      pdv: candidates(`${p.name} - ${o.name}`),
    }));
  } else if (p.variants?.length) {
    options = p.variants.map((v) => ({
      name: v.name,
      description: null,
      site_price: v.price,
      pdv: candidates(v.name, `${p.name} - ${v.name}`),
    }));
  }
  return {
    legacy_id: p.id,
    kind: p.type,
    category: CATEGORY_BY_KIND[p.type],
    name: p.name.trim(),
    description: p.description,
    image: p.image,
    paused: Boolean(p.isUnavailable),
    sort_order: (index + 1) * 10,
    tags: (p.specialTags ?? []).map((t) => t.trim()),
    premium: Boolean(p.isPremium),
    premade_combo: Boolean(p.isPreMadeCombo),
    // Mesma regra de canSelectCombo(): baguete e combo pronto não viram combo.
    allow_combo: p.type === 'burger' && p.burgerSizeGroup !== 'groupBaguete' && !p.isPreMadeCombo,
    sauces,
    drink_type: p.drinkType ?? null,
    loaded_price: p.isLoadable ? p.loadedPrice : null,
    options,
  };
}

const items = data.products.map(toSiteItem);
const addons = data.burgerAddOns.map((a, i) => ({
  name: a.name,
  site_price: a.price,
  sort_order: (i + 1) * 10,
  pdv: candidates(a.name),
}));

const s = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const j = (v) => (v === null || v === undefined ? 'NULL' : `${s(JSON.stringify(v))}::jsonb`);
const n = (v) => (v === null || v === undefined ? 'NULL' : Number(v).toFixed(2));
const arr = (list) => `ARRAY[${list.map(s).join(', ')}]::text[]`;

const itemBlocks = items
  .map((it) => {
    const opts = it.options
      .map(
        (o, k) => `  PERFORM pg_temp.add_option(v_item, ${s(o.name)}, ${s(o.description)}, ${n(o.site_price)}, ${(k + 1) * 10}, ${arr(o.pdv)});`,
      )
      .join('\n');
    return `  -- ${it.legacy_id}. ${it.name}
  INSERT INTO public.site_items (establishment_id, category_id, legacy_id, kind, name, description, image_url,
    paused, sort_order, tags, premium, premade_combo, allow_combo, sauces, drink_type, loaded_price)
  VALUES (v_est, pg_temp.category_id(v_est, ${s(it.category)}), ${s(it.legacy_id)}, ${s(it.kind)}, ${s(it.name)},
    ${s(it.description)}, ${s(it.image)}, ${it.paused}, ${it.sort_order}, ${j(it.tags)}, ${it.premium},
    ${it.premade_combo}, ${it.allow_combo}, ${j(it.sauces)}, ${s(it.drink_type)}, ${n(it.loaded_price)})
  RETURNING id INTO v_item;
${opts}`;
  })
  .join('\n\n');

const addonLines = addons
  .map((a) => `  PERFORM pg_temp.add_addon(v_est, ${s(a.name)}, ${n(a.site_price)}, ${a.sort_order}, ${arr(a.pdv)});`)
  .join('\n');

const sql = `-- =====================================================================
-- Importação do cardápio do site para o Gestor do Site — unidade: ${unitSlug}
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
  WHERE site_unit_slug = public.normalize_site_unit_slug(${s(unitSlug)});
  IF v_est IS NULL THEN
    RAISE EXCEPTION 'Estabelecimento com site_unit_slug = % não encontrado', ${s(unitSlug)};
  END IF;

  -- Recomeça do zero (o cardápio do site desta unidade)
  DELETE FROM public.site_items  WHERE establishment_id = v_est;
  DELETE FROM public.site_addons WHERE establishment_id = v_est;

  -- Configurações do site
  UPDATE public.establishments
  SET settings = COALESCE(settings, '{}'::jsonb)
                 || jsonb_build_object('site', COALESCE(settings -> 'site', '{}'::jsonb) || ${j(settings)})
  WHERE id = v_est;

${itemBlocks}

  -- Adicionais
${addonLines}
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
                            WHERE site_unit_slug = public.normalize_site_unit_slug(${s(unitSlug)}))
UNION ALL
SELECT 'adicional', a.name, NULL, pr.name, pr.price, a.price_override
FROM public.site_addons a
LEFT JOIN public.products pr ON pr.id = a.product_id
WHERE a.establishment_id = (SELECT id FROM public.establishments
                            WHERE site_unit_slug = public.normalize_site_unit_slug(${s(unitSlug)}))
ORDER BY 1, 2, 3;
`;

const outDir = join(repoRoot, 'supabase', 'scripts');
mkdirSync(outDir, { recursive: true });
const outFile = join(outDir, `import_site_catalog_${unitSlug.replace(/[^a-z0-9]+/g, '_')}.sql`);
writeFileSync(outFile, sql, 'utf8');
const optCount = items.reduce((acc, it) => acc + it.options.length, 0);
console.log(`OK: ${items.length} itens, ${optCount} opções, ${addons.length} adicionais -> ${outFile}`);
