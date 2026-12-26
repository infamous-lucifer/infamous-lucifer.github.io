#!/usr/bin/env python3
"""Deterministically merge 16 staging JSON files into 12 final pillar JSON banks.

Usage:
    python3 scripts/assemble_banks.py <staging-dir> <out-dir> [--expected-per-sub 100]

Zero prose mutation is performed; question records are copied verbatim.
"""

import argparse
import json
import sys
from pathlib import Path

PILLAR_MAP: list[tuple[str, list[str]]] = [
    ("onpage", ["onpage"]),
    ("tech-speed", ["tech", "cwv", "wp"]),
    ("offpage", ["offpage"]),
    ("local-ecom", ["localecom"]),
    ("geo", ["geo"]),
    ("analytics", ["gsc", "ga4"]),
    ("writing-editorial", ["writing", "b2bwrite"]),
    ("conversion-copy", ["copywrite"]),
    ("content-ops", ["ops"]),
    ("pr-outreach", ["pr-outreach"]),
    ("ecommerce-copy", ["ecommerce-copy"]),
    ("ghostwriting-media", ["ghostwriting-media"]),
]


def load_staging_file(path: Path, expected_count: int) -> list[dict]:
    if not path.is_file():
        raise FileNotFoundError(f"Missing staging file: {path}")
    data = json.loads(path.read_text(encoding="utf-8"))
    if not isinstance(data, dict) or not isinstance(data.get("questions"), list):
        raise ValueError(f"Invalid wrapper format in {path}; expected object with 'questions' list")
    questions = data["questions"]
    if len(questions) != expected_count:
        raise ValueError(
            f"Expected {expected_count} questions in {path.name}, found {len(questions)}"
        )
    return questions


def assemble_banks(staging_dir: Path, out_dir: Path, expected_per_sub: int) -> list[tuple[str, int]]:
    loaded: dict[str, list[dict]] = {}
    seen_ids: dict[str, str] = {}

    for _, subs in PILLAR_MAP:
        for sub in subs:
            src_path = staging_dir / f"{sub}.json"
            questions = load_staging_file(src_path, expected_per_sub)
            for q in questions:
                qid = q.get("id")
                if not isinstance(qid, str) or not qid.strip():
                    raise ValueError(f"Missing/invalid question id in {src_path.name}")
                if qid in seen_ids:
                    raise ValueError(
                        f"Duplicate question id {qid!r} across {seen_ids[qid]} and {src_path.name}"
                    )
                seen_ids[qid] = src_path.name
            loaded[sub] = questions

    out_dir.mkdir(parents=True, exist_ok=True)
    summary: list[tuple[str, int]] = []
    for pillar_id, subs in PILLAR_MAP:
        merged: list[dict] = []
        for sub in subs:
            merged.extend(loaded[sub])
        out_path = out_dir / f"{pillar_id}.json"
        payload = {"pillar": pillar_id, "questions": merged}
        out_path.write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )
        summary.append((pillar_id, len(merged)))

    return summary


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="Merge 16 staging JSON files into 12 pillar banks")
    parser.add_argument("staging_dir", help="Directory containing the 16 <sub-id>.json staging files")
    parser.add_argument("out_dir", help="Output directory for the 12 <pillar-id>.json banks")
    parser.add_argument(
        "--expected-per-sub",
        type=int,
        default=100,
        help="Expected question count per staging file (default: 100)",
    )
    args = parser.parse_args(argv[1:])

    staging_dir = Path(args.staging_dir)
    out_dir = Path(args.out_dir)

    try:
        summary = assemble_banks(staging_dir, out_dir, args.expected_per_sub)
    except Exception as exc:
        print(f"Error assembling banks: {exc}", file=sys.stderr)
        return 1

    total = sum(count for _, count in summary)
    for pillar_id, count in summary:
        print(f"  {pillar_id}.json: {count} questions")
    print(f"Assembled {len(summary)} pillar banks ({total} questions total) into {out_dir}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
