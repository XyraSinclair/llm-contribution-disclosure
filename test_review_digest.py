"""Run with python3 -m unittest. No dependencies or network access."""

import json
import subprocess
import sys
import unittest
from pathlib import Path

from review_digest import ReviewCheck, check_coverage_attrs, check_review_attrs, gap_px, review_band, review_digest


SLOT = "0" * 64
FIXTURE = (
    '<section data-origin="ai" data-review="read" data-review-by="Test fixture" '
    f'data-review-on="2000-01-01" data-review-sha256="{SLOT}">'
    'AI draft · Read by Test fixture\nA sample.</section>'
)
COVERAGE = {
    "data-origin": "ai",
    "data-review": "coverage",
    "data-review-by": "Test fixture",
    "data-review-on": "2000-01-01",
    "data-review-sha256": SLOT,
    "data-review-unit": "paragraphs",
    "data-review-total": "10",
    "data-review-read": "7",
    "data-review-endorsed": "2",
    "style": "--llm-review-gap: 10px",
}


def coverage_fixture(fields=COVERAGE):
    attrs = " ".join(f'{key}="{value}"' for key, value in fields.items())
    return (
        f'<section {attrs}>\n'
        '<small data-llm-credit>AI draft · Test fixture read 7 of 10 paragraphs and endorsed 2.</small>\n'
        '<p>A sample.</p></section>'
    )


def fill_slots(html):
    return html.replace(SLOT, review_digest(html))


class EditionTests(unittest.TestCase):
    def test_optional_band_is_derived_from_counts_not_the_rounded_gap(self):
        self.assertEqual(review_band(10, 7, 2), 8)
        self.assertEqual(review_band(10, 10, 0), 10)
        self.assertEqual(review_band(10**9, 1, 0), 1)
        self.assertEqual(review_band(10**9, 10**9, 10**9 - 1), 14)
        self.assertEqual({review_band(100, r, e) for r in range(101) for e in range(r + 1)}, set(range(16)))
        for fields, band in ((COVERAGE, 8), ({"data-origin": "ai"}, 0)):
            record = {**fields, "data-review-band": str(band)}
            ReviewCheck(fill_slots(coverage_fixture(record)))
            for invalid in ("15", "0" + str(band), "", "8.0"):
                with self.assertRaisesRegex(ValueError, "band"):
                    ReviewCheck(fill_slots(coverage_fixture({**record, "data-review-band": invalid})))

    def test_starter_and_demo_claim_no_review(self):
        for name in ("index.html", "template.html"):
            html = Path(__file__).with_name(name).read_text(encoding="utf-8")
            self.assertEqual(ReviewCheck(html).review_count, 0)
            self.assertIn("No human review recorded", html)
            self.assertIn("data-llm-credit", html)
            self.assertEqual(html.count("<footer data-llm-disclosure>"), 1)

    def test_only_active_declarations_count(self):
        html = (f'<!-- {FIXTURE} --><script>const sample = `{FIXTURE}`;</script>'
                '&lt;p data-review="coverage"&gt;<p data-origin="ai" data-review="none">Sample</p>')
        self.assertEqual(ReviewCheck(html).review_count, 0)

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


class CoverageTests(unittest.TestCase):
    def test_shared_vectors(self):
        path = Path(__file__).with_name("coverage-vectors.json")
        for row in json.loads(path.read_text(encoding="utf-8")):
            with self.subTest(**row):
                counts = row["total"], row["read"], row["endorsed"]
                if row["gap"] is None:
                    with self.assertRaises(ValueError):
                        gap_px(*counts)
                else:
                    self.assertAlmostEqual(gap_px(*counts), row["gap"], delta=1e-6)

    def test_localized_credit_and_reusable_attributes(self):
        fields = {**COVERAGE, "data-review-unit": "段落"}
        html = coverage_fixture(fields).replace(
            "AI draft · Test fixture read 7 of 10 paragraphs and endorsed 2.",
            "AI 下書き · Test fixture が全10段落中7段落を読み、2段落を支持しました。",
        )
        digest = review_digest(html)
        fields["data-review-sha256"] = digest
        self.assertEqual(check_review_attrs(fields, digest), "coverage")
        self.assertEqual(ReviewCheck(fill_slots(html)).review_count, 1)

    def test_edition_includes_counts_style_and_credit(self):
        page = fill_slots(coverage_fixture())
        ReviewCheck(page.replace("\n", "\r\n"))
        ReviewCheck(page.replace("\n", "\r"))
        doubled = page.replace('total="10"', 'total="20"').replace('read="7"', 'read="14"')
        for stale in (doubled.replace('endorsed="2"', 'endorsed="4"'),
                      page.replace("10px", "10.0px"), page.replace("AI draft", "AI summary"),
                      page.replace("paragraphs", "sections"), page.replace("sample", "revision")):
            with self.subTest(stale=stale), self.assertRaisesRegex(ValueError, "fingerprint"):
                ReviewCheck(stale)

    def test_missing_empty_or_duplicate_attributes(self):
        for key in COVERAGE:
            fields = COVERAGE.copy()
            del fields[key]
            missing = coverage_fixture(fields)
            empty = coverage_fixture({**COVERAGE, key: ""})
            duplicate = coverage_fixture().replace("<section ", f'<section {key.upper()}="wrong" ')
            for bad in (missing, empty, duplicate):
                with self.subTest(key=key, bad=bad), self.assertRaisesRegex(ValueError, "line 1:"):
                    ReviewCheck(fill_slots(bad))

    def test_metadata_and_unit(self):
        for key, value in (("data-origin", "human"), ("data-review-by", " "),
                           ("data-review-on", "9999-12-31"), ("data-review-on", "2024-02-30"),
                           ("data-review-unit", "  "), ("data-review-unit", " words ")):
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                ReviewCheck(fill_slots(coverage_fixture({**COVERAGE, key: value})))

    def test_counts_use_canonical_ascii_integers(self):
        for value in ("07", "7.0", "+7", "٧", "７", " 7", "7\n", "7e0", "7_0", "9" * 5000):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "ASCII"):
                check_coverage_attrs({**COVERAGE, "data-review-read": value})

    def test_endorsed_units_are_already_in_read_and_zero_reads_make_no_claim(self):
        check_coverage_attrs({**COVERAGE, "data-review-read": "8", "data-review-endorsed": "8",
                              "style": "--llm-review-gap: 15px"})
        with self.assertRaisesRegex(ValueError, "endorsed <= read"):
            check_coverage_attrs({**COVERAGE, "data-review-endorsed": "8"})
        with self.assertRaisesRegex(ValueError, "no units read"):
            check_coverage_attrs({**COVERAGE, "data-review-read": "0", "data-review-endorsed": "0",
                                  "style": "--llm-review-gap: 6px"})

    def test_only_coverage_can_have_counts_unit_or_gap(self):
        for act in (None, "none", "read", "endorsed"):
            for key in ("data-review-unit", "data-review-total", "data-review-read",
                        "data-review-endorsed", "style"):
                fields = {"data-origin": "ai", key: COVERAGE[key]}
                if act is not None:
                    fields["data-review"] = act
                with self.subTest(act=act, key=key), self.assertRaisesRegex(ValueError, "require"):
                    check_coverage_attrs(fields)

    def test_gap_accepts_other_declarations_and_inclusive_tolerance(self):
        for value in ("10", "9.999999", "10.000001", "10.00000007"):
            style = f"color: red; /* spacing */ --llm-review-gap : {value}px ; padding: 2em"
            with self.subTest(value=value):
                ReviewCheck(fill_slots(coverage_fixture({**COVERAGE, "style": style})))

    def test_gap_must_be_one_literal_matching_px_value(self):
        for value in ("", "9.9999989px", "10.0000011px", "-10px", "+10px", "10", "10em",
                      "10 px", "NaNpx", "Infinitypx", "1e1px", "10px !important", "calc(10px)",
                      "10px; --llm-review-gap: 10px", "10px; --llm-review-gap:", "; --llm-review-gap: 10px"):
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, "--llm-review-gap"):
                check_coverage_attrs({**COVERAGE, "style": f"--llm-review-gap: {value}"})
        for style in ("color: red", "/* --llm-review-gap: 10px */", "content: ';--llm-review-gap:10px;'",
                      "background: url(data:image/png;--llm-review-gap:10px;)"):
            with self.subTest(style=style), self.assertRaisesRegex(ValueError, "--llm-review-gap"):
                check_coverage_attrs({**COVERAGE, "style": style})


class CommandTests(unittest.TestCase):
    def run_cli(self, *args):
        script = Path(__file__).with_name("review_digest.py")
        return subprocess.run([sys.executable, script, *args], capture_output=True, text=True)

    def test_coverage_needs_no_page_and_prints_only_the_gap(self):
        for counts in ((11, 5, 3), (11, 0, 0)):
            result = self.run_cli("--coverage", *map(str, counts))
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stdout, f"{gap_px(*counts):.6f}px\n")
            self.assertEqual(result.stderr, "")

    def test_rejects_invalid_counts_or_mixed_modes(self):
        for args in (("03", "2", "1"), ("3", "1", "2"), ("3", "2", "1", "--check"),
                     ("3", "2", "1", __file__)):
            with self.subTest(args=args):
                result = self.run_cli("--coverage", *args)
                self.assertNotEqual(result.returncode, 0)
                self.assertEqual(result.stdout, "")

    def test_page_modes(self):
        page = Path(__file__).with_name("template.html")
        digest = self.run_cli(page)
        self.assertEqual(digest.returncode, 0, digest.stderr)
        self.assertEqual(digest.stdout, review_digest(page.read_text(encoding="utf-8")) + "\n")
        check = self.run_cli("--check", page)
        self.assertEqual(check.returncode, 0, check.stderr)
        self.assertEqual(check.stdout, "")


if __name__ == "__main__":
    unittest.main()
