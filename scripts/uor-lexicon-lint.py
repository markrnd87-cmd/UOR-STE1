#!/usr/bin/env python3
"""
uor-lexicon-lint.py — Level 1 Formal Lexicon Invariant Verifier for UOR-STE1.

Supports both .toml and canonical .json glossaries, computes uor-addr compatible
JCS (RFC 8785) + Unicode NFC SHA-256 content addresses (sha256:<64hex>), and
optionally emits canonical JSON glossaries or verifies/writes a lockfile.

Verifies that a UOR-STE1 core lexicon and any domain extension glossaries satisfy:
  1. [uor-lex/form-uniqueness]: Every approved surface form maps to exactly 1 lemma.
  2. [uor-lex/pos-disjointness]: Noun surface forms and Verb surface forms are 100% disjoint.
  3. [uor-lex/status-disjointness]: Approved forms and Unapproved forms are 100% disjoint.
  4. [uor-lex/closed-redirects]: Every replacement target in [[unapproved]] exists as an approved lemma.
  5. [uor-lex/no-nominalizations]: Approved nouns do not duplicate approved verbs via -tion/-ment/-ance suffixes.
"""

import argparse
import hashlib
import json
import sys
import tomllib
import unicodedata
from pathlib import Path

ALLOWED_POS = {
    "DETERMINER",
    "PREPOSITION",
    "CONJUNCTION",
    "ADVERB",
    "COPULA",
    "VERB_TRANSITIVE",
    "VERB_INTRANSITIVE",
    "NOUN",
    "ADJECTIVE",
}

NOMINALIZATION_EXEMPTIONS = {
    "definition",
    "condition",
    "transition",
    "sentence",
    "sentences",
}


def nfc_normalize(value):
    """Recursively normalize all strings in a JSON-compatible structure to Unicode NFC."""
    if isinstance(value, str):
        return unicodedata.normalize("NFC", value)
    if isinstance(value, list):
        return [nfc_normalize(item) for item in value]
    if isinstance(value, dict):
        return {unicodedata.normalize("NFC", k): nfc_normalize(v) for k, v in value.items()}
    return value


def jcs_canonicalize(value) -> str:
    """
    Serialize a JSON-compatible value into RFC 8785 JSON Canonicalization Scheme (JCS)
    with Unicode NFC normalization and UTF-16 code unit key ordering.
    """
    norm = nfc_normalize(value)

    def _encode(v) -> str:
        if v is None:
            return "null"
        if isinstance(v, bool):
            return "true" if v else "false"
        if isinstance(v, int):
            return str(v)
        if isinstance(v, float):
            return json.dumps(v, allow_nan=False)
        if isinstance(v, str):
            return json.dumps(v, ensure_ascii=False)
        if isinstance(v, list):
            return "[" + ",".join(_encode(item) for item in v) + "]"
        if isinstance(v, dict):
            sorted_keys = sorted(v.keys(), key=lambda k: k.encode("utf-16-be"))
            parts = [json.dumps(k, ensure_ascii=False) + ":" + _encode(v[k]) for k in sorted_keys]
            return "{" + ",".join(parts) + "}"
        raise TypeError(f"Unsupported type for JCS canonicalization: {type(v)}")

    return _encode(norm)


def compute_uor_addr(value) -> str:
    """Compute canonical uor-addr label ('sha256:<64hex>') via JCS + NFC."""
    canonical = jcs_canonicalize(value)
    digest = hashlib.sha256(canonical.encode("utf-8")).hexdigest()
    return f"sha256:{digest}"


def canonical_lexicon_payload(raw_data: dict, fallback_id: str) -> dict:
    """Extract the deterministic semantic lexicon payload (free of transient metadata)."""
    lex_meta = raw_data.get("lexicon", {})
    lex_obj = {
        "id": str(lex_meta.get("id", fallback_id)),
        "version": str(lex_meta.get("version", "1.0.0")),
        "description": str(lex_meta.get("description", "")),
    }
    if "extends" in lex_meta and lex_meta["extends"]:
        lex_obj["extends"] = [str(x) for x in lex_meta["extends"]]

    payload: dict = {"lexicon": lex_obj}

    if "limits" in raw_data and raw_data["limits"]:
        limits = raw_data["limits"]
        payload["limits"] = {
            "procedural_max_words": int(limits.get("procedural_max_words", 20)),
            "declarative_max_words": int(limits.get("declarative_max_words", 25)),
            "max_noun_cluster": int(limits.get("max_noun_cluster", 3)),
        }

    approved = []
    for entry in raw_data.get("approved", []):
        approved.append(
            {
                "lemma": str(entry.get("lemma", "")),
                "pos": str(entry.get("pos", "")),
                "forms": [str(f) for f in entry.get("forms", [])],
                "ir_role": str(entry.get("ir_role", "")),
                "definition": str(entry.get("definition", "")),
            }
        )
    payload["approved"] = approved

    unapproved = []
    for entry in raw_data.get("unapproved", []):
        unapproved.append(
            {
                "word": str(entry.get("word", "")),
                "forms": [str(f) for f in entry.get("forms", [])],
                "reason": str(entry.get("reason", "")),
                "replacements": [
                    {"word": str(r.get("word", "")), "when": str(r.get("when", ""))}
                    for r in entry.get("replacements", [])
                ],
            }
        )
    payload["unapproved"] = unapproved

    banned = []
    for bp in raw_data.get("banned_phrases", []):
        banned.append(
            {
                "phrase": str(bp.get("phrase", "")),
                "replacement": str(bp.get("replacement", "")),
            }
        )
    payload["banned_phrases"] = banned

    return payload


def compute_lexicon_set_address(lexicon_records: list[dict]) -> str:
    """Order-independent uor-addr for the active set of glossaries."""
    ordered = sorted(
        [
            {
                "id": rec["id"],
                "version": rec["version"],
                "content_address": rec["content_address"],
            }
            for rec in lexicon_records
        ],
        key=lambda r: (r["id"], r["version"], r["content_address"]),
    )
    return compute_uor_addr({"lexicon_set": ordered})


def load_raw_glossary(path: Path) -> dict:
    if path.suffix.lower() == ".json":
        with open(path, "r", encoding="utf-8") as f:
            return json.load(f)
    with open(path, "rb") as f:
        return tomllib.load(f)


def load_lexicons(paths: list[Path]) -> tuple[list[dict], list[dict], list[dict], list[str]]:
    approved = []
    unapproved = []
    records = []
    errors = []
    for p in paths:
        try:
            raw_data = load_raw_glossary(p)
        except Exception as exc:
            errors.append(f"{p}:1 [uor-lex/parse-error]: Failed to parse glossary: {exc}")
            continue
        payload = canonical_lexicon_payload(raw_data, p.stem)
        addr = compute_uor_addr(payload)
        lex_id = payload["lexicon"]["id"]
        lex_ver = payload["lexicon"]["version"]
        records.append(
            {
                "id": lex_id,
                "version": lex_ver,
                "path": str(p),
                "content_address": addr,
                "payload": payload,
            }
        )

        for entry in payload["approved"]:
            entry_copy = dict(entry)
            entry_copy["_source"] = f"{p} ({lex_id}@{lex_ver}, {addr[:19]}...)"
            approved.append(entry_copy)
        for entry in payload["unapproved"]:
            entry_copy = dict(entry)
            entry_copy["_source"] = f"{p} ({lex_id}@{lex_ver}, {addr[:19]}...)"
            unapproved.append(entry_copy)
    return approved, unapproved, records, errors


def verify_lexicon(paths: list[Path]) -> tuple[list[str], list[dict]]:
    approved, unapproved, records, errors = load_lexicons(paths)
    if errors:
        return errors, records

    approved_lemmas: dict[str, dict] = {}
    form_to_entry: dict[str, dict] = {}
    noun_forms: set[str] = set()
    verb_forms: set[str] = set()

    for entry in approved:
        lemma = entry.get("lemma", "").strip().lower()
        pos = entry.get("pos", "").strip()
        forms = [f.strip().lower() for f in entry.get("forms", [])]
        src = entry["_source"]

        if not lemma or not forms:
            errors.append(f"{src} [uor-lex/missing-fields]: Entry '{lemma}' is missing 'lemma' or 'forms'.")
            continue

        if pos not in ALLOWED_POS:
            errors.append(f"{src} [uor-lex/invalid-pos]: Lemma '{lemma}' has invalid POS '{pos}'.")

        if lemma in approved_lemmas:
            prev_src = approved_lemmas[lemma]["_source"]
            errors.append(
                f"{src} [uor-lex/duplicate-lemma]: Lemma '{lemma}' already defined in {prev_src}."
            )
        approved_lemmas[lemma] = entry

        for form in forms:
            if form in form_to_entry and form_to_entry[form]["lemma"] != lemma:
                prev = form_to_entry[form]
                errors.append(
                    f"{src} [uor-lex/form-collision]: Surface form '{form}' (lemma '{lemma}', {pos}) "
                    f"collides with lemma '{prev['lemma']}' ({prev['pos']}) in {prev['_source']}."
                )
            form_to_entry[form] = entry

            if pos == "NOUN":
                noun_forms.add(form)
            elif pos.startswith("VERB_"):
                verb_forms.add(form)

    for form in sorted(noun_forms & verb_forms):
        errors.append(
            f"[uor-lex/pos-disjointness]: Form '{form}' is registered as both NOUN and VERB."
        )

    for form in sorted(noun_forms):
        if form in NOMINALIZATION_EXEMPTIONS:
            continue
        if form.endswith(("tion", "ment", "ance", "ence")):
            errors.append(
                f"[uor-lex/nominalization]: Approved noun '{form}' has nominalization suffix "
                f"(-tion/-ment/-ance). Prefer an active verb or concrete noun."
            )

    for entry in unapproved:
        word = entry.get("word", "").strip().lower()
        forms = [f.strip().lower() for f in entry.get("forms", [])]
        replacements = entry.get("replacements", [])
        src = entry["_source"]

        for form in forms:
            if form in form_to_entry:
                app = form_to_entry[form]
                errors.append(
                    f"{src} [uor-lex/status-disjointness]: Unapproved form '{form}' (under '{word}') "
                    f"is also listed as APPROVED under lemma '{app['lemma']}' in {app['_source']}."
                )

        if not replacements:
            errors.append(
                f"{src} [uor-lex/empty-redirect]: Unapproved word '{word}' has no replacements."
            )

        for rep in replacements:
            target = rep.get("word", "").strip().lower()
            if target not in approved_lemmas:
                errors.append(
                    f"{src} [uor-lex/broken-redirect]: Unapproved word '{word}' redirects to "
                    f"'{target}', which is NOT an approved lemma."
                )

    return errors, records


def check_lockfile(lock_path: Path, records: list[dict], set_addr: str) -> list[str]:
    errors = []
    try:
        lock_data = json.loads(lock_path.read_text(encoding="utf-8"))
    except Exception as exc:
        return [f"{lock_path}:1 [uor-lex/lock-read-error]: Failed to read lockfile: {exc}"]

    locked_entries = {
        (e["id"], e["version"]): e["content_address"]
        for e in lock_data.get("lexicons", [])
    }

    for rec in records:
        key = (rec["id"], rec["version"])
        expected = locked_entries.get(key)
        if expected is None:
            errors.append(
                f"{lock_path} [uor-lex/lock-missing]: Lexicon '{rec['id']}@{rec['version']}' is not recorded in lockfile."
            )
        elif expected != rec["content_address"]:
            errors.append(
                f"{lock_path} [uor-lex/lock-mismatch]: '{rec['id']}@{rec['version']}' content address "
                f"{rec['content_address']} does not match lockfile {expected}."
            )

    expected_set = lock_data.get("lexicon_set_address")
    if expected_set and expected_set != set_addr and len(records) == len(locked_entries):
        errors.append(
            f"{lock_path} [uor-lex/lock-set-mismatch]: Lexicon set address {set_addr} does not match lockfile {expected_set}."
        )
    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify UOR-STE1 lexicon invariants and uor-addr digests.")
    parser.add_argument("glossaries", nargs="+", type=Path, help="Path(s) to glossary .toml or .json files")
    parser.add_argument("--emit-json", type=Path, default=None, help="Directory to write canonical JCS .json glossaries")
    parser.add_argument("--write-lock", type=Path, default=None, help="Write lexicon.lock.json with uor-addr digests")
    parser.add_argument("--check-lock", type=Path, default=None, help="Verify loaded glossaries match lockfile uor-addr digests")
    parser.add_argument("--format", choices=["text", "json"], default="text", help="Output format")
    args = parser.parse_args()

    errors, records = verify_lexicon(args.glossaries)
    set_addr = compute_lexicon_set_address(records) if records else ""

    if not errors and args.check_lock:
        errors.extend(check_lockfile(args.check_lock, records, set_addr))

    if not errors and args.emit_json:
        args.emit_json.mkdir(parents=True, exist_ok=True)
        for rec in records:
            out_file = args.emit_json / f"{rec['id']}.json"
            out_file.write_text(jcs_canonicalize(rec["payload"]) + "\n", encoding="utf-8")

    if not errors and args.write_lock:
        lock_payload = {
            "schema": "uor.ste1.lexicon.lock/1",
            "algorithm": "uor-addr/jcs-rfc8785-nfc-sha256",
            "lexicon_set_address": set_addr,
            "lexicons": [
                {
                    "id": rec["id"],
                    "version": rec["version"],
                    "source": rec["path"],
                    "content_address": rec["content_address"],
                }
                for rec in sorted(records, key=lambda r: (r["id"], r["version"]))
            ],
        }
        args.write_lock.write_text(json.dumps(lock_payload, indent=2) + "\n", encoding="utf-8")

    approved, unapproved, _, _ = load_lexicons(args.glossaries)
    total_forms = sum(len(e.get("forms", [])) for e in approved)

    if args.format == "json":
        report = {
            "passed": len(errors) == 0,
            "algorithm": "uor-addr/jcs-rfc8785-nfc-sha256",
            "lexicon_set_address": set_addr,
            "lexicons": [
                {
                    "id": r["id"],
                    "version": r["version"],
                    "path": r["path"],
                    "content_address": r["content_address"],
                }
                for r in records
            ],
            "approved_lemmas": len(approved),
            "surface_forms": total_forms,
            "unapproved_redirects": len(unapproved),
            "errors": errors,
        }
        print(json.dumps(report, indent=2))
        return 1 if errors else 0

    if errors:
        for err in errors:
            print(err, file=sys.stderr)
        print(f"\nFAILED: {len(errors)} lexicon invariant violation(s) found.", file=sys.stderr)
        return 1

    print(
        f"OK: Verified {len(args.glossaries)} glossary file(s) "
        f"({len(approved)} approved lemmas, {total_forms} surface forms, "
        f"{len(unapproved)} unapproved redirects). Zero POS or status collisions."
    )
    print(f"Lexicon Set uor-addr: {set_addr}")
    for rec in records:
        print(f"  - {rec['id']}@{rec['version']} ({rec['path']}): {rec['content_address']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
