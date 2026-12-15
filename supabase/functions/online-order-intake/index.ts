import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.55.0';
import { isSitePricedOrder, priceSiteOrder, type SiteCatalog } from './site-pricing.ts';
import { buildSiteOrderItems, countSiteCategories, readSiteOrder } from './site-order.ts';

/** Origens permitidas (site pode ser apex ou www — ambos precisam funcionar). */
const ALLOWED_CORS_ORIGINS = [
  'https://hamburguerianabrasa.com.br',
  'https://www.hamburguerianabrasa.com.br',
];

/** Normaliza slug de unidade (Brazlândia → brazlandia). */
function normalizeSiteUnitSlug(raw: string | null | undefined): string {
  if (!raw || !String(raw).trim()) return '';
  let s = String(raw).trim().toLowerCase();
  s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return s;
}

const SITE_UNIT_ALIASES: Record<string, string> = {
  brazlandia: 'brazlandia',
  'unidade-brazlandia': 'brazlandia',
  'na-brasa-brazlandia': 'brazlandia',
  'vicente-pires': 'vicente-pires',
  vicentepires: 'vicente-pires',
  'unidade-vicente-pires': 'vicente-pires',
  'na-brasa-vicente-pires': 'vicente-pires',
};

function canonicalSiteUnitSlug(raw: string | null | undefined): string {
  const n = normalizeSiteUnitSlug(raw);
  if (!n) return '';
  return SITE_UNIT_ALIASES[n] ?? n;
}

/** Lê o slug da unidade enviado pelo site (body ou headers). */
function extractSiteUnitSlug(body: Record<string, unknown>, req: Request): string {
  const headerSlug =
    req.headers.get('x-site-unit-slug') ||
    req.headers.get('x-estabelecimento-slug');
  if (headerSlug?.trim()) {
    return canonicalSiteUnitSlug(headerSlug);
  }

  const order = body.order as Record<string, unknown> | undefined;
  const meta = order?.meta as Record<string, unknown> | undefined;

  const candidates: unknown[] = [
    body.estabelecimento_slug,
    body.estabelecimentoSlug,
    body.unidade_slug,
    body.unit_slug,
    order?.estabelecimento_slug,
    order?.unidade_slug,
    meta?.estabelecimento_slug,
    meta?.unidade_slug,
    meta?.unidade,
    meta?.unit_slug,
  ];

  for (const c of candidates) {
    if (c != null && String(c).trim()) {
      return canonicalSiteUnitSlug(String(c));
    }
  }
  return '';
}

/** Lê a API key do header (vários nomes usados pelo site/proxy). */
function extractApiKeyFromRequest(req: Request): string {
  const candidates = [
    req.headers.get('x-estab-key'),
    req.headers.get('X-Estab-Key'),
    req.headers.get('x-api-key'),
    req.headers.get('authorization'),
  ];

  for (const raw of candidates) {
    if (!raw?.trim()) continue;
    const value = raw.trim();
    if (value.toLowerCase().startsWith('bearer ')) {
      const token = value.slice(7).trim();
      if (token.startsWith('bgia_')) return token;
      continue;
    }
    if (value.startsWith('bgia_')) return value;
  }

  return '';
}

function corsHeadersFor(req: Request): Record<string, string> {
  const origin = req.headers.get('origin');
  const allow =
    origin && ALLOWED_CORS_ORIGINS.includes(origin)
      ? origin
      : ALLOWED_CORS_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allow,
    'Access-Control-Allow-Headers':
      'authorization, x-client-info, apikey, content-type, x-estab-key, idempotency-key, x-site-unit-slug, x-estabelecimento-slug',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

/** Envio sem resposta há mais tempo que isso é considerado perdido. */
const STALE_RESERVATION_MS = 60_000;
const STILL_SENDING = 'Seu pedido ainda está sendo registrado. Aguarde alguns segundos e tente novamente.';

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeadersFor(req) });
  }

  try {
    const SUPABASE_URL = Deno.env.get('SUPABASE_URL');
    const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      throw new Error('Configuração do Supabase não encontrada');
    }

    // Use service role to bypass RLS
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Parse request body cedo (site pode enviar api_key no body via proxy)
    const body = await req.json();
    const { order, source_domain } = body;

    let apiKey = extractApiKeyFromRequest(req);
    if (!apiKey) {
      const bodyKey = (body as Record<string, unknown>).api_key
        ?? (body as Record<string, unknown>).estab_api_key
        ?? (body as Record<string, unknown>).estabApiKey;
      if (bodyKey != null && String(bodyKey).trim()) {
        apiKey = String(bodyKey).trim();
      }
    }

    const idempotencyKey =
      req.headers.get('idempotency-key') ||
      req.headers.get('Idempotency-Key') ||
      String((body as Record<string, unknown>).idempotency_key || '').trim() ||
      null;

    if (!apiKey) {
      return new Response(JSON.stringify({
        ok: false,
        error: 'X-Estab-Key header obrigatório',
        hint: 'Envie a API Key no header X-Estab-Key (ou configure ESTAB_API_KEY no Vercel do site)',
      }), {
        status: 401,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }

    if (!idempotencyKey) {
      return new Response(JSON.stringify({
        ok: false,
        error: 'Idempotency-Key header obrigatório',
      }), {
        status: 400,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }

    // Validate API key and get establishment (autenticação do site)
    const { data: authEstablishment, error: estabError } = await supabase
      .from('establishments')
      .select('id, name, slug, settings')
      .eq('api_key', apiKey)
      .maybeSingle();

    if (estabError) {
      console.error('Erro ao buscar establishment por API key:', estabError);
      return new Response(JSON.stringify({
        ok: false,
        error: 'Erro ao validar API Key',
        details: estabError.message,
      }), {
        status: 500,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }

    if (!authEstablishment) {
      console.error('API key não encontrada no banco (prefixo):', apiKey.slice(0, 8));
      return new Response(JSON.stringify({
        ok: false,
        error: 'API Key inválida',
        hint: 'Gere/copie a chave em Burguer.IA → Configurações → Integração API e atualize no Vercel do site (ESTAB_API_KEY)',
      }), {
        status: 401,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }

    const siteUnitSlug = extractSiteUnitSlug(body as Record<string, unknown>, req);

    let targetEstablishmentId = authEstablishment.id;

    if (siteUnitSlug) {
      try {
        const { data: resolvedId, error: resolveError } = await supabase.rpc(
          'resolve_site_unit_establishment',
          {
            p_auth_establishment_id: authEstablishment.id,
            p_unit_slug: siteUnitSlug,
          }
        );

        if (resolveError) {
          console.warn(
            'resolve_site_unit_establishment indisponível; usando establishment da API key:',
            resolveError.message
          );
        } else if (resolvedId) {
          targetEstablishmentId = resolvedId as string;
          if (targetEstablishmentId !== authEstablishment.id) {
            console.log(
              `Pedido roteado: API key de "${authEstablishment.name}" → unidade slug "${siteUnitSlug}" → establishment ${targetEstablishmentId}`
            );
          }
        } else {
          console.warn(
            `Unidade "${siteUnitSlug}" não mapeada; pedido ficará na loja da API key (${authEstablishment.id})`
          );
        }
      } catch (routeErr) {
        console.warn('Falha ao rotear unidade do site; usando establishment da API key:', routeErr);
      }
    }

    const establishment = { id: targetEstablishmentId, name: authEstablishment.name };

    if (targetEstablishmentId !== authEstablishment.id) {
      const { data: targetRow } = await supabase
        .from('establishments')
        .select('name')
        .eq('id', targetEstablishmentId)
        .maybeSingle();
      if (targetRow?.name) {
        establishment.name = targetRow.name;
      }
    }

    const reply = (status: number, payload: Record<string, unknown>) =>
      new Response(JSON.stringify(payload), {
        status,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    const alreadyReceived = (orderId: string) =>
      reply(200, {
        ok: true,
        order_id: orderId,
        print_queued: true,
        idempotent: true,
        establishment_id: establishment.id,
        site_unit_slug: siteUnitSlug || null,
      });

    // O mesmo envio pode chegar duas vezes (internet lenta, nova tentativa do site).
    const { data: existingKey, error: existingKeyError } = await supabase
      .from('idempotency_keys')
      .select('order_id, created_at')
      .eq('key', idempotencyKey)
      .eq('establishment_id', establishment.id)
      .maybeSingle();
    if (existingKeyError) throw existingKeyError;
    if (existingKey?.order_id) return alreadyReceived(existingKey.order_id);

    if (!order) return reply(400, { ok: false, error: 'Pedido não recebido. Tente novamente.' });

    // Todo pedido precisa vir com os ids do cardápio (site_items). Preço e produto
    // do PDV são conferidos e recalculados aqui, nunca aceitos do navegador.
    const incoming: unknown[] = Array.isArray(order.items) ? order.items : [];
    if (incoming.length === 0 || !isSitePricedOrder(incoming)) {
      return new Response(JSON.stringify({
        ok: false,
        error: incoming.length === 0
          ? 'Pedido sem itens.'
          : 'O site está desatualizado. Atualize a página (F5) e monte o carrinho de novo.',
        code: 'site_catalog_mismatch',
      }), {
        status: incoming.length === 0 ? 400 : 409,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }
    const { data: estRow } = await supabase
      .from('establishments')
      .select('site_unit_slug')
      .eq('id', establishment.id)
      .maybeSingle();
    const { data: catalog, error: catalogError } = estRow?.site_unit_slug
      ? await supabase.rpc('get_site_catalog', { p_unit_slug: estRow.site_unit_slug })
      : { data: null, error: null };

    if (catalogError || !catalog) {
      console.error('get_site_catalog falhou para', establishment.id, catalogError);
      return new Response(JSON.stringify({
        ok: false,
        error: 'Sistema de pedidos temporariamente indisponível. Você pode enviar pelo WhatsApp da unidade.',
      }), {
        status: 503,
        headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
      });
    }

    const read = readSiteOrder(order);
    if (!read.ok) return reply(400, { ok: false, error: read.error });
    const fields = read.fields;

    const result = priceSiteOrder(
      catalog as SiteCatalog,
      incoming as never[],
      order.totals ?? {},
      fields.order_type,
    );
    if (!result.ok) {
      console.warn('Pedido do site recusado na conferência:', result.error);
      return reply(409, { ok: false, error: result.error, code: 'site_catalog_mismatch' });
    }

    // Reserva a chave ANTES de gravar: duas tentativas ao mesmo tempo não viram dois pedidos.
    const keyRow = { key: idempotencyKey, establishment_id: establishment.id };
    if (existingKey) {
      const { data: saved } = await supabase
        .from('orders')
        .select('id, order_items(id)')
        .eq('establishment_id', establishment.id)
        .eq('external_id', idempotencyKey)
        .maybeSingle();
      if (saved?.order_items?.length) return alreadyReceived(saved.id);
      const age = Date.now() - new Date(existingKey.created_at).getTime();
      if (age < STALE_RESERVATION_MS) return reply(503, { ok: false, error: STILL_SENDING });
      // Reserva de um envio que morreu no meio: descarta e recomeça.
      if (saved) await supabase.from('orders').delete().eq('id', saved.id);
      await supabase.from('idempotency_keys').delete().match(keyRow).is('order_id', null);
    }
    const { error: reserveError } = await supabase.from('idempotency_keys').insert(keyRow);
    if (reserveError) {
      // 23505 = outra tentativa do mesmo envio reservou primeiro.
      if (reserveError.code === '23505') return reply(503, { ok: false, error: STILL_SENDING });
      throw reserveError;
    }

    let orderId: string | null = null;
    try {
      const { data: generatedNumber, error: numberError } = await supabase.rpc('get_next_order_number', {
        p_establishment_id: establishment.id,
      });
      if (numberError || !generatedNumber) {
        console.warn('Número sequencial indisponível, usando WEB-:', numberError);
      }

      const { data: newOrder, error: orderError } = await supabase
        .from('orders')
        .insert({
          ...fields,
          establishment_id: establishment.id,
          order_number: generatedNumber || `WEB-${Date.now()}`,
          delivery_type: fields.order_type,
          subtotal: result.subtotal,
          delivery_fee: result.delivery_fee,
          discount_amount: 0,
          total_amount: Math.round((result.subtotal + result.delivery_fee) * 100) / 100,
          status: 'pending',
          payment_status: 'pending', // Confirmado pelo estabelecimento na página Pedidos (Pendentes)
          source_domain: source_domain || null,
          external_id: idempotencyKey,
          channel: 'online',
          origin: 'site',
          site_category_quantities: countSiteCategories(catalog as SiteCatalog, incoming),
        })
        .select('id')
        .single();
      if (orderError) throw orderError;
      orderId = newOrder.id as string;

      const { error: itemsError } = await supabase
        .from('order_items')
        .insert(buildSiteOrderItems(incoming, result.items).map((row) => ({ ...row, order_id: orderId })));
      if (itemsError) throw itemsError;
    } catch (saveError) {
      // Pedido pela metade não fica no sistema: desfaz e o site tenta de novo.
      console.error('Erro ao gravar pedido do site:', saveError);
      if (orderId) await supabase.from('orders').delete().eq('id', orderId);
      await supabase.from('idempotency_keys').delete().match(keyRow);
      return reply(500, { ok: false, error: 'Não foi possível registrar o pedido. Tente novamente.' });
    }

    const { error: keyError } = await supabase
      .from('idempotency_keys')
      .update({ order_id: orderId })
      .match(keyRow);
    if (keyError) console.error('Erro ao concluir a chave do envio:', keyError);

    // Estoque nunca impede o pedido.
    try {
      const { data: stock, error: stockError } = await supabase.rpc('apply_stock_deduction_for_order', {
        p_establishment_id: establishment.id,
        p_order_id: orderId,
      });
      if (stockError) console.error('Erro ao abater estoque:', stockError);
      else if (stock && !stock.success) console.warn('Avisos no abatimento de estoque:', stock.errors);
    } catch (stockError) {
      console.error('Erro ao abater estoque:', stockError);
    }

    return reply(200, {
      ok: true,
      order_id: orderId,
      print_queued: true,
      establishment_id: establishment.id,
      site_unit_slug: siteUnitSlug || null,
    });

  } catch (error: any) {
    console.error('Error in online-order-intake function:', error);
    return new Response(JSON.stringify({
      ok: false,
      error: error?.message || 'Erro interno do servidor',
    }), {
      status: 500,
      headers: { ...corsHeadersFor(req), 'Content-Type': 'application/json' },
    });
  }
});
