import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { openDraft } from './review.mjs';

globalThis.crypto ??= webcrypto;
const css = readFileSync(new URL('llm-disclosure.css', import.meta.url), 'utf8');
const sha256 = text => createHash('sha256').update(text).digest('hex');
const load = text => openDraft(new File([text], 'draft.txt'));

test('the form binds the whole normalized draft; the report binds the escaped HTML edition', async () => {
  const first = `Café <script>\nLiteral data-review-sha256="${'a'.repeat(64)}"`;
  const text = `\n${first}\n \t\n  Second.\n\n  Second.\n`;
  const draft = await load(text.replaceAll('\n', '\r\n'));
  const reviewer = 'Test & "</header><script>"', date = '2024-02-29';
  const record = draft.review(['read', 'none', 'endorsed'], reviewer, date);
  assert.deepEqual(record.form, { draft_sha256: sha256(text), reviewer, date, paragraphs: [
    { text: first, state: 'read' }, { text: '  Second.', state: 'none' }, { text: '  Second.', state: 'endorsed' },
  ] });
  const html = await record.report(css);
  assert(html.includes(css));
  assert.doesNotMatch(html, /<script|<link|<img/i);
  assert.match(html, /data-origin="ai" data-review-band="8" data-review="coverage"/);
  assert.match(html, /data-review-total="3" data-review-read="2" data-review-endorsed="1"/);
  assert.match(html, /style="--llm-review-gap: 10\.285714px"/);
  assert.match(html, /Test &amp; &quot;&lt;\/header&gt;&lt;script&gt;&quot; read 2 of 3 paragraphs and endorsed 1/);
  assert.match(html, /<footer data-llm-disclosure>/);
  const edition = html.replaceAll(/data-review-sha256="[a-f0-9]{64}"/g, 'data-review-sha256=""');
  assert(html.includes(`data-review-sha256="${sha256(edition)}"`));
});

test('no marks produce neither review metadata nor a cached gap', async () => {
  const draft = await load('Only paragraph.');
  const report = await draft.review(['none'], '', '').report(css);
  const body = report.split('<body>')[1];
  assert.match(body, /data-review-band="0"/);
  assert.match(body, /AI-written report · No human review recorded · 0 of 1 paragraph read, 0 endorsed/);
  assert.doesNotMatch(body, /data-review(?:=|-(?!band))|--llm-review-gap/);
  assert.throws(() => draft.review(['none'], 'Test fixture', '2024-02-29'));
});

test('reject malformed files, missing actions, misleading names and impossible dates', async () => {
  for (const data of [new Uint8Array([0xff]), ' \n', 'bad\0text', 'a\n\n'.repeat(5001)]) await assert.rejects(load(data));
  const draft = await load('One.');
  for (const states of [[], ['read', 'none'], ['maybe']]) assert.throws(() => draft.review(states, 'Test fixture', '2024-02-29'));
  for (const name of ['', ' ', 'https://example.org', 'No human review recorded']) {
    assert.throws(() => draft.review(['read'], name, '2024-02-29'));
  }
  for (const day of ['', '2024-02-30', '9999-01-01']) assert.throws(() => draft.review(['endorsed'], 'Test fixture', day));
});
