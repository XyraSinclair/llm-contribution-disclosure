# LLM Contribution Disclosure

**[Review a draft](https://xyrasinclair.github.io/llm-contribution-disclosure/#review)** · [Try the density spectrum](https://xyrasinclair.github.io/llm-contribution-disclosure/#spectrum) · [Starter HTML](template.html) · [CSS](llm-disclosure.css) · [JSON Schema](disclosure.schema.json) · [Test vectors](coverage-vectors.json) · [MIT](LICENSE)

Put **AI** in the bottom corner of a page. Tap it to see what a model wrote and how much a person read or endorsed. The credit lives there, not in the middle of the paragraph.

This is an open HTML and CSS pattern. No accounts, scripts, fonts or external assets required. The optional review editor and simulator use JavaScript.

![The small AI mark at rest and expanded to show what AI wrote and the three review states.](preview.png)

## Review a draft

[Choose a `.txt` file written entirely by AI](https://xyrasinclair.github.io/llm-contribution-disclosure/#review) in your browser. The text stays on your device. Use UTF-8, up to 5 MB and 5,000 paragraphs. Blank lines separate paragraphs. For mixed authorship, use the passage markup below instead.

Every paragraph starts with no review. Mark the ones you **read in full** and the ones you also **endorse**. Add your name and the review date only if you read at least one paragraph. Changing files or reloading clears your selections.

Download **HTML** to share your draft and the overall counts. Readers can see how many paragraphs you endorsed, not which ones. The **JSON review form** is your private record of each choice, not a [public disclosure record](#json-and-other-media). Both files include your text. Neither download publishes it. Keep the original `.txt` with the form: blank lines matter, and the form alone can’t reconstruct them. The browser doesn’t reopen saved forms. You don’t need to install anything to make either download.

The [simulation](https://xyrasinclair.github.io/llm-contribution-disclosure/#spectrum) is separate. Choosing a band there never records a review.

## Start with one passage

Choose **Download snippet** on the [demo page](https://xyrasinclair.github.io/llm-contribution-disclosure/) for one file with the CSS and footer. Or copy [llm-disclosure.css](llm-disclosure.css) and [template.html](template.html) into the same folder. For an existing site, load the styles once and put the footer at the end. Change `data-llm-credit` to describe this page. A minimal version:

```html
<link rel="stylesheet" href="llm-disclosure.css">

<p data-origin="ai" data-llm-prose="draft">…</p>

<footer data-llm-disclosure>
  <details>
    <summary aria-label="AI writing and review">AI</summary>
    <div data-llm-panel>
      <p data-llm-credit>AI wrote the commentary. No human review recorded.</p>
      <dl>
        <dt>None</dt><dd>No review on file</dd>
        <dt>Read</dt><dd>Someone read it in full</dd>
        <dt>Endorsed</dt><dd>They stand behind it</dd>
      </dl>
    </div>
  </details>
</footer>
```

The disc is CSS. With styles off, the word **AI** still opens the credit. Use Enter or Space on the focused mark, click or tap to toggle, or hover to preview in browsers with `::details-content`. In a footer you already have, use a `div` instead of nesting footers.

### Which passages need ink?

Leave names, headings, navigation, buttons and routine short copy alone. For substantial unfinished prose, put a four-pixel pencil mark in the margin. Keep it off the letters themselves. A short recommendation that could change someone’s decision may deserve a mark too.

| The author’s note | Text on the page | Treatment |
| --- | --- | --- |
| “We may open Friday.” | “We may open Friday.” | Original. No AI mark. |
| Same note | “Friday is a possible opening date.” | Faithful restatement. Use lighter ink: `data-llm-prose="grounded"`. |
| Same note | “We open Friday.” | A new promise. Correct it. Until then, keep `data-llm-prose="draft"`. |

Start at draft strength. In each editing pass, compare meaning against the author’s words and check claims against sources. Preserve uncertainty, conditions and scope. A close verbal match can hide a changed promise. Use lighter ink only where the comparison holds. Split a passage if the model added an inference, or keep the stronger cue. Revisit the comparison after edits. Keep private notes out of the page.

**Ink and spacing answer different questions.** Lighter ink is the publisher’s judgment about how closely a passage follows its source. Wider gaps reflect recorded human review. A model can help with the first. It cannot give itself the second.

## Protocol

This is a publisher’s declaration, not an AI detector, a truth score or a certification. The following rules define a contribution in any medium. HTML and JSON are two ways to carry it.

1. **Identify the work.** A record applies to one bounded contribution in one edition. Mark the smallest useful region the model made. If AI built the interface and a person wrote the letters it shows, credit the interface and leave the letters clear. If AI only suggested edits, say so. Don’t mark the whole document as model-written.
2. **Give the reader one way in.** The visible word **AI** opens the specific credit and review details. A shared panel may cover several clearly named contributions. “AI built the interface” does not credit the writing. A generic link to this protocol does not identify either. Include a scoped credit with anything exported separately.
3. **Keep originals clear.** Human writing, quotations, user input and source data stay outside the mark. Absence of a mark makes no claim about authorship. In HTML, use `data-origin="human"` or `data-origin="source"` on originals where needed.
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

The scale is continuous in the two shares. Never round a partial record up to a full one. Endorsing a draft does not change its origin.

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

`data-origin="ai"` records origin without painting anything. `data-llm-prose` opts a passage into the margin cue. Inside `data-llm-disclosure`, put the actual credit in `data-llm-credit`. For specific review records, set `data-llm-for` to the unique `id` of the corresponding passage. Keep separate credits in one panel. Omitted `data-review` or `none` means no record. Draft 0.1’s `read` and `endorsed` still describe actions on the **entire** marked region. Only `coverage` carries a unit, counts and cached gap.

The following is a **fictional test fixture**, intentionally invalid until a real review and an edition fingerprint exist:

```html
<section id="report" data-origin="ai" data-llm-prose="draft" data-review="coverage"
  data-review-unit="paragraphs" data-review-total="10"
  data-review-read="7" data-review-endorsed="2"
  data-review-by="Test fixture" data-review-on="2000-01-01"
  data-review-sha256="0000000000000000000000000000000000000000000000000000000000000000"
  style="--llm-review-gap: 10.000000px">
  <!-- The ten paragraphs belong here. -->
</section>

<!-- Inside the footer panel: -->
<p data-llm-credit data-llm-for="report">AI draft · Test fixture read 7 of 10 paragraphs and endorsed 2.</p>
```

Use plain ASCII decimal integers without signs or leading zeroes. Use a nonblank unit without surrounding spaces. For a review show the name, action and, for coverage, all three counts and the unit in the panel. Record the person in `data-review-by`, a real nonfuture `YYYY-MM-DD` date in `data-review-on`, and a lowercase SHA-256 edition fingerprint. No duplicate fields.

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

- Use fine parallel lines at 135° in the margin. Keep the unrounded spacing on hover and focus. The plain-text report applies the margin separately to paragraphs of at least 24 words or 120 non-space characters, excluding URLs. Separate a short title from the text with a blank line to keep its margin clear. The spacing reflects overall review counts, not which paragraphs someone read.
- Keep the credit reachable with styles and scripts disabled. Use `data-llm-pattern="off"` to suppress texture. The stylesheet drops the pattern in print, forced colors and increased contrast. Check print preview: if the browser can’t expand a closed `details` in print, open it before printing.
- [Shared test vectors](coverage-vectors.json) give expected gaps in CSS pixels. `null` means reject the input. Run `python3 -m unittest` and `node --test test_coverage.mjs test_review.mjs` from the project root. Both implementations run locally without packages or a network connection.
- Report implementation differences [on GitHub](https://github.com/XyraSinclair/llm-contribution-disclosure/issues) with a minimal, nonprivate example and the expected and observed result. A change to the meaning of a count or the density function needs a new protocol version and new vectors. Existing declarations keep their original meaning.

<details>
<summary>AI</summary>

Open draft 0.3. AI drafted this specification and built the examples. No human review recorded.

</details>
