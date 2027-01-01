# LLM Contribution Disclosure

**[Review a draft](https://xyrasinclair.github.io/llm-contribution-disclosure/#review)** · [Try the density spectrum](https://xyrasinclair.github.io/llm-contribution-disclosure/#spectrum) · [Starter HTML](template.html) · [CSS](llm-disclosure.css) · [JSON Schema](disclosure.schema.json) · [Test vectors](coverage-vectors.json) · [MIT](LICENSE)

*Open draft 0.2.1. AI drafted this specification and built the examples. No human review recorded.*

Publishers use **stripes** to mark the parts they know AI made. The more of a draft someone reads or endorses, **the farther apart the stripes get**. A short credit gives the actual counts. The protocol doesn’t detect authorship, and unmarked text makes no claim about who wrote it.

![A continuous band of diagonal lines, from dense to sparse. The simulation shows a reviewer reading 70 out of 100 paragraphs and endorsing 20 of them.](preview.png)

## Review a draft

[Choose a `.txt` file written entirely by AI](https://xyrasinclair.github.io/llm-contribution-disclosure/#review) in your browser. The text stays on your device. Use UTF-8, up to 5 MB and 5,000 paragraphs. Blank lines separate paragraphs. For mixed authorship, use the passage markup below instead.

Every paragraph starts with no review. Mark the ones you **read in full** and the ones you also **endorse**. Add your name and the review date only if you read at least one paragraph. Changing files or reloading clears your selections.

Download **HTML** for readers or the **JSON review form** to keep each paragraph’s status. Both include your text. Neither publishes it. Keep the original `.txt` with the form: blank lines matter, and the form alone can’t reconstruct them. The form is a private editing record, not a [public disclosure record](#json-and-other-media). The browser doesn’t reopen saved forms. You don’t need to install anything to make either download.

The [simulation](https://xyrasinclair.github.io/llm-contribution-disclosure/#spectrum) is separate. Choosing a band there never records a review.

## Start with one passage

Copy [llm-disclosure.css](llm-disclosure.css) and [template.html](template.html) into the same folder. The disclosure works without JavaScript, fonts, accounts or network requests. The simulator and review form use JavaScript.

```html
<link rel="stylesheet" href="llm-disclosure.css">

<blockquote data-origin="source">Call me Ishmael.</blockquote>
<cite>Herman Melville, Moby-Dick, chapter 1 (1851)</cite>

<section data-origin="ai">
  <small data-llm-credit>AI interpretation · No human review recorded</small>
  <p>He tells us what to call him. He never quite says it’s his name.</p>
</section>

<footer data-llm-disclosure>
  <a href="https://github.com/XyraSinclair/llm-contribution-disclosure">LLM disclosure</a>
  <span>Stripes mark work by a language model. Wider gaps mean more of it was read or endorsed.</span>
</footer>
```

## Protocol

This is a publisher’s declaration, not an AI detector, a truth score or a certification. The following rules define a contribution in any medium. HTML and JSON are two ways to carry it.

1. **Identify the work.** A record applies to one bounded contribution in one edition. Mark the smallest useful region the model made. If AI built the interface and a person wrote the letters it shows, credit the interface and leave the letters clear. If AI only suggested edits, say so. Don’t mark the whole document as model-written.
2. **Keep a visible credit with the work.** Name the contribution in the reader’s language. “AI built the page” cannot credit AI-written copy. A shared credit may cover a clearly identified group. Repeat it with an excerpt or export, with its own scope. A legend, icon, hover state or metadata alone does not count.
3. **Keep originals clear.** Human writing, quotations, user input and source data stay outside the mark. Absence of a mark makes no claim about authorship. In HTML, use `data-origin="human"` or `data-origin="source"` on originals nested inside a marked region. Give them opaque paper.
4. **Record an action, not an impression.** Default to *no human review recorded*. A read means a named person read the entire unit on this version. An endorsement means that person also explicitly stands behind that unit. Neither implies a fact-check. Model review, publication, time spent or a previous version cannot grant credit. Obtain permission to identify a reviewer.

### Coverage

For a group, choose the unit **before** counting: for example paragraphs, captions, claims or answers. Keep it consistent, non-overlapping and identifiable in the edition. Use one reviewer and one version per record. Count every model-made unit, including the ones the reviewer never opened. A partially read unit does not count as read. Never add different people’s counts or count repeat readings twice. If actions differ by passage, prefer local records. A group average cannot tell readers which particular sentence was read.

| Field | Meaning |
| --- | --- |
| `unit` | Name of the counted unit, in the reader’s language. |
| `total` (T) | Number of model-made units in scope. |
| `read` (R) | Number read in full, **including** endorsed units. |
| `endorsed` (E) | Number explicitly endorsed out of those read. |

Counts are integers with `1 ≤ T ≤ 1,000,000,000` and `0 ≤ E ≤ R ≤ T`. Zero reads is a valid calculation but not a review claim. If you don’t know the denominator, don’t estimate it. Mark only the units for which you have records.

### Continuous density

Average **line frequencies**, not gaps. Across 24 CSS pixels measured perpendicular to the lines, an unreviewed unit contributes four lines, a read-only unit two and an endorsed unit one. This retains the original 6, 12 and 24px anchors. For any mixture:

```text
lines per 24 px = (4 × (T − R) + 2 × (R − E) + E) / T
gap in CSS px   = 24 × T / (4 × T − 2 × R − E)
```

The scale is continuous in the two shares. Never snap a partial record to a preset. A fully endorsed AI draft still has stripes. Clear paper is not the last step of review.

| Example | Gap |
| --- | ---: |
| No review recorded | 6 px |
| Read 3 of 7, endorsed 0 | 7.636364 px |
| Read 7 of 10, endorsed 2 | 10 px |
| Read 10 of 10, endorsed 0 | 12 px |
| Read 10 of 10, endorsed 5 | 16 px |
| Read 10 of 10, endorsed 10 | 24 px |

**Never decode a review from the pattern.** Reading all four paragraphs without endorsement gives the same 12px spacing as reading three and endorsing two. Show the actual counts. The weights are a drawing convention, not a measurement of care or quality.

### Sixteen review bands

Use the band to compare densities at a glance, including when a screen or printer can’t show the stripes. **0** means no review recorded. **15** means every unit was endorsed. Split the range between those endpoints into 14 equal intervals of line frequency. For any other record:

```text
band = 1 + floor(14 × (2 × R + E) / (3 × T))
```

Reading 7 of 10 paragraphs and endorsing 2 puts the draft in band 8, with lines 10 px apart. Endorsing one more of those same paragraphs still gives band 8, but the lines move to 10.43 px apart. The band never determines the spacing. Reading everything without endorsing anything gives band 10.

`data-review-band` is an optional decimal integer on the marked region, derived from exact counts. Omit it or recalculate it when a record changes. Never infer a review from the band. The 0.2 JSON record, counts and spacing formula are unchanged.

### HTML binding

`data-origin="ai"` marks the work. Put `data-llm-credit` on real text where the work begins. Include one small `data-llm-disclosure` key per page. It may link to your own explanation. Omitted `data-review` or `none` means no record. Draft 0.1’s `read` and `endorsed` still describe actions on the **entire** marked region. Only `coverage` carries a unit, counts and cached gap.

The following is a **fictional test fixture**, intentionally invalid until a real review and an edition fingerprint exist:

```html
<section data-origin="ai" data-review="coverage"
  data-review-unit="paragraphs" data-review-total="10"
  data-review-read="7" data-review-endorsed="2"
  data-review-by="Test fixture" data-review-on="2000-01-01"
  data-review-sha256="0000000000000000000000000000000000000000000000000000000000000000"
  style="--llm-review-gap: 10.000000px">
  <small data-llm-credit>AI draft · Test fixture read 7 of 10 paragraphs and endorsed 2.</small>
  <!-- The ten paragraphs belong here. -->
</section>
```

Use plain ASCII decimal integers without signs or leading zeroes. Use a nonblank unit without surrounding spaces. For a review show the name, action and, for coverage, all three counts and the unit in the local credit. Record the person in `data-review-by`, a real nonfuture `YYYY-MM-DD` date in `data-review-on`, and a lowercase SHA-256 edition fingerprint. No duplicate fields.

The inline `--llm-review-gap` is a **derived cache** so ordinary CSS can render fractional spacing without scripts or typed `attr()`. The portable HTML profile requires exactly one unsigned decimal `px` value within 0.000001px of the formula. Six decimal places suffice. Never hand-pick the gap. Where inline styles are prohibited, generate a stylesheet from the same record or use the text profile instead of claiming portable HTML conformance.

```sh
python3 review_digest.py --coverage 10 7 2     # 10.000000px; grants no review
python3 review_digest.py page.html             # compute the edition fingerprint
python3 review_digest.py --check page.html     # validate attributes before publishing
```

For static HTML, start with 64 zeroes in each fingerprint slot. Normalize CRLF and CR to LF. Before hashing the UTF-8 source, omit the 64 hexadecimal digits inside **every** quoted `data-review-sha256` slot. Match the raw source, including the zeroes in an embedded CSS selector, not just attributes in the DOM. Keep the quotes and all other text. See `SLOT` in the [reference algorithm](review_digest.py).

Fill only the review attributes for actions that actually occurred on that edition. Leave the fallback selector unchanged. Editing the draft invalidates its reviews. For dynamic content, bind each stable item at its source, not the changing feed around it.

**Fail closed.** Reject invalid, conflicting or stale records before publishing. If the work must still appear, remove the review metadata and cached gap, keep its AI attribution and show *no human review recorded*. Never refresh a hash to renew a review. CSS cannot check counts, consent or fingerprints. The reference checker checks static attributes, not the truth or visibility of the credit. A digest identifies bytes; it does not authenticate a person.

### JSON and other media

Attach one [JSON record](disclosure.schema.json) to the item it describes. Omit `review` when none is recorded:

```json
{"version":"0.2","origin":"ai","credit":"AI summary · No human review recorded"}
```

For a reviewed item, add `review` with `act`, `by`, `on` and `sha256`. A `coverage` act also requires `unit`, `total`, `read` and `endorsed`. The field names correspond to the HTML `data-review-*` suffixes; `act` corresponds to `data-review`. Bind the hash to the exact immutable item bytes shared by producer and consumer, excluding the separate record. Do not hash a reserialized object. Use the static HTML rule for that profile. Recheck the binding after conversion. Never transmit a density as a substitute for the counts.

Validate the schema, then check ordering, date and edition separately. [JavaScript reference](coverage.mjs): `recordGapPx(record, expectedSha256)` performs these additional checks. A consumer that cannot validate a version must not claim review. Preserve the attribution when another format cannot carry the pattern.

In plain text, speech, email or a printed excerpt, give the credit and counts in words. No particular language, typeface, color, website, registry or vendor is required.

### Rendering and conformance

- Draw fine parallel lines at 135° using the surrounding text color. Use the unrounded gap in layout. Analog media can scale all distances proportionally. Change contrast for the paper, not to suggest more review. The CSS default is 6.5% ink, 8% on hover. `--llm-strength: 5%` fixes a lighter mark. A focus or hover state must never alter spacing.
- Keep the credit readable with styles and scripts disabled. Use `data-llm-pattern="off"` to suppress texture. The stylesheet substitutes a plain rule in print, forced colors and increased contrast. Set `--llm-paper` and `--llm-ink` together for nested originals. A `background` shorthand can erase the hatch; use `background-color` or layer `var(--llm-hatch)` first.
- [Shared test vectors](coverage-vectors.json) give expected gaps in CSS pixels. `null` means reject the input. Run `python3 -m unittest` and `node --test test_coverage.mjs test_review.mjs` from the project root. Both implementations run locally without packages or a network connection.
- Report implementation differences [on GitHub](https://github.com/XyraSinclair/llm-contribution-disclosure/issues) with a minimal, nonprivate example and the expected and observed result. A change to the meaning of a count or the density function needs a new protocol version and new vectors. Existing declarations keep their original meaning.
