"""Calculate stripe spacing or check a static edition. Neither grants a review."""

import argparse
import hashlib
import re
from collections.abc import Mapping
from datetime import date
from decimal import Decimal
from html.parser import HTMLParser
from pathlib import Path


# The input is HTML source, not the browser's reserialized DOM. Omit only
# quoted, 64-digit slots. Keep the quotes, names, dates and all other text.
SLOT = re.compile(r'''(\bdata-review-sha256\s*=\s*["'])[a-f0-9]{64}(?=["'])''', re.I)
COUNT_FIELDS = ("data-review-total", "data-review-read", "data-review-endorsed")
GAP_PROPERTY = "--llm-review-gap"
GAP_TOLERANCE = Decimal("0.000001")
CSS_WHITESPACE = " \t\r\n\f"


def review_digest(html: str) -> str:
    normalized = html.replace("\r\n", "\n").replace("\r", "\n")
    edition = SLOT.sub(r"\g<1>", normalized)
    return hashlib.sha256(edition.encode("utf-8")).hexdigest()


def gap_px(total: int, read: int, endorsed: int) -> float:
    """Calculate CSS pixels. The read count includes every endorsed unit."""
    if any(type(n) is not int for n in (total, read, endorsed)):
        raise ValueError("total, read and endorsed must be integers")
    if not 1 <= total <= 1_000_000_000 or not 0 <= endorsed <= read <= total:
        raise ValueError("expected 1 <= total <= 1000000000 and 0 <= endorsed <= read <= total")
    return 24 * total / (4 * total - 2 * read - endorsed)


def review_band(total: int, read: int, endorsed: int) -> int:
    """Optional ordinal readout. Only the original counts determine the gap."""
    gap_px(total, read, endorsed)
    if not read:
        return 0
    if endorsed == total:
        return 15
    return 1 + 14 * (2 * read + endorsed) // (3 * total)


def parse_count(value: str) -> int:
    if not isinstance(value, str) or not re.fullmatch(r"0|[1-9][0-9]{0,9}", value):
        raise ValueError("use ASCII decimal counts without signs or leading zeroes")
    return int(value)


def _declarations(style):
    # Ignore semicolons in CSS strings, comments and functions such as url().
    style = re.sub(
        r'''/\*.*?(?:\*/|\Z)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\\.''',
        lambda m: " " if m[0].startswith("/*") else "?",
        style, flags=re.S,
    )
    start = depth = 0
    for i, char in enumerate(style):
        if char in "([{":
            depth += 1
        elif char in ")]}":
            depth = max(0, depth - 1)
        elif char == ";" and not depth:
            yield style[start:i]
            start = i + 1
    yield style[start:]


def _cached_gap(style):
    if GAP_PROPERTY not in style:
        return None
    gap = None
    for declaration in _declarations(style):
        name, _, value = declaration.partition(":")
        if name.strip(CSS_WHITESPACE) != GAP_PROPERTY:
            continue
        if gap is not None:
            raise ValueError(f"duplicate {GAP_PROPERTY}")
        match = re.fullmatch(r"([0-9]+(?:\.[0-9]+)?)px", value.strip(CSS_WHITESPACE))
        if not match:
            raise ValueError(f"{GAP_PROPERTY} needs an unsigned decimal length in px")
        gap = Decimal(match[1])
    return gap


def check_coverage_attrs(fields):
    """Check count and style fields on an attribute mapping, including orphan fields."""
    cached = _cached_gap(fields.get("style") or "")
    if fields.get("data-review") != "coverage":
        if cached is not None or any(key in fields for key in ("data-review-unit", *COUNT_FIELDS)):
            raise ValueError('review counts, unit and gap require data-review="coverage"')
        return
    unit = fields.get("data-review-unit") or ""
    if not unit or unit != unit.strip():
        raise ValueError("data-review-unit needs a name without surrounding whitespace")
    total, read, endorsed = (parse_count(fields.get(key)) for key in COUNT_FIELDS)
    expected = Decimal(str(gap_px(total, read, endorsed)))
    if not read:
        raise ValueError("no units read; omit the review claim")
    if cached is None or not expected - GAP_TOLERANCE <= cached <= expected + GAP_TOLERANCE:
        raise ValueError(f"missing or incorrect {GAP_PROPERTY}; expected {expected:.6f}px")


def check_review_attrs(attrs, expected: str) -> str:
    """Check HTMLParser pairs or a mapping against the edition digest. Return the declared act."""
    fields = {}
    for key, value in (attrs.items() if isinstance(attrs, Mapping) else attrs):
        key = key.lower()
        if key in fields and (key in ("data-origin", "data-review", "style")
                              or key.startswith("data-review-")):
            raise ValueError(f"duplicate {key} attribute")
        fields[key] = value

    check_coverage_attrs(fields)
    act = fields.get("data-review", "none")
    if "data-review-band" in fields:
        if act == "coverage":
            band = review_band(*(parse_count(fields.get(key)) for key in COUNT_FIELDS))
        else:
            band = {"none": 0, "read": 10, "endorsed": 15}.get(act)
        if fields.get("data-origin") != "ai" or band is None or fields["data-review-band"] != str(band):
            raise ValueError("data-review-band does not match the recorded review")
    if act == "none":
        return act
    if fields.get("data-origin") != "ai" or act not in ("read", "endorsed", "coverage"):
        raise ValueError("invalid review declaration")
    if not (fields.get("data-review-by") or "").strip():
        raise ValueError("missing reviewer")
    when = fields.get("data-review-on") or ""
    try:
        day = date.fromisoformat(when)
    except ValueError:
        day = None
    if not day or day.isoformat() != when or day > date.today():
        raise ValueError("missing, invalid or future review date")
    if not expected or fields.get("data-review-sha256") != expected:
        raise ValueError("missing or stale fingerprint; remove the claim until reviewed")
    return act


class ReviewCheck(HTMLParser):
    """Check static attributes, not the language or visibility of a credit."""

    def __init__(self, html):
        super().__init__()
        self.expected = review_digest(html)
        self.review_count = 0
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        try:
            act = check_review_attrs(attrs, self.expected)
        except ValueError as exc:
            raise ValueError(f"line {self.getpos()[0]}: {exc}") from exc
        if act != "none":
            self.review_count += 1


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("page", nargs="?", type=Path, help="UTF-8 HTML file")
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--check", action="store_true", help="reject incomplete or stale review declarations")
    mode.add_argument("--coverage", nargs=3, metavar=("TOTAL", "READ", "ENDORSED"),
                      help="print stripe spacing in px; READ includes ENDORSED")
    args = parser.parse_args()
    if args.coverage:
        if args.page is not None:
            parser.error("--coverage takes counts only, not a page")
        try:
            gap = gap_px(*map(parse_count, args.coverage))
        except ValueError as exc:
            parser.error(str(exc))
        print(f"{gap:.6f}px")
        parser.exit()
    if args.page is None:
        parser.error("a page is required unless using --coverage")
    html = args.page.read_text(encoding="utf-8")
    if args.check:
        try:
            ReviewCheck(html)
        except ValueError as exc:
            parser.exit(1, f"{args.page}: {exc}\n")
    else:
        print(review_digest(html))
