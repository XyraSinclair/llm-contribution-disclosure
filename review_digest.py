"""Print or check static edition fingerprints. This does not grant a review."""

import argparse
import hashlib
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
import re


# The input is HTML source, not the browser's reserialized DOM. Omit only
# quoted, 64-digit slots. Keep the quotes, names, dates and all other text.
SLOT = re.compile(r'''(\bdata-review-sha256\s*=\s*["'])[a-f0-9]{64}(?=["'])''', re.I)


def review_digest(html: str) -> str:
    normalized = html.replace("\r\n", "\n").replace("\r", "\n")
    edition = SLOT.sub(r"\g<1>", normalized)
    return hashlib.sha256(edition.encode("utf-8")).hexdigest()


class ReviewCheck(HTMLParser):
    """Check the record on each marked region, not examples in comments or scripts."""

    def __init__(self, html):
        super().__init__()
        self.expected = review_digest(html)
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        fields = dict(attrs)
        act = fields.get("data-review", "none")
        if act == "none":
            return
        line = self.getpos()[0]
        if fields.get("data-origin") != "ai" or act not in ("read", "endorsed"):
            raise ValueError(f"line {line}: invalid review declaration")
        if not (fields.get("data-review-by") or "").strip():
            raise ValueError(f"line {line}: missing reviewer")
        when = fields.get("data-review-on") or ""
        try:
            day = date.fromisoformat(when)
        except ValueError:
            day = None
        if not day or day.isoformat() != when or day > date.today():
            raise ValueError(f"line {line}: missing, invalid or future review date")
        if fields.get("data-review-sha256") != self.expected:
            raise ValueError(f"line {line}: missing or stale fingerprint; remove the claim until reviewed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("page", type=Path, help="UTF-8 HTML file")
    parser.add_argument("--check", action="store_true", help="reject incomplete or stale review declarations")
    args = parser.parse_args()
    html = args.page.read_text(encoding="utf-8")
    if args.check:
        try:
            ReviewCheck(html)
        except ValueError as exc:
            parser.exit(1, f"{args.page}: {exc}\n")
    else:
        print(review_digest(html))
