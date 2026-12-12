#!/usr/bin/env python3
"""
uor-lexicon-lint.py — Level 1 Formal Lexicon Invariant Verifier for UOR-STE1.

Verifies that a UOR-STE1 core lexicon and any domain extension glossaries satisfy:
  1. [uor-lex/form-uniqueness]: Every approved surface form maps to exactly 1 lemma.
  2. [uor-lex/pos-disjointness]: Noun surface forms and Verb surface forms are 100% disjoint.
  3. [uor-lex/status-disjointness]: Approved forms and Unapproved forms are 100% disjoint.
  4. [uor-lex/closed-redirects]: Every replacement target in [[unapproved]] exists as an approved lemma.
  5. [uor-lex/no-nominalizations]: Approved nouns do not duplicate approved verbs via -tion/-ment/-ance suffixes.
"""

import argparse
import sys
import tomllib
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


def load_lexicons(paths: list[Path]) -> tuple[list[dict], list[dict], list[str]]:
    approved = []
    unapproved = []
    errors = []
    for p in paths:
        try:
            with open(p, "rb") as f:
                data = tomllib.load(f)
        except Exception as exc:
            errors.append(f"{p}:1 [uor-lex/parse-error]: Failed to parse TOML: {exc}")
            continue
        lex_id = data.get("lexicon", {}).get("id", p.stem)
        for entry in data.get("approved", []):
            entry["_source"] = f"{p} ({lex_id})"
            approved.append(entry)
        for entry in data.get("unapproved", []):
            entry["_source"] = f"{p} ({lex_id})"
            unapproved.append(entry)
    return approved, unapproved, errors


def verify_lexicon(paths: list[Path]) -> list[str]:
    approved, unapproved, errors = load_lexicons(paths)
    if errors:
        return errors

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

    return errors


def main() -> int:
    parser = argparse.ArgumentParser(description="Verify UOR-STE1 lexicon TOML invariants.")
    parser.add_argument("glossaries", nargs="+", type=Path, help="Path(s) to glossary .toml files")
    args = parser.parse_args()

    errors = verify_lexicon(args.glossaries)
    if errors:
        for err in errors:
            print(err, file=sys.stderr)
        print(f"\nFAILED: {len(errors)} lexicon invariant violation(s) found.", file=sys.stderr)
        return 1

    approved, unapproved, _ = load_lexicons(args.glossaries)
    total_forms = sum(len(e.get("forms", [])) for e in approved)
    print(
        f"OK: Verified {len(args.glossaries)} glossary file(s) "
        f"({len(approved)} approved lemmas, {total_forms} surface forms, "
        f"{len(unapproved)} unapproved redirects). Zero POS or status collisions."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
