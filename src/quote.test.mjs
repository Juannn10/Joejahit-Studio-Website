import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Box3, Mesh, Vector3 } from 'three';
import { products, whatsapp } from './catalog.ts';
import { makeGarment } from './studio-garments.ts';
import { localDate, quoteLimits, quotePrefill, quoteUrl, unsureCategory, validateQuote } from './quote.ts';

const categories = [...products.map(({ name }) => name), unsureCategory];
test('every procedural catalog model has a distinct 3D cut and a dyeable logo surface', () => {
  const models = products.flatMap(({ models }) => models.map(([slug]) => slug));
  assert.equal(new Set(models).size, 20);
  assert.ok(!models.includes('tactical') && !models.includes('2-in-1'));
  const cuts = new Set();
  for (const slug of models.filter((slug) => slug !== 'rompi')) {
    const { object, setColor } = makeGarment(slug);
    assert.equal(object.name, slug);
    const box = new Box3().setFromObject(object).getSize(new Vector3());
    assert.ok(box.x > 1.5 && box.y > 2 && box.z > .4, slug);
    cuts.add(box.toArray().map((size) => size.toFixed(3)).join(':'));
    const torso = object.children.find((mesh) => mesh instanceof Mesh && mesh.userData.logoSurface);
    assert.ok(torso, slug);
    setColor('#a8495f');
    assert.equal(torso.material.color.getHexString(), 'a8495f');
  }
  assert.equal(cuts.size, models.length - 1);
});

const today = '2026-12-01';
const quote = { category: 'Rompi', model: '', quantity: '24', city: 'Bandung', date: today, notes: 'Bordir & warna #navy' };

test('quote validates details and encodes a draft for the catalog contact', () => {
  assert.equal(localDate(new Date(2026, 11, 1, 23)), today);
  assert.equal(validateQuote(quote, categories, today), undefined);
  assert.equal(validateQuote({ ...quote, category: unsureCategory, date: '' }, categories, today), undefined);
  for (const [field, value] of [
    ['category', 'rompi'], ['quantity', '0'], ['quantity', '1.5'], ['quantity', '9007199254740993'],
    ['city', '  '], ['model', 'x'.repeat(81)], ['notes', 'x'.repeat(601)],
    ['date', '2026-11-30'], ['date', '2027-02-29'], ['date', '2027-2-01'],
  ]) {
    assert.equal(validateQuote({ ...quote, [field]: value }, categories, today)?.[0], field);
  }
  const draft = new URL(quoteUrl(whatsapp, quote));
  assert.equal(`${draft.origin}${draft.pathname}`, whatsapp);
  assert.deepEqual([...draft.searchParams.keys()], ['text']);
  assert.match(draft.searchParams.get('text'), /Catatan: Bordir & warna #navy$/);
});

test('catalog and Studio prefill stays bounded plain text', () => {
  const query = new URLSearchParams({ produk: 'Rompi', model: 'Rompi Custom', catatan: '<b>Studio</b> ' + 'x'.repeat(700) });
  const prefill = quotePrefill(query.toString(), categories);
  assert.equal(prefill.category, 'Rompi');
  assert.equal(prefill.model, 'Rompi Custom');
  assert.ok(prefill.notes.startsWith('<b>Studio</b>'));
  assert.equal(prefill.notes.length, quoteLimits.notes);
  assert.equal(quotePrefill('?produk=rompi', categories).category, '');
});
