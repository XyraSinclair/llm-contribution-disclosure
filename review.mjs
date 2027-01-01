import { summarizeReview, reviewBand } from './coverage.mjs';

class ReviewError extends Error {}
const normalize = text => text.replace(/\r\n?/g, '\n');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

async function sha256(text) {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
}

function counts(states) {
  const { total, read, endorsed, gap } = summarizeReview(states);
  return { total, read, endorsed, gap, band: reviewBand(total, read, endorsed),
    unit: total === 1 ? 'paragraph' : 'paragraphs' };
}

function today() {
  const now = new Date();
  return new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function validate(read, reviewer, date) {
  if (!read) {
    if (reviewer !== '' || date !== '') throw new ReviewError('Leave the name and date blank when no paragraphs are marked as read.');
    return;
  }
  if (!reviewer.trim() || !date) throw new ReviewError('Add your name and the date you reviewed this draft.');
  if (reviewer !== reviewer.trim() || /[\p{C}\p{Z}]/u.test(reviewer.replaceAll(' ', '')) ||
      /https?:\/\/|www\.|no +human +review +recorded|\b(?:read|endorsed) +\d/i.test(reviewer)) {
    throw new ReviewError('Enter your name without a link, a review claim or extra spaces at either end.');
  }
  const day = new Date(`${date}T00:00:00Z`);
  if (!/^\d{4}-\d\d-\d\d$/.test(date) || date.startsWith('0000') || !Number.isFinite(+day) ||
      day.toISOString().slice(0, 10) !== date || date > today()) {
    throw new ReviewError('Enter the date you reviewed this draft. It can’t be later than today.');
  }
}

// Keep the source edition separate from the paragraph list. The CLI hashes even
// the blank lines between paragraphs and literal examples of digest attributes.
export async function openDraft(file) {
  if (!/\.txt$/i.test(file.name)) throw new ReviewError('Choose a plain text file ending in .txt.');
  if (file.size > 5_000_000) throw new ReviewError('Choose a file no larger than 5 MB.');
  const bytes = await file.arrayBuffer();
  let text;
  try {
    // Preserve a leading U+FEFF, just like UTF-8 text read on stdin.
    text = normalize(new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes));
  } catch {
    throw new ReviewError('Save the draft as UTF-8 plain text and choose the file again.');
  }
  if (text.includes('\0')) throw new ReviewError('Save the draft as UTF-8 plain text and choose the file again.');
  const paragraphs = [];
  let start = true;
  for (const line of text.split('\n')) {
    // Match Python str.strip() for blank lines only. Keep all other whitespace.
    if (/^[\p{White_Space}\u001c-\u001f]*$/u.test(line)) start = true;
    else if (start) {
      if (paragraphs.length >= 5000) throw new ReviewError('Choose a draft with at most 5,000 paragraphs.');
      paragraphs.push(line);
      start = false;
    } else paragraphs[paragraphs.length - 1] += `\n${line}`;
  }
  if (!paragraphs.length || !text.trim()) throw new ReviewError('Choose a draft with at least one paragraph.');
  const draft_sha256 = await sha256(text);
  return {
    paragraphs: Object.freeze(paragraphs),
    review(states, reviewer, date) {
      if (states.length !== paragraphs.length) throw new ReviewError('Choose the draft again to review every paragraph.');
      const summary = counts(states);
      validate(summary.read, reviewer, date);
      const form = { draft_sha256, reviewer, date, paragraphs: paragraphs.map((text, i) => ({ text, state: states[i] })) };
      return { form, report: css => reportHTML(text, summary, reviewer, date, css) };
    },
  };
}

async function reportHTML(text, { total, read, endorsed, gap, band, unit }, reviewer, date, css) {
  if (!css.includes('--llm-hatch') || /<\/style|@import|url\s*\(/i.test(css)) {
    throw new ReviewError('The disclosure stylesheet can’t be embedded. Download the review JSON instead.');
  }
  const by = escape(reviewer);
  const detail = read ? `${by} read ${read} of ${total} ${unit} and endorsed ${endorsed}` :
    `No human review recorded · 0 of ${total} ${unit} read, 0 endorsed`;
  const record = read ? ` data-review="coverage" data-review-unit="${unit}" data-review-total="${total}"` +
    ` data-review-read="${read}" data-review-endorsed="${endorsed}" style="--llm-review-gap: ${gap.toFixed(6)}px"` +
    ` data-review-by="${by}" data-review-on="${date}"` : '';
  const body = escape(text);
  const render = hash => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI-written report</title><style>
${normalize(css)}body { margin: 0 auto; padding: 2rem 5%; max-width: 68ch; color-scheme: light dark; color: CanvasText; background-color: Canvas; font: 1.2rem/1.55 Georgia,serif; }
main { padding: 1rem; white-space: pre-wrap; overflow-wrap: anywhere }
header { font: 0.9rem/1.6 system-ui; margin-bottom: 1.5rem }
</style><body><main data-origin="ai" data-review-band="${band}"${record}${read ? ` data-review-sha256="${hash}"` : ''}><header data-llm-credit>AI-written report · ${detail} · Review band ${band}/15</header>${body}</main>
<footer data-llm-disclosure>
    <a href="https://github.com/XyraSinclair/llm-contribution-disclosure">LLM disclosure</a>
    <span>Stripes mark work by a language model. Wider gaps mean more of it was read or endorsed.</span>
  </footer>
</body></html>
`;
  // review_digest.py omits quoted slots everywhere, including CSS selectors.
  const html = render('');
  if (!read) return html;
  return render(await sha256(html.replace(/(\bdata-review-sha256\s*=\s*["'])[a-f0-9]{64}(?=["'])/gi, '$1')));
}

async function stylesheet() {
  const response = await fetch(new URL('./llm-disclosure.css', import.meta.url), {
    mode: 'same-origin', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'force-cache',
  });
  if (!response.ok) throw new ReviewError('Couldn’t load llm-disclosure.css. Try again or download the review JSON.');
  return response.text();
}

function download(name, type, content) {
  const link = document.createElement('a');
  link.download = name;
  link.href = URL.createObjectURL(new Blob([content], { type }));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 30000);
}

function editor() {
  const get = id => document.getElementById(id);
  const section = get('review'), work = get('review-work'), file = get('draft-file');
  const list = get('paragraphs'), result = get('review-summary'), error = get('review-error');
  const reviewer = get('reviewer'), date = get('review-date');
  const credit = document.createElement('small');
  credit.dataset.llmCredit = '';
  list.before(credit);
  let revision = 0, draft, states;

  function changed() {
    revision++;
    error.textContent = '';
  }
  function update() {
    const { total, read, endorsed, gap, band, unit } = counts(states);
    credit.textContent = read ? 'AI-written draft · Review in progress' : 'AI-written draft · No human review recorded';
    reviewer.required = date.required = read > 0;
    result.style.setProperty('--sample-gap', `${gap}px`);
    result.textContent = `${read} of ${total} ${unit} read · ${endorsed} endorsed · Band ${band}/15 · ${gap.toFixed(2)} px apart`;
  }
  function paragraph(text, i) {
    const row = document.createElement('div'), p = document.createElement('p');
    const label = document.createElement('label'), choice = document.createElement('select');
    row.className = 'review-unit';
    p.dataset.origin = 'ai';
    p.textContent = text;
    choice.autocomplete = 'off';
    choice.append(new Option('No review', 'none'), new Option('Read in full', 'read'), new Option('Endorsed', 'endorsed'));
    choice.onchange = () => {
      changed();
      states[i] = choice.value;
      update();
    };
    label.append(`Paragraph ${i + 1}`, choice);
    row.append(p, label);
    return row;
  }

  file.onchange = async () => {
    changed();
    const current = revision;
    draft = states = null;
    work.hidden = true;
    list.replaceChildren();
    result.textContent = reviewer.value = date.value = '';
    if (!file.files.length) return;
    try {
      const next = await openDraft(file.files[0]);
      if (current !== revision) return;
      draft = next;
      states = draft.paragraphs.map(() => 'none');
      list.replaceChildren(...draft.paragraphs.map(paragraph));
      date.max = today();
      update();
      work.hidden = false;
    } catch (e) {
      if (current === revision) error.textContent = e instanceof ReviewError ? e.message : 'Couldn’t read the draft. Choose the file again.';
    }
  };
  reviewer.oninput = date.oninput = changed;
  async function save(html) {
    if (!draft) return;
    const current = revision;
    error.textContent = '';
    try {
      const record = draft.review(states, reviewer.value, date.value);
      if (!html) return download('review.json', 'application/json', JSON.stringify(record.form, null, 2) + '\n');
      const report = await record.report(await stylesheet());
      if (current === revision) download('report.html', 'text/html;charset=utf-8', report);
    } catch (e) {
      if (current === revision) error.textContent = e instanceof ReviewError ? e.message :
        html ? 'Couldn’t create the report. Try again or download the review JSON.' : 'Couldn’t download the review JSON. Try again.';
    }
  }
  get('save-report').onclick = () => save(true);
  get('save-form').onclick = () => save(false);
  file.value = reviewer.value = date.value = '';
  if (!globalThis.crypto?.subtle) {
    file.disabled = true;
    error.textContent = 'Open this page over HTTPS or on localhost to create a review.';
  }
  section.hidden = get('review-link').hidden = false;
  if (location.hash === '#review') section.scrollIntoView();
}

if (typeof document !== 'undefined') editor();
