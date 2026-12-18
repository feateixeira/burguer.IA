// Rodar: node --test scripts/cash/test-currency.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const { outputFiles } = await build({ entryPoints: ['src/utils/currency.ts'], bundle: true, format: 'esm', write: false });
const { parseCurrency, currencyMask } = await import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'));

test('valores com milhar não perdem o resto (era 1.060,58 → 1,06)', () => {
  assert.equal(parseCurrency('1.060,58'), 1060.58);
  assert.equal(parseCurrency('12.345.678,90'), 12345678.9);
  assert.equal(parseCurrency('R$ 1.060,58'), 1060.58);
  assert.equal(parseCurrency(currencyMask('106058')), 1060.58);
});

test('formatos simples continuam iguais', () => {
  assert.equal(parseCurrency('905,35'), 905.35);
  assert.equal(parseCurrency('40.00'), 40);
  assert.equal(parseCurrency('12.5'), 12.5);
  assert.equal(parseCurrency('1.060'), 1060);
  assert.equal(parseCurrency(''), 0);
  assert.equal(parseCurrency('abc'), 0);
  assert.equal(parseCurrency(15.5), 15.5);
});
