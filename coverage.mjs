// LLM Contribution Disclosure 0.2.1 · MIT. No DOM, requests or persistence.
// A renderer consumes a verified record. This calculation cannot grant review.
export function gapPx(total, read, endorsed) {
  if (![total, read, endorsed].every(Number.isInteger) || total < 1 || total > 1_000_000_000 ||
      endorsed < 0 || endorsed > read || read > total) {
    throw new RangeError('Expected integers: 0 ≤ endorsed ≤ read ≤ total, 1 ≤ total ≤ 10⁹');
  }
  const unread = total - read;
  const readOnly = read - endorsed;
  // Count lines per 24px before dividing so decimal ties render consistently.
  return 24 * total / (4 * unread + 2 * readOnly + endorsed);
}

// A reading aid, not a second way to specify the gap. Reserve the two
// endpoints: even 999,999,999 endorsements out of a billion isn't all.
export function reviewBand(total, read, endorsed) {
  gapPx(total, read, endorsed); // validate the same count domain
  if (!read) return 0;
  if (endorsed === total) return 15;
  return 1 + Math.floor(14 * (2 * read + endorsed) / (3 * total));
}

// One entry per unit of the same kind, reviewer and edition, in source order.
// Explicit 'none' matters: filtering out unreviewed units changes the result.
export function summarizeReview(units) {
  let total = 0, read = 0, endorsed = 0;
  for (const act of units) {
    if (act === 'endorsed') endorsed++;
    else if (act !== 'read' && act !== 'none') throw new TypeError('Unknown review act');
    if (act !== 'none') read++;
    total++;
  }
  return { total, read, endorsed, gap: gapPx(total, read, endorsed) };
}

// After schema validation, check what a schema alone cannot establish.
// expectedSha256 must come from the actual edition, not the review object.
export function recordGapPx(record, expectedSha256) {
  const review = record.review;
  if (review === undefined) return 6;
  if (!expectedSha256 || review.sha256 !== expectedSha256) {
    throw new Error('Missing or stale edition fingerprint');
  }
  const date = new Date(`${review.on}T00:00:00Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== review.on ||
      date.getTime() > Date.now()) throw new RangeError('Invalid or future review date');
  if (review.act === 'read') return 12;
  if (review.act === 'endorsed') return 24;
  if (review.act !== 'coverage' || !review.read) throw new TypeError('Invalid review');
  return gapPx(review.total, review.read, review.endorsed);
}
