import { gapPx, reviewBand } from './coverage.mjs';

const read = document.querySelector('#read');
const endorsed = document.querySelector('#endorsed');
const total = Number(read.max);
const result = document.querySelector('.result');
const pointer = document.querySelector('.pointer');
const bands = document.querySelector('#bands');

// Walk one possible path: read to the end, then endorse. More than
// one pair of counts can land in the same band, even at the same gap.
for (let i = 0; i <= 15; i++) {
  const weight = Math.round(3 * total * i / 15);
  const r = Math.min(total, Math.floor(weight / 2));
  const e = weight - 2 * r;
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = i;
  button.setAttribute('aria-label', `Band ${i}: try ${r} read, ${e} endorsed`);
  button.style.setProperty('--example-gap', `${gapPx(total, r, e)}px`);
  button.addEventListener('click', () => {
    read.value = r;
    endorsed.value = e;
    update();
  });
  bands.append(button);
}

function update({ target } = {}) {
  // This is an illustration only. Never put a review claim on the sample.
  if (read.valueAsNumber < endorsed.valueAsNumber) {
    if (target === endorsed) read.value = endorsed.value;
    else endorsed.value = read.value;
  }
  const r = read.valueAsNumber, e = endorsed.valueAsNumber;
  const gap = gapPx(total, r, e);
  const band = reviewBand(total, r, e);
  for (const button of bands.children) button.removeAttribute('aria-current');
  bands.children[band].setAttribute('aria-current', 'true');
  document.querySelector('#read-value').textContent = r;
  document.querySelector('#endorsed-value').textContent = e;
  document.querySelector('#counts').textContent = r === 0 ? 'No human review recorded.' :
    `Read ${r} of ${total} paragraphs. Endorsed ${e} of those ${r}.`;
  document.querySelector('#gap').textContent = `Band ${band}/15 · ${gap.toFixed(2)} px apart`;
  result.style.setProperty('--sample-gap', `${gap}px`);
  pointer.style.left = `${100 * (2 * r + e) / (3 * total)}%`;
}

// At the strip's midline, the perpendicular distance between strokes rises
// from 6px to 24px. Measure the strip so small screens keep the same pitch.
const svg = document.querySelector('.scale svg');
function draw() {
  const { width, height } = svg.getBoundingClientRect();
  if (!width || !height) return;
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
  let path = '';
  for (let x = -height / 2; x < width + height / 2;) {
    path += `M${(x - height / 2).toFixed(2)} ${height}l${height} -${height}`;
    const t = Math.max(0, Math.min(1, x / width));
    x += Math.SQRT2 * 6 / (1 - .75 * t);
  }
  document.querySelector('#ramp').setAttribute('d', path);
}

read.addEventListener('input', update);
endorsed.addEventListener('input', update);
document.querySelector('.controls').hidden = false;
document.querySelector('#examples').hidden = false;
update();
draw();
if ('ResizeObserver' in window) new ResizeObserver(draw).observe(svg);
