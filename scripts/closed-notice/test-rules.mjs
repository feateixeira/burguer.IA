// Testes do aviso automático fora do horário.
// Rodar: node --test scripts/closed-notice/test-rules.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({
  stdin: {
    contents: `export * from './src/features/orders/closed-notice/rules.ts'; export * from './src/utils/businessHours.ts';`,
    resolveDir: process.cwd(),
  },
  alias: { '@': './src' },
  bundle: true, format: 'esm', write: false,
});
const r = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

// Terça a sábado 18:00-23:00, sexta e sábado até 02:00. Domingo e segunda de folga.
const week = (over = {}) => ({
  timezone: 'America/Sao_Paulo',
  weekly: [0, 1, 2, 3, 4, 5, 6].map((d) => ({
    estab_id: 'e', day_of_week: d, enabled: d >= 2, intervals: [{ open: '18:00', close: d >= 5 ? '02:00' : '23:00' }],
  })),
  overrides: [],
  ...over,
});
const at = (s) => new Date(`${s}:00-03:00`); // 2026-12-15 é terça
const info = (s, h = week()) => r.closedInfo(at(s), h);

test('aberto, antes de abrir e depois de fechar', () => {
  assert.equal(info('2026-12-15T18:00'), null);
  assert.equal(info('2026-12-15T22:59'), null);
  assert.deepEqual(info('2026-12-15T10:00'), { kind: 'fora_horario', opening: 'hoje às 18:00' });
  assert.deepEqual(info('2026-12-15T23:00'), { kind: 'fora_horario', opening: 'amanhã às 18:00' });
});

test('turno que passa da meia-noite', () => {
  assert.equal(info('2026-12-19T01:30'), null); // turno de sexta
  assert.equal(info('2026-12-20T01:30'), null); // turno de sábado, domingo é folga
  assert.deepEqual(info('2026-12-20T02:00'), { kind: 'folga', opening: 'terça-feira às 18:00' });
});

test('folga da semana e exceções', () => {
  assert.deepEqual(info('2026-12-21T20:00'), { kind: 'folga', opening: 'amanhã às 18:00' });
  const natal = week({ overrides: [{ date: '2026-12-25', is_closed: true, intervals: null }] });
  assert.deepEqual(info('2026-12-25T22:30', natal), { kind: 'folga', opening: 'amanhã às 18:00' });
  const especial = week({ overrides: [{ date: '2026-12-21', is_closed: false, intervals: [{ open: '12:00', close: '15:00' }] }] });
  assert.equal(info('2026-12-21T13:00', especial), null);
  const ferias = week({ overrides: Array.from({ length: 9 }, (_, i) => ({ date: `2026-12-${15 + i}`, is_closed: true, intervals: null })) });
  assert.deepEqual(info('2026-12-15T19:00', ferias), { kind: 'folga', opening: 'dia 24/12 às 18:00' });
});

test('sem horário cadastrado não avisa; tudo desligado diz "em breve"', () => {
  assert.equal(info('2026-12-15T10:00', week({ weekly: [] })), null);
  const off = week({ weekly: week().weekly.map((w) => ({ ...w, enabled: false })) });
  assert.deepEqual(info('2026-12-15T10:00', off), { kind: 'folga', opening: 'em breve' });
});

test('respeita o fuso da loja', () => {
  const manaus = week({ timezone: 'America/Manaus' });
  assert.equal(info('2026-12-15T18:30', manaus).kind, 'fora_horario'); // 17:30 em Manaus
  assert.equal(info('2026-12-15T19:00', manaus), null);
});

const order = (o = {}) => ({
  id: 'a', order_number: '1', customer_phone: '(61) 99999-0001', status: 'pending', origin: 'site',
  created_at: at('2026-12-15T09:00').toISOString(), ...o,
});
const next = (orders, notices = [], since = at('2026-12-15T08:00').toISOString(), now = at('2026-12-15T09:05')) =>
  r.nextToNotify(orders, notices, week(), now, since)?.id ?? null;

test('só pedido do site, em aberto, com telefone e recebido com a loja fechada', () => {
  assert.equal(next([order()]), 'a');
  assert.equal(next([order({ status: 'preparing' })]), 'a');
  assert.equal(next([order({ origin: null, channel: 'counter' })]), null);
  assert.equal(next([order({ status: 'cancelled' })]), null);
  assert.equal(next([order({ customer_phone: null })]), null);
  const tarde = at('2026-12-15T23:10');
  assert.equal(next([order({ created_at: at('2026-12-15T22:50').toISOString() })], [], null, tarde), null);
});

test('não avisa pedido anterior a ligar nem com mais de 12 horas', () => {
  assert.equal(next([order()], [], at('2026-12-15T09:01').toISOString()), null);
  assert.equal(next([order({ created_at: at('2026-12-14T20:00').toISOString() })], [], null), null);
});

test('um aviso por pedido e por cliente, do mais antigo para o mais novo', () => {
  const b = order({ id: 'b', customer_phone: '5561988880002', created_at: at('2026-12-15T09:02').toISOString() });
  assert.equal(next([b, order()]), 'a');
  assert.equal(next([b, order()], [{ order_id: 'a', phone: '(61) 99999-0001' }]), 'b');
  assert.equal(next([order({ id: 'c' })], [{ order_id: 'a', phone: '+55 61 99999-0001' }]), null);
});

test('espera sorteada fica dentro da faixa', () => {
  for (const [pace, { min, max }] of Object.entries(r.PACES)) {
    const all = Array.from({ length: 500 }, () => r.randomDelayMs(pace));
    assert.ok(Math.min(...all) >= min * 1000 && Math.max(...all) <= max * 1000);
    assert.ok(new Set(all).size > 400);
  }
});
