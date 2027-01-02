import { summarizeReview, reviewBand } from './coverage.mjs';

class ReviewError extends Error {}
const normalize = text => text.replace(/\r\n?/g, '\n');
const escape = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#x27;');

// A convenience for plain text, not an authorship test. Count only up to the cutoff.
function substantial(text) {
  text = text.replace(/(?:(?:\b[a-z][\w+.-]*:)?\/\/|\b(?:www\.|mailto:|tel:|data:|javascript:))\S+/gi, '');
  if (text.trim().split(/\s+/u, 24).length >= 24) return true;
  let width = 0;
  for (const c of text) if (/\S/u.test(c) && ++width === 120) return true;
  return false;
}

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
      return { form, report: css => reportHTML(text, paragraphs, summary, reviewer, date, css) };
    },
  };
}

function embeddedStyle(css) {
  if (!css.includes('--llm-hatch') || /<\/style|@import|url\s*\(/i.test(css)) {
    throw new ReviewError('The disclosure stylesheet can’t be embedded. Use the separate CSS file instead.');
  }
  return `<style>\n${normalize(css)}</style>`;
}

function footer(detail) {
  const credit = detail
    ? `<p data-llm-credit data-llm-for="report">AI-written report · ${detail}</p>`
    : '<p data-llm-credit>AI wrote the commentary. No human review recorded.</p>';
  return `<footer data-llm-disclosure>
    <details>
      <summary aria-label="AI writing and review">AI</summary>
      <div data-llm-panel>
        ${credit}${detail ? '' : `
        <dl>
          <dt>None</dt><dd>No review on file</dd>
          <dt>Read</dt><dd>Someone read it in full</dd>
          <dt>Endorsed</dt><dd>They stand behind it</dd>
        </dl>`}
        <a href="https://github.com/XyraSinclair/llm-contribution-disclosure">How the marks work</a>
      </div>
    </details>
  </footer>`;
}

export function embedHTML(css) {
  return `${embeddedStyle(css)}\n${footer()}\n`;
}

// The HTML shares totals, not the reviewer's paragraph choices. Keep separators
// verbatim and classify the original text before HTML escaping changes its length.
function reportBody(text, paragraphs) {
  if (paragraphs.length === 1) return escape(text);
  const parts = [];
  let cursor = 0;
  for (const paragraph of paragraphs) {
    const start = text.indexOf(paragraph, cursor);
    parts.push(escape(text.slice(cursor, start)));
    const value = escape(paragraph);
    parts.push(substantial(paragraph) ? `<p data-llm-prose="draft">${value}</p>` : value);
    cursor = start + paragraph.length;
  }
  return parts.join('') + escape(text.slice(cursor));
}

async function reportHTML(text, paragraphs, { total, read, endorsed, gap, band, unit }, reviewer, date, css) {
  const style = embeddedStyle(css);
  const by = escape(reviewer);
  const detail = read ? `${by} read ${read} of ${total} ${unit} and endorsed ${endorsed}` :
    `No human review recorded · 0 of ${total} ${unit} read, 0 endorsed`;
  const record = read ? ` data-review="coverage" data-review-unit="${unit}" data-review-total="${total}"` +
    ` data-review-read="${read}" data-review-endorsed="${endorsed}" style="--llm-review-gap: ${gap.toFixed(6)}px"` +
    ` data-review-by="${by}" data-review-on="${date}"` : '';
  const body = reportBody(text, paragraphs);
  const prose = total === 1 && substantial(paragraphs[0]) ? ' data-llm-prose="draft"' : '';
  const mixed = (read > 0 && read < total) || (endorsed > 0 && endorsed < total);
  const note = mixed && body.includes('<p data-llm-prose') ? '. The marks don’t identify which paragraphs were reviewed.' : '';
  const render = hash => `<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>AI-written report</title>${style}<style>
body { margin: 0 auto; padding: 2rem 5%; max-width: 68ch; color-scheme: light dark; color: CanvasText; background-color: Canvas; font: 1.2rem/1.55 Georgia,serif; }
main { white-space: pre-wrap; overflow-wrap: anywhere }
</style><body><main id="report" data-origin="ai" data-review-band="${band}"${record}${read ? ` data-review-sha256="${hash}"` : ''}${prose}>${body}</main>
${footer(detail + note)}
</body></html>
`;
  // review_digest.py omits quoted slots everywhere, including CSS selectors.
  const html = render('');
  if (!read) return html;
  return render(await sha256(html.replace(/(\bdata-review-sha256\s*=\s*["'])[a-f0-9]{64}(?=["'])/gi, '$1')));
}

async function stylesheet() {
  const response = await fetch(new URL('./llm-disclosure.css', import.meta.url), {
    mode: 'same-origin', redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-cache',
  });
  if (!response.ok) throw new ReviewError('Couldn’t load llm-disclosure.css. Try again or use the separate files.');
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
  let revision = 0, draft, states;

  function changed() {
    revision++;
    error.textContent = '';
  }
  function update() {
    const { total, read, endorsed, gap, band, unit } = counts(states);
    reviewer.required = date.required = read > 0;
    result.style.setProperty('--sample-gap', `${gap}px`);
    result.textContent = `${read} of ${total} ${unit} read · ${endorsed} endorsed · Band ${band}/15 · ${gap.toFixed(2)} px apart`;
  }
  function paragraph(text, i) {
    const row = document.createElement('div'), p = document.createElement('p');
    const label = document.createElement('label'), choice = document.createElement('select');
    row.className = 'review-unit';
    p.dataset.origin = 'ai';
    if (substantial(text)) p.dataset.llmProse = 'draft';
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
  const embed = get('save-embed');
  embed.hidden = false;
  embed.onclick = async () => {
    const failure = get('embed-error');
    failure.textContent = '';
    try {
      download('llm-disclosure.html', 'text/html;charset=utf-8', embedHTML(await stylesheet()));
    } catch {
      failure.textContent = 'Couldn’t create the snippet. Use the starter HTML and CSS files instead.';
    }
  };
  file.value = reviewer.value = date.value = '';
  if (!globalThis.crypto?.subtle) {
    file.disabled = true;
    error.textContent = 'Open this page over HTTPS or on localhost to create a review.';
  }
  section.hidden = get('review-link').hidden = false;
  if (location.hash === '#review') section.scrollIntoView();
}

if (typeof document !== 'undefined') editor();
