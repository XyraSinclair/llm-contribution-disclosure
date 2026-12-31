# LLM Contribution Disclosure

Show readers which parts of a page a language model made. Put faint stripes behind those parts and a short credit beside them. Leave the original words clear.

[Try it on three backgrounds](https://xyrasinclair.github.io/llm-contribution-disclosure/) · [Starter HTML](template.html) · [Stylesheet](llm-disclosure.css) · [MIT license](LICENSE)

![Melville’s opening line on plain paper. An AI interpretation sits on fine diagonal stripes, with a small LLM disclosure badge and a one-line key below.](preview.png)

## Use it

Copy [llm-disclosure.css](llm-disclosure.css) and [template.html](template.html) into the same folder. Open `template.html` in a browser. Or add this to a page you already have:

```html
<!-- In the head -->
<link rel="stylesheet" href="llm-disclosure.css">

<!-- Where the words appear -->
<blockquote data-origin="source">Call me Ishmael.</blockquote>
<cite>Herman Melville, Moby-Dick, chapter 1 (1851)</cite>

<section data-origin="ai">
  <small data-llm-credit>AI interpretation · No human review recorded</small>
  <p>He tells us what to call him. He never quite says it’s his name.</p>
</section>

<!-- Once per page -->
<footer data-llm-disclosure>
  <a href="https://github.com/XyraSinclair/llm-contribution-disclosure">LLM disclosure</a>
  <span>Stripes mark work by a language model. Wider gaps mean a person read or endorsed it.</span>
</footer>
```

The badge links here so a reader can look up the convention. You can link to a local explanation instead. The stylesheet makes no network requests. No JavaScript, fonts, build tools or account required.

## Protocol

Draft 0.1.1. The publisher declares who did what. This is neither a detector nor an independent certification.

**Mark the contribution.** Put `data-origin="ai"` on the smallest useful region the model made. One generated answer in a long interview means one striped answer. If a model built the interface around a collection of letters, credit the interface and leave the letters clear. If the model only suggested edits, say that in the credit. Don’t stripe a human passage just because a model saw it.

**Keep a visible credit.** Use `data-llm-credit` on real text naming the contribution, such as “AI summary” or “AI built the chart. The counts come from the survey.” If AI wrote the introduction, say so where it starts. “Interface built with AI” tells readers nothing about who wrote it. One credit can cover a clearly identified group. Repeat it on exports and excerpts. The footer explains the stripes. It doesn’t replace that credit.

**Keep originals separate.** Mark known human writing with `data-origin="human"` and quoted material or records with `data-origin="source"`. Place them beside the generated passage when possible. The CSS gives nested originals an opaque background. An unmarked passage makes no claim about authorship.

**Keep review separate from origin.** The extent of the stripes shows which parts the model made. Spacing shows the review recorded for that version. Neither gives a percentage or a confidence score.

| Spacing | `data-review` | What the publisher can say |
| --- | --- | --- |
| 6px | omitted or `none` | No human review recorded. |
| 12px | `read` | A named person read the whole marked passage. |
| 24px | `endorsed` | A named person explicitly stands behind this version. |

### Recording a review

Only record an act the person actually took on that version, with permission to name them. In the marked region, show the reviewer’s name and what they did. Include `data-review`, `data-review-by` (the name), `data-review-on` (`YYYY-MM-DD`) and `data-review-sha256` (the version fingerprint). No review is the default. Reading doesn’t imply endorsement, and neither implies fact-checking.

For a static page, prepare the final HTML with 64 zeroes in each fingerprint slot. Run `python3 review_digest.py page.html` and replace the zeroes with the result. Before publishing, run `python3 review_digest.py --check page.html`. It rejects incomplete or stale review records. It cannot verify the visible credit or whether a review took place.

The [reference calculation](review_digest.py) uses UTF-8 with LF line endings and hashes the entire HTML with the 64 hex digits in each slot omitted. Changing even a navigation link invalidates every review on that page. For a feed, fingerprint each standalone entry, not a changing list.

If the edition changes, drop its review until the person reviews the new edition. Recomputing the fingerprint cannot renew a review. CSS alone cannot check a fingerprint, identify a person or establish consent.

### Styling and other formats

- Lines follow the text color. They darken slightly on light paper and brighten on dark paper when a pointer hovers over the text. Their spacing stays the same. Set `--llm-strength: 5%` for a lighter, fixed mark. Set `--llm-paper` and `--llm-ink` together if a nested source needs different paper and text colors.
- A `background` shorthand can erase the mark. Use `background-color`, or layer images with `background-image: var(--llm-hatch), linear-gradient(…)`.
- To turn stripes off, set `data-llm-pattern="off"` on a container. In print, forced colors and increased contrast, a plain rule replaces the stripes. The credit stays in the HTML.
- For Markdown, email and plain text, keep the words. For example: **AI summary. No human review recorded.** Translate the credits and key into the language of the page.

---

**LLM disclosure:** AI drafted this protocol, wrote the code and built the examples. The opening line of *Moby-Dick* is [Herman Melville’s](https://www.gutenberg.org/ebooks/2701). No human review is claimed.
