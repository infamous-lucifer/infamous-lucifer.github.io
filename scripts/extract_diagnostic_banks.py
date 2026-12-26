#!/usr/bin/env python3
"""Extract DOMAINS and BANK JSON verbatim from the standalone diagnostic HTML.

Usage:
    python3 scripts/extract_diagnostic_banks.py <source-html> <staging-dir>

Writes one staging JSON file per sub-domain:
    <staging-dir>/<sub-id>.json -> {"id": "<sub-id>", "questions": [...]}

Zero prose mutation is performed; strings are copied verbatim from BANK JSON.
"""

import json
import re
import sys
from pathlib import Path


def decode_js_json_const(html: str, name: str):
    pattern = re.compile(rf"\b(?:const|let|var)\s+{re.escape(name)}\s*=\s*")
    match = pattern.search(html)
    if not match:
        raise ValueError(f"Could not find JS declaration for '{name}' in source HTML")
    decoder = json.JSONDecoder()
    value, _ = decoder.raw_decode(html, match.end())
    return value


def extract_banks(source_html: Path, staging_dir: Path) -> list[tuple[str, int]]:
    html = source_html.read_text(encoding="utf-8")
    domains = decode_js_json_const(html, "DOMAINS")
    bank = decode_js_json_const(html, "BANK")

    if not isinstance(domains, list) or not isinstance(bank, list):
        raise ValueError("Expected DOMAINS and BANK to be JSON arrays")

    domains_by_id = {d["id"]: d for d in domains}
    grouped: dict[str, list[dict]] = {d["id"]: [] for d in domains}

    for entry in bank:
        sub = entry["d"]
        if sub not in grouped:
            raise ValueError(f"Question {entry.get('id')!r} references unknown domain {sub!r}")

        raw_topic = entry["s"]
        if isinstance(raw_topic, int) and not isinstance(raw_topic, bool):
            subtopics = domains_by_id[sub].get("subtopics", [])
            topic = subtopics[raw_topic]
        else:
            topic = raw_topic

        grouped[sub].append(
            {
                "id": entry["id"],
                "sub": sub,
                "set": entry["p"],
                "topic": topic,
                "q": entry["q"],
                "o": entry["o"],
                "a": entry["a"],
                "e": entry["e"],
            }
        )

    staging_dir.mkdir(parents=True, exist_ok=True)
    summary: list[tuple[str, int]] = []
    for sub, questions in grouped.items():
        out_path = staging_dir / f"{sub}.json"
        payload = {"id": sub, "questions": questions}
        out_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        summary.append((sub, len(questions)))

    return summary


def main(argv: list[str]) -> int:
    if len(argv) != 3:
        print(
            "Usage: python3 scripts/extract_diagnostic_banks.py <source-html> <staging-dir>",
            file=sys.stderr,
        )
        return 2

    source_html = Path(argv[1])
    staging_dir = Path(argv[2])
    if not source_html.is_file():
        print(f"Error: source HTML not found: {source_html}", file=sys.stderr)
        return 1

    try:
        summary = extract_banks(source_html, staging_dir)
    except Exception as exc:
        print(f"Error extracting diagnostic banks: {exc}", file=sys.stderr)
        return 1

    total = sum(count for _, count in summary)
    for sub, count in summary:
        print(f"  {sub}.json: {count} questions")
    print(f"Extracted {len(summary)} files ({total} questions total) into {staging_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
