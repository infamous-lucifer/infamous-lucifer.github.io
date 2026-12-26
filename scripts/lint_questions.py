#!/usr/bin/env python3
"""Read-only statistical and schema QA linter for diagnostic question banks.

Usage:
    python3 scripts/lint_questions.py <path-or-dir>... [--strict-count N] [--json]
"""

import argparse
import json
import re
import sys
from pathlib import Path

REQUIRED_KEYS = ("id", "sub", "set", "topic", "q", "o", "a", "e")
TEXT_KEYS = ("id", "sub", "topic", "q", "e")

BANNED_TELL_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (pat, re.compile(pat, re.IGNORECASE))
    for pat in (
        r"\bpurely\b",
        r"\bblindly\b",
        r"\balways ignore\b",
        r"\bnever test\b",
        r"\bzero [a-z]+ lookup\b",
        r"\bhides what the product\b",
        r"\bstuff(?:ing)? (?:the )?(?:keywords|every)\b",
        r"\bdelete the entire\b",
        r"\bpay(?:ing)? (?:google|ai)\b",
    )
]

STRICT_LONGEST_MAX_PCT = 32.0
RATIO_MIN = 0.80
RATIO_MAX = 1.20
SHORT_OPTION_THRESHOLD = 40
SHORT_OPTION_SLACK = 10
DIST_MIN_COUNT = 20
DIST_MIN_SHARE = 0.18
DIST_MAX_SHARE = 0.32
SAMPLE_ID_LIMIT = 25


def is_strict_int(value: object) -> bool:
    return isinstance(value, int) and not isinstance(value, bool)


def collect_json_files(raw_paths: list[str]) -> tuple[list[Path], list[str]]:
    files: list[Path] = []
    errors: list[str] = []
    seen: set[Path] = set()

    for raw in raw_paths:
        path = Path(raw)
        if not path.exists():
            errors.append(f"Path not found: {raw}")
            continue
        if path.is_dir():
            found = sorted(p for p in path.iterdir() if p.is_file() and p.suffix == ".json")
            if not found:
                errors.append(f"No .json files found in directory: {raw}")
                continue
            for p in found:
                rp = p.resolve()
                if rp not in seen:
                    seen.add(rp)
                    files.append(p)
        elif path.is_file():
            rp = path.resolve()
            if rp not in seen:
                seen.add(rp)
                files.append(path)
        else:
            errors.append(f"Unsupported path type: {raw}")

    return files, errors


def lint_file(
    path: Path,
    strict_count: int | None,
    global_ids: dict[str, str],
) -> dict:
    schema_errors: list[dict] = []
    ratio_violations: list[dict] = []
    tell_hits: list[dict] = []
    answer_dist = {str(i): 0 for i in range(4)}
    answer_dist_violations: list[str] = []
    local_ids: set[str] = set()

    def add_schema_error(qid: str, msg: str) -> None:
        schema_errors.append({"id": qid, "error": msg})

    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except Exception as exc:
        add_schema_error("<file>", f"Invalid JSON: {exc}")
        return {
            "file": str(path),
            "name": path.name,
            "passed": False,
            "count": 0,
            "strict_longest_pct": 0.0,
            "max_ratio": 0.0,
            "ratio_violations": [],
            "answer_dist": answer_dist,
            "answer_dist_violations": [],
            "tell_hits": [],
            "schema_errors": schema_errors,
        }

    if not isinstance(data, dict):
        add_schema_error("<file>", "Top-level JSON must be an object")
        questions = []
    else:
        wrapper_key = data.get("id") if "id" in data else data.get("pillar")
        if not isinstance(wrapper_key, str) or not wrapper_key.strip():
            add_schema_error("<file>", "Wrapper must include non-empty string 'id' or 'pillar'")
        questions = data.get("questions")
        if not isinstance(questions, list):
            add_schema_error("<file>", "Wrapper must include 'questions' list")
            questions = []

    count = len(questions)
    if count == 0:
        add_schema_error("<file>", "Question bank is empty")
    if strict_count is not None and count != strict_count:
        add_schema_error("<file>", f"Expected {strict_count} questions, found {count}")

    valid_metric_count = 0
    strict_longest_count = 0
    max_ratio = 0.0

    for idx, q in enumerate(questions):
        if not isinstance(q, dict):
            add_schema_error(f"<index:{idx}>", "Question entry must be an object")
            continue

        raw_id = q.get("id")
        qid = raw_id.strip() if isinstance(raw_id, str) and raw_id.strip() else f"<index:{idx}>"

        missing = [k for k in REQUIRED_KEYS if k not in q]
        if missing:
            add_schema_error(qid, f"Missing required keys: {', '.join(missing)}")

        for key in TEXT_KEYS:
            if key in q and (not isinstance(q[key], str) or not q[key].strip()):
                add_schema_error(qid, f"Field '{key}' must be a non-empty string")

        if isinstance(raw_id, str) and raw_id.strip():
            if qid in local_ids:
                add_schema_error(qid, "Duplicate question id within file")
            else:
                local_ids.add(qid)
                if qid in global_ids:
                    add_schema_error(
                        qid,
                        f"Duplicate question id across files (also in {global_ids[qid]})",
                    )
                else:
                    global_ids[qid] = path.name

        if "set" in q and (not is_strict_int(q["set"]) or q["set"] not in (1, 2, 3, 4, 5)):
            add_schema_error(qid, f"Field 'set' must be int in 1..5, got {q['set']!r}")

        ans_valid = "a" in q and is_strict_int(q["a"]) and q["a"] in (0, 1, 2, 3)
        if "a" in q and not ans_valid:
            add_schema_error(qid, f"Field 'a' must be int in 0..3, got {q['a']!r}")

        opts = q.get("o")
        opts_valid = False
        if "o" in q:
            if not isinstance(opts, list) or len(opts) != 4:
                add_schema_error(qid, "Field 'o' must be a list of 4 options")
            else:
                bad_opt = any(not isinstance(opt, str) or not opt.strip() for opt in opts)
                if bad_opt:
                    add_schema_error(qid, "All 4 options in 'o' must be non-empty strings")
                else:
                    norm_opts = [opt.strip().lower() for opt in opts]
                    if len(set(norm_opts)) != 4:
                        add_schema_error(qid, "Duplicate option text found (case-insensitive)")
                    opts_valid = True

        if not (ans_valid and opts_valid):
            continue

        ans_idx: int = q["a"]
        stripped_opts = [opt.strip() for opt in opts]
        correct_text = stripped_opts[ans_idx]
        wrong_entries = [
            (slot, opt) for slot, opt in enumerate(stripped_opts) if slot != ans_idx
        ]

        valid_metric_count += 1
        answer_dist[str(ans_idx)] += 1

        correct_len = len(correct_text)
        wrong_lens = [len(opt) for _, opt in wrong_entries]
        mean_wrong = sum(wrong_lens) / len(wrong_lens)
        max_len = max(correct_len, *wrong_lens)

        if correct_len > max(wrong_lens):
            strict_longest_count += 1

        if mean_wrong <= 0:
            ratio_violations.append(
                {
                    "id": qid,
                    "correct_len": correct_len,
                    "mean_wrong": 0.0,
                    "ratio": None,
                }
            )
        else:
            ratio = correct_len / mean_wrong
            if ratio > max_ratio:
                max_ratio = ratio
            in_ratio_band = RATIO_MIN <= ratio <= RATIO_MAX
            short_ok = (
                max_len < SHORT_OPTION_THRESHOLD
                and abs(correct_len - mean_wrong) <= SHORT_OPTION_SLACK
            )
            if not (in_ratio_band or short_ok):
                ratio_violations.append(
                    {
                        "id": qid,
                        "correct_len": correct_len,
                        "mean_wrong": round(mean_wrong, 1),
                        "ratio": round(ratio, 3),
                    }
                )

        for pat_str, compiled in BANNED_TELL_PATTERNS:
            if compiled.search(correct_text):
                continue
            for slot, wrong_text in wrong_entries:
                if compiled.search(wrong_text):
                    tell_hits.append(
                        {
                            "id": qid,
                            "pattern": pat_str,
                            "option_index": slot,
                            "snippet": wrong_text[:100],
                        }
                    )

    strict_longest_pct = (
        round((100.0 * strict_longest_count) / valid_metric_count, 1)
        if valid_metric_count > 0
        else 0.0
    )

    if valid_metric_count >= DIST_MIN_COUNT:
        for slot in range(4):
            share = answer_dist[str(slot)] / valid_metric_count
            if share < DIST_MIN_SHARE or share > DIST_MAX_SHARE:
                answer_dist_violations.append(
                    f"index {slot}: {answer_dist[str(slot)]}/{valid_metric_count} ({share * 100:.1f}%)"
                )

    passed = (
        not schema_errors
        and not ratio_violations
        and not tell_hits
        and not answer_dist_violations
        and strict_longest_pct <= STRICT_LONGEST_MAX_PCT
    )

    return {
        "file": str(path),
        "name": path.name,
        "passed": passed,
        "count": count,
        "strict_longest_pct": strict_longest_pct,
        "max_ratio": round(max_ratio, 3),
        "ratio_violations": ratio_violations,
        "answer_dist": answer_dist,
        "answer_dist_violations": answer_dist_violations,
        "tell_hits": tell_hits,
        "schema_errors": schema_errors,
    }


def format_sample_ids(items: list[dict]) -> str:
    unique_ids: list[str] = []
    seen: set[str] = set()
    for item in items:
        qid = item.get("id", "?")
        if qid not in seen:
            seen.add(qid)
            unique_ids.append(qid)
    shown = unique_ids[:SAMPLE_ID_LIMIT]
    suffix = f" (+{len(unique_ids) - SAMPLE_ID_LIMIT} more)" if len(unique_ids) > SAMPLE_ID_LIMIT else ""
    return ", ".join(shown) + suffix


def print_text_report(results: list[dict], path_errors: list[str], all_passed: bool) -> None:
    for err in path_errors:
        print(f"ERROR: {err}")

    for res in results:
        status = "PASS" if res["passed"] else "FAIL"
        dist_str = "/".join(str(res["answer_dist"][str(i)]) for i in range(4))
        print(
            f"[{status}] {res['name']}: count={res['count']} "
            f"strict_longest_pct={res['strict_longest_pct']:.1f}% "
            f"max_ratio={res['max_ratio']:.2f} "
            f"ratio_violations={len(res['ratio_violations'])} "
            f"answer_dist={dist_str} "
            f"tell_hits={len(res['tell_hits'])} "
            f"schema_errors={len(res['schema_errors'])}"
        )
        if res["schema_errors"]:
            print(f"  schema_errors IDs: {format_sample_ids(res['schema_errors'])}")
        if res["ratio_violations"]:
            print(f"  ratio_violations IDs: {format_sample_ids(res['ratio_violations'])}")
        if res["answer_dist_violations"]:
            print(f"  answer_dist violations: {', '.join(res['answer_dist_violations'])}")
        if res["tell_hits"]:
            print(f"  tell_hits IDs: {format_sample_ids(res['tell_hits'])}")

    passed_count = sum(1 for r in results if r["passed"])
    total_qs = sum(r["count"] for r in results)
    overall = "PASS" if all_passed else "FAIL"
    print(f"Summary: {overall} ({passed_count}/{len(results)} files passed, {total_qs} total questions)")


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Read-only QA linter for diagnostic question banks")
    parser.add_argument("paths", nargs="+", help="Question bank JSON files or directories")
    parser.add_argument("--strict-count", type=int, default=None, help="Require exact question count per file")
    parser.add_argument("--json", action="store_true", dest="as_json", help="Emit full JSON report")
    args = parser.parse_args(argv[1:])

    files, path_errors = collect_json_files(args.paths)
    global_ids: dict[str, str] = {}
    results = [lint_file(p, args.strict_count, global_ids) for p in files]

    all_passed = not path_errors and bool(results) and all(r["passed"] for r in results)
    report = {
        "passed": all_passed,
        "path_errors": path_errors,
        "files": results,
    }

    if args.as_json:
        print(json.dumps(report, ensure_ascii=False, indent=2))
    else:
        print_text_report(results, path_errors, all_passed)

    return 0 if all_passed else 1


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
