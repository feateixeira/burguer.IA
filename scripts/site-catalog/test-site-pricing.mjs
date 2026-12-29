// Testes da conferência de preço dos pedidos do site.
// Rodar: node --test scripts/site-catalog/test-site-pricing.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { priceSiteOrder, isSitePricedOrder } from '../../supabase/functions/online-order-intake/site-pricing.ts';

const catalog = {
  settings: {
    delivery_enabled: true, delivery_fee: 4, free_delivery: false, free_sauces: 2, extra_sauce_price: 2,
    combo: {
      refri: { label: 'Refri', price: 10, drink_type: 'refri-lata' },
      suco: { label: 'Suco', price: 16, drink_type: 'suco' },
    },
  },
  items: [
    {
      id: 'classico', kind: 'burger', name: 'Na Brasa Clássico', paused: false, premade_combo: false,
      allow_combo: true, allow_addons: true, drink_type: null,
      options: [
        { id: 'cl-s', name: 'Simples', product_id: 'pdv-cl-s', price: 15, paused: false },
        { id: 'cl-d', name: 'Duplo', product_id: 'pdv-cl-d', price: 23, paused: false },
        { id: 'cl-t', name: 'Triplo', product_id: 'pdv-cl-t', price: 30, paused: true },
      ],
    },
    {
      id: 'salada', kind: 'burger', name: 'Na Brasa Salada', paused: true, premade_combo: false,
      allow_combo: true, allow_addons: true, drink_type: null,
      options: [{ id: 'sa-s', name: 'Simples', product_id: 'pdv-sa-s', price: 16, paused: false }],
    },
    {
      id: 'baguete', kind: 'burger', name: 'Baguete na brasa', paused: false, premade_combo: false,
      allow_combo: false, allow_addons: true, drink_type: null,
      options: [{ id: 'bg-f', name: 'Frango cremoso', product_id: 'pdv-bg-f', price: 18, paused: false }],
    },
    {
      id: 'lata', kind: 'drink', name: 'Refrigerante Lata', paused: false, premade_combo: false,
      allow_combo: false, allow_addons: false, drink_type: 'refri-lata',
      options: [
        { id: 'coca', name: 'Coca-Cola lata', product_id: 'pdv-coca', price: 6, paused: false },
        { id: 'guar', name: 'Guaraná lata', product_id: 'pdv-guar', price: 6, paused: true },
      ],
    },
    {
      id: 'suco', kind: 'drink', name: 'Sucos', paused: false, premade_combo: false,
      allow_combo: false, allow_addons: false, drink_type: 'suco',
      options: [{ id: 'mor', name: 'Suco de Morango 500ml', product_id: 'pdv-mor', price: 12, paused: false }],
    },
    {
      id: 'batata-m', kind: 'side', name: 'Batata Frita Média', paused: false, premade_combo: false,
      allow_combo: false, allow_addons: false, drink_type: null,
      options: [{ id: 'bm-r', name: 'Recheada', product_id: 'pdv-bm-r', price: 22, paused: false }],
    },
  ],
  addons: [
    { id: 'bacon', name: 'Farofa de bacon', product_id: 'pdv-bacon', price: 4, paused: false },
    { id: 'molho', name: 'Molho', product_id: null, price: 3, paused: false },
    { id: 'ovo', name: 'Ovo', product_id: 'pdv-ovo', price: 4, paused: true },
  ],
};

const burger = (extra = {}) => ({
  name: 'Na Brasa Clássico - DUPLO', qty: 1, unit_price: 23,
  site_item_id: 'classico', site_option_id: 'cl-d', product_id: 'pdv-cl-d',
  addon_ids: [], sauce_count: 2, combo: null, ...extra,
});

test('pedido correto: usa preço e produto do banco', () => {
  const items = [
    burger({ qty: 2 }),
    { name: 'Batata Frita Média', qty: 1, unit_price: 22, site_item_id: 'batata-m', site_option_id: 'bm-r' },
  ];
  const r = priceSiteOrder(catalog, items, { subtotal: 68, delivery_fee: 4, discount: 0 }, 'delivery');
  assert.equal(r.ok, true);
  assert.equal(r.subtotal, 68);
  assert.equal(r.delivery_fee, 4);
  assert.deepEqual(r.items.map((i) => i.product_id), ['pdv-cl-d', 'pdv-bm-r']);
});

test('hambúrguer com adicionais, 3 molhos e combo refri', () => {
  // 23 + 4 (bacon) + 3 (molho) + 2 (1 molho extra) + 10 (combo) = 42
  const it = burger({ unit_price: 42, addon_ids: ['bacon', 'molho'], sauce_count: 3, combo: { kind: 'refri', drink_option_id: 'coca' } });
  const r = priceSiteOrder(catalog, [it], { subtotal: 42, delivery_fee: 0, discount: 0 }, 'pickup');
  assert.equal(r.ok, true);
  assert.equal(r.items[0].unit_price, 42);
});

test('molhos grátis por opção: só o Clássico Simples tem 1 grátis', () => {
  const c = { ...catalog, settings: { ...catalog.settings, free_sauces_by_option: { 'cl-s': 1 } } };
  const ok = (cat, option, sauces, price) => priceSiteOrder(
    cat, [burger({ site_option_id: option, sauce_count: sauces, unit_price: price })], { subtotal: price }, 'pickup',
  ).ok;
  assert.equal(ok(c, 'cl-s', 1, 15), true);
  assert.equal(ok(c, 'cl-s', 2, 17), true);
  assert.equal(ok(c, 'cl-s', 3, 19), true);
  assert.equal(ok(c, 'cl-s', 2, 15), false);
  assert.equal(ok(c, 'cl-d', 2, 23), true); // Duplo segue com 2 grátis
  assert.equal(ok(c, 'cl-d', 3, 25), true);
  assert.equal(ok(catalog, 'cl-s', 2, 15), true); // regra desligada: como antes
});

test('recusa preço adulterado pelo navegador', () => {
  const r = priceSiteOrder(catalog, [burger({ unit_price: 1 })], { subtotal: 1, delivery_fee: 0 }, 'pickup');
  assert.equal(r.ok, false);
  assert.match(r.error, /preços do cardápio foram atualizados/);
});

test('recusa subtotal diferente da soma dos itens', () => {
  const r = priceSiteOrder(catalog, [burger()], { subtotal: 10, delivery_fee: 0 }, 'pickup');
  assert.equal(r.ok, false);
});

test('recusa item pausado e opção pausada', () => {
  const paused = { name: 'Salada', qty: 1, unit_price: 16, site_item_id: 'salada', site_option_id: 'sa-s' };
  assert.match(priceSiteOrder(catalog, [paused], { subtotal: 16 }, 'pickup').error, /indisponível/);
  const triplo = burger({ site_option_id: 'cl-t', unit_price: 30 });
  assert.match(priceSiteOrder(catalog, [triplo], { subtotal: 30 }, 'pickup').error, /Triplo" está indisponível/);
});

test('recusa adicional pausado e bebida do combo pausada', () => {
  const ovo = burger({ addon_ids: ['ovo'], unit_price: 27 });
  assert.match(priceSiteOrder(catalog, [ovo], { subtotal: 27 }, 'pickup').error, /Ovo/);
  const guar = burger({ combo: { kind: 'refri', drink_option_id: 'guar' }, unit_price: 33 });
  assert.match(priceSiteOrder(catalog, [guar], { subtotal: 33 }, 'pickup').error, /bebida escolhida/);
});

test('recusa combo em item que não aceita combo (baguete)', () => {
  const bg = {
    name: 'Baguete', qty: 1, unit_price: 28, site_item_id: 'baguete', site_option_id: 'bg-f',
    addon_ids: [], sauce_count: 0, combo: { kind: 'refri', drink_option_id: 'coca' },
  };
  assert.match(priceSiteOrder(catalog, [bg], { subtotal: 28 }, 'pickup').error, /Combo indisponível/);
});

test('taxa de entrega: confere valor, entrega grátis e entrega desligada', () => {
  assert.equal(priceSiteOrder(catalog, [burger()], { subtotal: 23, delivery_fee: 0 }, 'delivery').ok, false);
  const free = { ...catalog, settings: { ...catalog.settings, free_delivery: true } };
  assert.equal(priceSiteOrder(free, [burger()], { subtotal: 23, delivery_fee: 0 }, 'delivery').ok, true);
  const off = { ...catalog, settings: { ...catalog.settings, delivery_enabled: false } };
  assert.match(priceSiteOrder(off, [burger()], { subtotal: 23, delivery_fee: 4 }, 'delivery').error, /Entrega indisponível/);
});

test('recusa desconto (cupons ainda não existem)', () => {
  assert.match(priceSiteOrder(catalog, [burger()], { subtotal: 23, discount: 5 }, 'pickup').error, /Cupom/);
});

test('formato antigo não passa pela conferência nova', () => {
  assert.equal(isSitePricedOrder([{ name: 'X', sku: '1' }]), false);
  assert.equal(isSitePricedOrder([burger()]), true);
});

test('recusa opção sem produto do PDV ligado', () => {
  const semProduto = structuredClone(catalog);
  semProduto.items[0].options[1].product_id = null;
  assert.match(priceSiteOrder(semProduto, [burger()], { subtotal: 23 }, 'pickup').error, /indisponível/);
});

test('pedido sem itens no formato novo é recusado', () => {
  const r = priceSiteOrder(catalog, [{ name: 'X', sku: '1', qty: 1, unit_price: 10 }], { subtotal: 10 }, 'pickup');
  assert.equal(r.ok, false);
  assert.match(r.error, /formato antigo/);
});
