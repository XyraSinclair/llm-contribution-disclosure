"""Run with python3 -m unittest. No dependencies or network access."""

from pathlib import Path
import unittest

from review_digest import ReviewCheck, review_digest


SLOT = "0" * 64
FIXTURE = (
    '<section data-origin="ai" data-review="read" data-review-by="Test fixture" '
    f'data-review-on="2000-01-01" data-review-sha256="{SLOT}">'
    'AI draft · Read by Test fixture\nA sample.</section>'
)


def fill_slots(html):
    return html.replace(SLOT, review_digest(html))


class EditionTests(unittest.TestCase):
    def test_starter_and_demo_claim_no_review(self):
        for name in ("index.html", "template.html"):
            html = Path(__file__).with_name(name).read_text(encoding="utf-8")
            ReviewCheck(html)
            self.assertNotIn("data-review=", html)
            self.assertIn("No human review recorded", html)
            self.assertIn("data-llm-credit", html)
            self.assertEqual(html.count("<footer data-llm-disclosure>"), 1)

    def test_two_regions_and_newline_normalization(self):
        both = FIXTURE + FIXTURE.replace('"read"', '"endorsed"').replace('Read by', 'Endorsed by')
        page = fill_slots(both)
        self.assertEqual(review_digest(page), review_digest(both))
        ReviewCheck(page.replace("\n", "\r\n"))
        with self.assertRaises(ValueError):
            ReviewCheck(page.replace(review_digest(both), SLOT, 1))

    def test_unfinished_and_stale_reviews(self):
        page = fill_slots(FIXTURE)
        for bad in (FIXTURE, page + " ", page.replace("sample", "revision"),
                    page.replace("Test fixture", "Other fixture"), page.replace('"read"', '"endorsed"')):
            with self.assertRaisesRegex(ValueError, "fingerprint"):
                ReviewCheck(bad)

    def test_even_a_current_digest_does_not_excuse_missing_metadata(self):
        for before, after in [("2000-01-01", "9999-12-31"), ("Test fixture", " "),
                              ('"read"', '"approved"'), ('"ai"', '"source"'), ("2000-01-01", "invalid")]:
            with self.assertRaises(ValueError):
                ReviewCheck(fill_slots(FIXTURE.replace(before, after)))


if __name__ == "__main__":
    unittest.main()
