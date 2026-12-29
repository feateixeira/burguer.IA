/**
 * Gestor do Site — confere e recalcula o preço de um pedido do site a partir
 * do cardápio do banco (get_site_catalog). O preço enviado pelo navegador do
 * cliente nunca é aceito sem conferência.
 *
 * Regras (as mesmas do site, src/components/ProductCustomizer.tsx):
 *   hambúrguer = opção + adicionais + molhos extras + acréscimo do combo
 *   acompanhamento / bebida = opção
 *
 * Arquivo sem dependências do Deno para poder ser testado no Node
 * (scripts/site-catalog/test-site-pricing.mjs).
 */

export interface CatalogOption {
  id: string;
  name: string;
  product_id: string | null;
  price: number | null;
  paused: boolean;
}

export interface CatalogItem {
  id: string;
  kind: 'burger' | 'side' | 'drink';
  name: string;
  paused: boolean;
  premade_combo: boolean;
  allow_combo: boolean;
  allow_addons: boolean;
  drink_type: string | null;
  options: CatalogOption[];
}

export interface CatalogAddon {
  id: string;
  name: string;
  product_id: string | null;
  price: number | null;
  paused: boolean;
}

export interface SiteCatalog {
  settings: {
    delivery_enabled?: boolean;
    delivery_fee?: number;
    free_delivery?: boolean;
    free_sauces?: number;
    /** id da opção → molhos grátis, quando diferente de free_sauces (o site usa a mesma regra). */
    free_sauces_by_option?: Record<string, number>;
    extra_sauce_price?: number;
    combo?: Record<string, { label?: string; price: number; drink_type: string }>;
  };
  items: CatalogItem[];
  addons: CatalogAddon[];
}

export interface IncomingSiteItem {
  name?: string;
  qty?: number;
  unit_price?: number;
  site_item_id?: string;
  site_option_id?: string;
  product_id?: string | null;
  addon_ids?: string[];
  sauce_count?: number;
  combo?: { kind: string; drink_option_id: string | null } | null;
}

export interface PricedItem {
  index: number;
  unit_price: number;
  product_id: string | null;
}

export type PricingResult =
  | { ok: true; items: PricedItem[]; subtotal: number; delivery_fee: number }
  | { ok: false; error: string };

const round2 = (n: number) => Math.round(n * 100) / 100;
const differs = (a: number, b: number) => Math.abs(round2(a) - round2(b)) > 0.009;
const num = (v: unknown, fallback = 0) => {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : fallback;
};

const PRICE_CHANGED =
  'Os preços do cardápio foram atualizados. Confira seu carrinho (remova e adicione o item de novo) e envie outra vez.';

/** O pedido usa o formato do Gestor do Site? */
export function isSitePricedOrder(items: unknown[]): boolean {
  return items.some((i) => !!(i as IncomingSiteItem)?.site_item_id);
}

export function priceSiteOrder(
  catalog: SiteCatalog,
  incoming: IncomingSiteItem[],
  totals: { subtotal?: unknown; delivery_fee?: unknown; discount?: unknown },
  orderType: 'delivery' | 'pickup' | string,
): PricingResult {
  const s = catalog.settings ?? {};
  const itemsById = new Map(catalog.items.map((i) => [i.id, i]));
  const addonsById = new Map(catalog.addons.map((a) => [a.id, a]));
  const freeSauces = num(s.free_sauces, 2);
  const extraSaucePrice = num(s.extra_sauce_price, 2);

  const priced: PricedItem[] = [];
  let subtotal = 0;

  for (let index = 0; index < incoming.length; index++) {
    const it = incoming[index];
    if (!it.site_item_id) {
      return { ok: false, error: 'Pedido com itens em formato antigo. Atualize a página e monte o carrinho de novo.' };
    }
    const item = itemsById.get(it.site_item_id);
    if (!item) return { ok: false, error: `"${it.name ?? 'Item'}" não está mais no cardápio. Atualize a página.` };
    if (item.paused) return { ok: false, error: `"${item.name}" está indisponível no momento. Remova do carrinho para continuar.` };

    const option = item.options.find((o) => o.id === it.site_option_id);
    if (!option || option.price === null) {
      return { ok: false, error: `Opção de "${item.name}" não encontrada. Atualize a página.` };
    }
    if (option.paused) {
      return { ok: false, error: `"${item.name} - ${option.name}" está indisponível no momento. Remova do carrinho para continuar.` };
    }
    if (!option.product_id) {
      return { ok: false, error: `"${item.name} - ${option.name}" está indisponível no momento. Remova do carrinho para continuar.` }; // opção sem produto do PDV ligado
    }

    let unit = num(option.price);

    if (item.kind === 'burger') {
      const addonIds = Array.isArray(it.addon_ids) ? it.addon_ids : [];
      if (addonIds.length > 0 && !item.allow_addons) {
        return { ok: false, error: `"${item.name}" não aceita adicionais. Atualize a página.` };
      }
      for (const id of addonIds) {
        const a = addonsById.get(id);
        if (!a || a.price === null) return { ok: false, error: 'Um adicional não está mais disponível. Atualize a página.' };
        if (a.paused) return { ok: false, error: `O adicional "${a.name}" está indisponível no momento.` };
        unit += num(a.price);
      }

      const sauces = Math.max(0, Math.floor(num(it.sauce_count)));
      const free = num(s.free_sauces_by_option?.[option.id] ?? freeSauces, freeSauces);
      unit += Math.max(0, sauces - free) * extraSaucePrice;

      if (it.combo) {
        const combo = s.combo?.[it.combo.kind];
        if (!combo || !item.allow_combo || item.premade_combo) {
          return { ok: false, error: `Combo indisponível para "${item.name}". Atualize a página.` };
        }
        const drinkItem = catalog.items.find((d) => d.kind === 'drink' && d.drink_type === combo.drink_type);
        const drink = drinkItem?.options.find((o) => o.id === it.combo!.drink_option_id);
        if (!drinkItem || drinkItem.paused || !drink || drink.paused) {
          return { ok: false, error: 'A bebida escolhida no combo está indisponível. Escolha outra.' };
        }
        unit += num(combo.price);
      }
    }

    unit = round2(unit);
    if (differs(unit, num(it.unit_price))) return { ok: false, error: PRICE_CHANGED };

    const qty = Math.max(1, Math.floor(num(it.qty, 1)));
    subtotal += unit * qty;
    priced.push({ index, unit_price: unit, product_id: option.product_id });
  }

  subtotal = round2(subtotal);
  if (differs(subtotal, num(totals.subtotal))) return { ok: false, error: PRICE_CHANGED };

  let deliveryFee = 0;
  if (orderType === 'delivery') {
    if (s.delivery_enabled === false) {
      return { ok: false, error: 'Entrega indisponível no momento. Escolha retirada no balcão.' };
    }
    deliveryFee = s.free_delivery ? 0 : num(s.delivery_fee);
  }
  if (differs(deliveryFee, num(totals.delivery_fee))) return { ok: false, error: PRICE_CHANGED };

  // Cupons ainda não existem no site: nenhum desconto é aceito.
  if (num(totals.discount) > 0) return { ok: false, error: 'Cupom inválido.' };

  return { ok: true, items: priced, subtotal, delivery_fee: round2(deliveryFee) };
}
