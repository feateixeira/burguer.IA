/**
 * Pedido do site → linhas de `orders` e `order_items`.
 *
 * Cada informação vem de um campo próprio do pedido; nada é adivinhado por
 * texto. O que o cliente escreveu é guardado como ele escreveu.
 *
 * `orders.notes` tem sempre estes blocos, nesta ordem, separados por linha em
 * branco (só os que existirem). Quem lê: src/features/orders/orderNotes.ts
 *
 *   Endereço: ...
 *   Complemento: ...
 *
 *   Troco para: R$ 50,00
 *
 *   Instruções do Pedido: <observação geral do cliente>
 *
 * Sem dependências do Deno para poder ser testado no Node
 * (scripts/site-catalog/test-site-order.mjs).
 */
import type { CatalogItem, PricedItem, SiteCatalog } from './site-pricing.ts';

export interface IncomingOrder {
  customer?: { name?: unknown; phone?: unknown };
  items?: unknown[];
  payment?: { method?: unknown };
  meta?: {
    orderType?: unknown;
    generalNotes?: unknown;
    address?: unknown;
    complement?: unknown;
    changeFor?: unknown;
  };
}

export interface SiteOrderFields {
  customer_name: string;
  customer_phone: string | null;
  order_type: 'delivery' | 'pickup';
  payment_method: string;
  notes: string | null;
}

export interface SiteOrderItemRow {
  product_id: string | null;
  quantity: number;
  unit_price: number;
  total_price: number;
  notes: string | null;
  customizations: { site_item_name: string };
}

const PAYMENT_METHODS: Record<string, string> = { cash: 'dinheiro', card: 'cartao', pix: 'pix' };

const round2 = (n: number) => Math.round(n * 100) / 100;
const str = (v: unknown) => (typeof v === 'string' || typeof v === 'number' ? String(v) : '');

/** Texto do cliente em uma linha só. */
const oneLine = (v: unknown, max: number) => str(v).replace(/\s+/g, ' ').trim().slice(0, max).trim();

/** Texto do cliente mantendo as quebras de linha (sem linhas em branco). */
const multiLine = (v: unknown, max: number) =>
  str(v)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, max)
    .trim();

/** [colchetes] marcam itens nos pedidos antigos; no texto do cliente viram parênteses. */
const noBrackets = (s: string) => s.replace(/\[/g, '(').replace(/\]/g, ')');

/** "50" / "50,5" / "R$ 50" → "R$ 50,00". O que não for número fica como o cliente escreveu. */
export function formatChangeFor(raw: unknown): string {
  const text = oneLine(raw, 40);
  const m = text.match(/^(?:R\$)?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:[.,](\d{1,2}))?\s*(?:reais)?$/i);
  if (!m) return text;
  const value = Number(`${m[1].replace(/\./g, '')}.${m[2] ?? '0'}`);
  return value > 0 ? `R$ ${value.toFixed(2).replace('.', ',')}` : '';
}

export function readSiteOrder(
  order: IncomingOrder,
): { ok: true; fields: SiteOrderFields } | { ok: false; error: string } {
  const meta = order.meta ?? {};
  const orderType = str(meta.orderType);
  if (orderType !== 'delivery' && orderType !== 'pickup') {
    return { ok: false, error: 'Escolha entrega ou retirada e envie o pedido de novo.' };
  }

  const name = oneLine(order.customer?.name, 120);
  if (!name) return { ok: false, error: 'Informe seu nome.' };

  const blocks: string[] = [];
  if (orderType === 'delivery') {
    const address = noBrackets(oneLine(meta.address, 300));
    if (!address) return { ok: false, error: 'Informe o endereço de entrega.' };
    const complement = noBrackets(oneLine(meta.complement, 200));
    blocks.push(`Endereço: ${address}` + (complement ? `\nComplemento: ${complement}` : ''));
  }

  const method = str(order.payment?.method);
  if (method === 'cash') {
    const change = noBrackets(formatChangeFor(meta.changeFor));
    if (change) blocks.push(`Troco para: ${change}`);
  }

  const general = noBrackets(multiLine(meta.generalNotes, 500));
  if (general) blocks.push(`Instruções do Pedido: ${general}`);

  return {
    ok: true,
    fields: {
      customer_name: name,
      customer_phone: str(order.customer?.phone).replace(/\D/g, '') || null,
      order_type: orderType,
      payment_method: PAYMENT_METHODS[method] ?? 'a_confirmar',
      notes: blocks.join('\n\n') || null,
    },
  };
}

const nameKey = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * O site manda a porção como "Opção: M" na observação. Ela vai para o nome do
 * item ("Batata - M") e sai da observação, para não aparecer duas vezes.
 */
function nameAndNotes(rawName: unknown, rawObs: unknown): { name: string; notes: string | null } {
  let name = oneLine(rawName, 200);
  const lines = multiLine(rawObs, 1500).split('\n').filter(Boolean);

  // Só as linhas do site contam; de "Obs:" em diante é texto do cliente.
  const obsAt = lines.findIndex((l) => l.startsWith('Obs:'));
  const optionAt = lines.findIndex((l, i) => (obsAt < 0 || i < obsAt) && l.startsWith('Opção:'));
  if (optionAt >= 0) {
    const option = lines[optionAt].slice('Opção:'.length).trim();
    lines.splice(optionAt, 1);
    if (option && !` ${nameKey(name)} `.includes(` ${nameKey(option)} `)) {
      name = /^[pmg]$/i.test(option) ? `${name} - ${option.toUpperCase()}` : `${name} ${option}`;
    }
  }
  return { name, notes: lines.join('\n') || null };
}

/** Itens com preço e produto já conferidos por priceSiteOrder. */
export function buildSiteOrderItems(incoming: unknown[], priced: PricedItem[]): SiteOrderItemRow[] {
  return priced.map((p) => {
    const raw = incoming[p.index] as { name?: unknown; qty?: unknown; obs?: unknown };
    const quantity = Math.max(1, Math.floor(Number(raw.qty) || 1));
    const { name, notes } = nameAndNotes(raw.name, raw.obs);
    return {
      product_id: p.product_id,
      quantity,
      unit_price: p.unit_price,
      total_price: round2(p.unit_price * quantity),
      notes,
      customizations: { site_item_name: name || 'Item' },
    };
  });
}

/** Quantos hambúrgueres, acompanhamentos e bebidas (Dashboard), pelo cardápio. */
export function countSiteCategories(
  catalog: SiteCatalog,
  incoming: unknown[],
): Record<CatalogItem['kind'], number> {
  const kindById = new Map(catalog.items.map((i) => [i.id, i.kind]));
  const counts = { burger: 0, side: 0, drink: 0 };
  for (const it of incoming as Array<{ site_item_id?: string; qty?: unknown }>) {
    const kind = kindById.get(it.site_item_id ?? '');
    if (kind) counts[kind] += Math.max(1, Math.floor(Number(it.qty) || 1));
  }
  return counts;
}
