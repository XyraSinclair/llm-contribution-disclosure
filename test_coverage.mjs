import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gapPx, recordGapPx, reviewBand, summarizeReview } from './coverage.mjs';

const vectors = JSON.parse(readFileSync(new URL('coverage-vectors.json', import.meta.url)));

test('0.2 conformance vectors', () => {
  for (const { total, read, endorsed, gap } of vectors) {
    if (gap === null) assert.throws(() => gapPx(total, read, endorsed), RangeError);
    else assert(Math.abs(gapPx(total, read, endorsed) - gap) <= 1e-6);
  }
});

test('count the whole edition, once per unit', () => {
  const acts = ['read', 'endorsed', 'none', 'read', 'read', 'endorsed', 'read', 'none', 'none', 'read'];
  const result = summarizeReview(acts);
  assert.deepEqual(result, { total: 10, read: 7, endorsed: 2, gap: 10 });
  assert.equal(summarizeReview([...acts, ...acts]).gap, result.gap);
  assert.throws(() => summarizeReview([]));
  assert.throws(() => summarizeReview(['skimmed']));
  assert.throws(() => summarizeReview(['read', , 'none']));
});

test('every additional act lowers line density; splitting the same units preserves it', () => {
  for (let read = 0; read <= 100; read++) {
    for (let endorsed = 0; endorsed <= read; endorsed++) {
      const gap = gapPx(100, read, endorsed);
      if (read < 100) assert(gapPx(100, read + 1, endorsed) > gap);
      if (endorsed < read) assert(gapPx(100, read, endorsed + 1) > gap);
      assert(Math.abs(gapPx(200, read * 2, endorsed * 2) - gap) < 1e-9);
    }
  }
  const combined = 1 / gapPx(16, 11, 4);
  const weighted = (7 / gapPx(7, 3, 0) + 9 / gapPx(9, 8, 4)) / 16;
  assert(Math.abs(combined - weighted) < 1e-9);
});

test('16 bands describe the continuum without rounding its endpoints or quantizing gaps', () => {
  const bands = new Set(), gaps = new Set();
  for (let r = 0; r <= 100; r++) {
    for (let e = 0; e <= r; e++) {
      const band = reviewBand(100, r, e);
      bands.add(band);
      gaps.add(gapPx(100, r, e));
      assert.equal(band === 0, r === 0);
      assert.equal(band === 15, e === 100);
      assert.equal(band, reviewBand(200, 2 * r, 2 * e));
      if (r < 100) assert(band <= reviewBand(100, r + 1, e));
      if (e < r) assert(band <= reviewBand(100, r, e + 1));
    }
  }
  assert.equal(bands.size, 16);
  assert.equal(gaps.size, 300);
  assert.equal(reviewBand(10, 7, 2), 8);
  assert.equal(reviewBand(1_000_000_000, 1, 0), 1);
  assert.equal(reviewBand(1_000_000_000, 1_000_000_000, 999_999_999), 14);
  assert.throws(() => reviewBand(0, 0, 0));
  assert.throws(() => reviewBand(10, 0, 1));
});

test('the JSON binding requires a matching edition, valid day and ordered counts', () => {
  const sha256 = 'a'.repeat(64);
  const draft = { version: '0.2', origin: 'ai', credit: 'AI summary' };
  const review = { act: 'coverage', by: 'Test fixture', on: '2000-01-01', sha256,
    total: 10, read: 7, endorsed: 2, unit: 'paragraphs' };
  assert.equal(recordGapPx(draft), 6);
  assert.equal(recordGapPx({ ...draft, review }, sha256), 10);
  assert.throws(() => recordGapPx({ ...draft, review }, 'b'.repeat(64)));
  for (const invalid of [{ endorsed: 9 }, { read: 0, endorsed: 0 }, { on: '2001-02-29' }, { on: '9999-01-01' }]) {
    assert.throws(() => recordGapPx({ ...draft, review: { ...review, ...invalid } }, sha256));
  }
});
