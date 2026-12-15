// Testes de como o pedido do site vira pedido no sistema.
// Rodar: node --test scripts/site-catalog/test-site-order.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSiteOrderItems, formatChangeFor, readSiteOrder } from '../../supabase/functions/online-order-intake/site-order.ts';

const base = { customer: { name: ' Ana  Souza ', phone: '(61) 99999-0000' }, payment: { method: 'pix' } };
const read = (meta, extra = {}) => readSiteOrder({ ...base, ...extra, meta });

test('observação geral chega como o cliente escreveu', () => {
  const r = read({ orderType: 'pickup', generalNotes: 'alergia a amendoim\n\nembalar pra levar' });
  assert.equal(r.fields.notes, 'Instruções do Pedido: alergia a amendoim\nembalar pra levar');
  assert.equal(r.fields.customer_name, 'Ana Souza');
});

test('entrega em dinheiro guarda endereço, complemento, troco e observação', () => {
  const r = read(
    { orderType: 'delivery', address: 'Q5 L2', complement: 'portão azul', changeFor: '50', generalNotes: 'sem sal' },
    { payment: { method: 'cash' } },
  );
  assert.equal(r.fields.order_type, 'delivery');
  assert.equal(
    r.fields.notes,
    'Endereço: Q5 L2\nComplemento: portão azul\n\nTroco para: R$ 50,00\n\nInstruções do Pedido: sem sal',
  );
});

test('sem observação, notes fica vazio', () => assert.equal(read({ orderType: 'pickup' }).fields.notes, null));

test('recusa pedido sem tipo e entrega sem endereço', () => {
  assert.equal(read({}).ok, false);
  assert.equal(read({ orderType: 'delivery', address: ' ' }).ok, false);
});

test('troco', () => {
  assert.equal(formatChangeFor('50'), 'R$ 50,00');
  assert.equal(formatChangeFor('R$ 1.000,50'), 'R$ 1000,50');
  assert.equal(formatChangeFor('não precisa'), 'não precisa');
  assert.equal(formatChangeFor('0'), '');
});

test('porção vai para o nome; texto do cliente não é interpretado', () => {
  const [row] = buildSiteOrderItems(
    [{ name: 'Batata', qty: 2, obs: 'Opção: M\nObs: Opção: a mais crocante' }],
    [{ index: 0, unit_price: 12, product_id: 'p' }],
  );
  assert.equal(row.customizations.site_item_name, 'Batata - M');
  assert.equal(row.notes, 'Obs: Opção: a mais crocante');
  assert.equal(row.total_price, 24);
});
