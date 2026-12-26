import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
LINT_SCRIPT = REPO_ROOT / "scripts" / "lint_questions.py"
ASSEMBLE_SCRIPT = REPO_ROOT / "scripts" / "assemble_banks.py"

STAGING_SUBS = [
    "onpage",
    "tech",
    "cwv",
    "wp",
    "offpage",
    "localecom",
    "geo",
    "gsc",
    "ga4",
    "writing",
    "b2bwrite",
    "copywrite",
    "ops",
    "pr-outreach",
    "ecommerce-copy",
    "ghostwriting-media",
]


def make_question(qid, sub="geo", qset=1, topic="Testing", q="Sample scenario?", options=None, a=0, e="Sample explanation."):
    if options is None:
        options = [
            "Audit crawl logs before updating canonical directives",
            "Review internal links after checking sitemap status",
            "Compare index coverage across regional subfolders",
            "Measure rendered markup against server HTML output",
        ]
    return {
        "id": qid,
        "sub": sub,
        "set": qset,
        "topic": topic,
        "q": q,
        "o": options,
        "a": a,
        "e": e,
    }


def write_bank(path, bank_id, questions, wrapper_key="id"):
    path.write_text(
        json.dumps({wrapper_key: bank_id, "questions": questions}, indent=2),
        encoding="utf-8",
    )


class TestDiagnosticTooling(unittest.TestCase):
    def test_lint_fails_on_longest_option_bias(self):
        with tempfile.TemporaryDirectory() as tmp:
            bank_path = Path(tmp) / "biased.json"
            questions = []
            for i in range(10):
                a = i % 4
                opts = [
                    "Short wrong option A",
                    "Short wrong option B",
                    "Short wrong option C",
                    "Short wrong option D",
                ]
                opts[a] = "A substantially longer correct option with extra qualifying detail and context"
                questions.append(make_question(f"BI{i+1:03d}", qset=(i % 5) + 1, options=opts, a=a))
            write_bank(bank_path, "biased", questions)

            proc = subprocess.run(
                [sys.executable, str(LINT_SCRIPT), str(bank_path), "--json"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
            report = json.loads(proc.stdout)
            file_report = report["files"][0]
            self.assertGreater(file_report["strict_longest_pct"], 32.0)
            self.assertEqual(len(file_report["ratio_violations"]), 10)

    def test_lint_fails_on_duplicate_options_and_bad_index(self):
        with tempfile.TemporaryDirectory() as tmp:
            bank_path = Path(tmp) / "schema_bad.json"
            q1 = make_question(
                "SC001",
                options=[
                    "Check canonical tags across category pages",
                    "  check canonical tags across category pages ",
                    "Inspect robots directives for pagination URLs",
                    "Verify structured data on product listings",
                ],
                a=0,
            )
            q2 = make_question("SC002", a=4)
            write_bank(bank_path, "schema_bad", [q1, q2])

            proc = subprocess.run(
                [sys.executable, str(LINT_SCRIPT), str(bank_path), "--json"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
            report = json.loads(proc.stdout)
            schema_errors = report["files"][0]["schema_errors"]
            error_ids = {err["id"] for err in schema_errors}
            self.assertIn("SC001", error_ids)
            self.assertIn("SC002", error_ids)

    def test_lint_fails_on_cartoon_tell_only_in_wrong_option(self):
        with tempfile.TemporaryDirectory() as tmp:
            bank_path = Path(tmp) / "tells.json"
            q1 = make_question(
                "TL001",
                options=[
                    "Optimize internal linking around product comparison intent today",
                    "Rank pages purely by increasing keyword count in footer links",
                    "Consolidate overlapping regional landing pages into one hub",
                    "Improve crawl paths between blog guides and category pages",
                ],
                a=0,
            )
            q2 = make_question(
                "TL002",
                options=[
                    "Lead with the buyer outcome before detailing technical specs",
                    "Place a vague tagline that hides what the product actually does",
                    "Open with verified shipping timelines and return guarantees",
                    "Show side-by-side dimensions next to the primary add button",
                ],
                a=0,
            )
            q3 = make_question(
                "TL003",
                options=[
                    "Retrieve live web passages before generating the cited answer",
                    "Rely on frozen training data from three years ago with zero web lookup",
                    "Rank candidate sources by domain trust and passage clarity first",
                    "Extract factual snippets that align with the user intent query",
                ],
                a=0,
            )
            # Legitimate control: "purely" inside the correct option (not wrong-only) should NOT trigger.
            q4 = make_question(
                "TL004",
                options=[
                    "Separate brand queries from purely informational search demand",
                    "Group all organic queries into one blended monthly trend line",
                    "Exclude low-click queries before reviewing seasonal impressions",
                    "Filter landing pages using only paid conversion attribution",
                ],
                a=0,
            )
            write_bank(bank_path, "tells", [q1, q2, q3, q4])

            proc = subprocess.run(
                [sys.executable, str(LINT_SCRIPT), str(bank_path), "--json"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 1, proc.stdout + proc.stderr)
            report = json.loads(proc.stdout)
            tell_ids = {hit["id"] for hit in report["files"][0]["tell_hits"]}
            self.assertIn("TL001", tell_ids)
            self.assertIn("TL002", tell_ids)
            self.assertIn("TL003", tell_ids)
            self.assertNotIn("TL004", tell_ids)

    def test_lint_passes_balanced_clean_bank(self):
        with tempfile.TemporaryDirectory() as tmp:
            bank_path = Path(tmp) / "clean.json"
            questions = []
            # 20 balanced questions: answer indices 0..3 appear 5 times each (25% each).
            # Correct option is strictly longest on only 4/20 = 20% (<= 32%).
            lengths_by_rank = [
                (44, 48, 50, 46),  # correct shortest
                (48, 46, 50, 52),  # correct middle-low
                (50, 46, 48, 52),  # correct middle-high
                (46, 48, 52, 46),  # correct tied shortest
                (52, 48, 46, 48),  # correct longest (only when i % 5 == 4 -> 4/20 = 20%)
            ]
            for i in range(20):
                a = i % 4
                pattern = lengths_by_rank[i % 5]
                target_lens = [pattern[1], pattern[2], pattern[3]]
                opts = [""] * 4
                opts[a] = f"Correct approach {i:02d} " + ("x" * (pattern[0] - 20))
                w_idx = 0
                for slot in range(4):
                    if slot == a:
                        continue
                    opts[slot] = f"Plausible miss {i:02d}{slot} " + ("y" * (target_lens[w_idx] - 19))
                    w_idx += 1
                questions.append(
                    make_question(
                        f"CL{i+1:03d}",
                        qset=(i // 4) + 1,
                        options=opts,
                        a=a,
                    )
                )
            write_bank(bank_path, "clean", questions)

            proc = subprocess.run(
                [sys.executable, str(LINT_SCRIPT), str(bank_path), "--strict-count", "20", "--json"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)
            report = json.loads(proc.stdout)
            file_report = report["files"][0]
            self.assertEqual(file_report["count"], 20)
            self.assertLessEqual(file_report["strict_longest_pct"], 32.0)
            self.assertEqual(file_report["ratio_violations"], [])
            self.assertEqual(file_report["tell_hits"], [])
            self.assertEqual(file_report["schema_errors"], [])
            self.assertEqual(file_report["answer_dist"], {"0": 5, "1": 5, "2": 5, "3": 5})

    def test_assemble_merges_16_staging_files_into_12_banks(self):
        with tempfile.TemporaryDirectory() as tmp:
            staging = Path(tmp) / "staging"
            out = Path(tmp) / "out"
            staging.mkdir()
            for idx, sub in enumerate(STAGING_SUBS):
                qs = [
                    make_question(f"S{idx:02d}Q1", sub=sub, qset=1),
                    make_question(f"S{idx:02d}Q2", sub=sub, qset=2),
                ]
                write_bank(staging / f"{sub}.json", sub, qs)

            proc = subprocess.run(
                [sys.executable, str(ASSEMBLE_SCRIPT), str(staging), str(out), "--expected-per-sub", "2"],
                capture_output=True,
                text=True,
            )
            self.assertEqual(proc.returncode, 0, proc.stdout + proc.stderr)

            expected_counts = {
                "onpage.json": 2,
                "tech-speed.json": 6,
                "offpage.json": 2,
                "local-ecom.json": 2,
                "geo.json": 2,
                "analytics.json": 4,
                "writing-editorial.json": 4,
                "conversion-copy.json": 2,
                "content-ops.json": 2,
                "pr-outreach.json": 2,
                "ecommerce-copy.json": 2,
                "ghostwriting-media.json": 2,
            }
            actual_files = sorted(p.name for p in out.glob("*.json"))
            self.assertEqual(actual_files, sorted(expected_counts.keys()))

            for filename, expected_len in expected_counts.items():
                data = json.loads((out / filename).read_text(encoding="utf-8"))
                self.assertEqual(data["pillar"], filename.removesuffix(".json"))
                self.assertEqual(len(data["questions"]), expected_len)


if __name__ == "__main__":
    unittest.main()
