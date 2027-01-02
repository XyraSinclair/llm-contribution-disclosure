import assert from 'node:assert/strict';
import { File } from 'node:buffer';
import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { embedHTML, openDraft } from './review.mjs';

globalThis.crypto ??= webcrypto;
const css = readFileSync(new URL('llm-disclosure.css', import.meta.url), 'utf8');
const sha256 = text => createHash('sha256').update(text).digest('hex');
const load = text => openDraft(new File([text], 'draft.txt'));

test('the standalone snippet carries the starter control, not a draft or a script', () => {
  const starter = readFileSync(new URL('template.html', import.meta.url), 'utf8');
  const footer = starter.match(/<footer data-llm-disclosure>[\s\S]*?<\/footer>/)[0];
  const snippet = embedHTML(css);
  assert.equal(snippet, `<style>\n${css}</style>\n${footer}\n`);
  assert.doesNotMatch(snippet, /<script|<link|<img|Ishmael/i);
  assert.throws(() => embedHTML(`${css}</style><script>`));
  assert.throws(() => embedHTML('@import "remote";' + css));
  for (const page of [starter, readFileSync(new URL('index.html', import.meta.url), 'utf8')]) {
    assert.equal(page.match(/<footer data-llm-disclosure>/g).length, 1);
    assert.doesNotMatch(page.split('<body>')[1].split('<footer')[0], /data-llm-credit/);
    assert.match(page, /<summary aria-label="AI writing and review">AI<\/summary>\s*<div data-llm-panel>\s*<p data-llm-credit>/);
  }
});

test('the report reserves marginal ink for substantial drafts, not a name or URL', async () => {
  for (const [sample, marked] of [['Scry', false], ['ab '.repeat(23), false], ['ab '.repeat(24), true],
    ['語'.repeat(120), true], ['https://example.org/' + 'x'.repeat(120), false]]) {
    const draft = await load(sample);
    const body = (await draft.review(['none'], '', '').report(css)).split('<body>')[1];
    assert.equal(body.includes('data-llm-prose="draft"'), marked);
    assert.doesNotMatch(body.split('</main>')[0], /data-llm-credit|No human review recorded/);
  }
});

test('report ink follows paragraphs, but private review choices stay in the form', async () => {
  const passage = 'ab '.repeat(11) + '<b>\n& ' + 'ab '.repeat(11);
  const draft = await load(`Scry\n \t\n${passage}\n\nTry again\n\n${passage}\n`);
  const exportWith = states => draft.review(states, 'Example reviewer', '2024-02-29').report(css);
  const html = await exportWith(['none', 'endorsed', 'none', 'read']);
  assert.equal(html, await exportWith(['none', 'read', 'none', 'endorsed']));
  const marked = `<p data-llm-prose="draft">${passage.replace('<b>', '&lt;b&gt;').replace('& ', '&amp; ')}</p>`;
  assert.equal(html.match(/<main [^>]*>([\s\S]*?)<\/main>/)[1], `Scry\n \t\n${marked}\n\nTry again\n\n${marked}\n`);
  assert.doesNotMatch(html, /<main [^>]*data-llm-prose/);
  assert.match(html, /read 2 of 4 paragraphs and endorsed 1/);
  assert.match(html, /The marks don’t identify which paragraphs were reviewed\./);
  assert.doesNotMatch(html.split('<body>')[1], /<dl>|Review band/);
  const menu = await load(Array(24).fill('Sources').join('\n\n'));
  const report = await menu.review(menu.paragraphs.map(() => 'none'), '', '').report(css);
  assert.doesNotMatch(report.split('<body>')[1], /data-llm-prose/);
});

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
  assert.match(html, /<main id="report"/);
  assert.match(html, /<div data-llm-panel>\s*<p data-llm-credit data-llm-for="report">/);
  assert.doesNotMatch(html.split('<body>')[1].split('</main>')[0], /data-llm-credit|Review band/);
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
