#!/usr/bin/env python3
"""
uor-ste1-lint.py — Level 2 Structural & Lexical Linter for UOR-STE1 (.md and .lex.tex).

Combines ASD-STE100 structural linting with UOR-STE1 deterministic closed-lexicon
and Part-of-Speech (POS) verification, and reports the exact uor-addr content
address (JCS RFC 8785 + Unicode NFC + SHA-256) of every lexicon file used.
"""

import argparse
import hashlib
import json
import re
import sys
import tomllib
import unicodedata
from dataclasses import dataclass
from pathlib import Path

PASSIVE_RE = re.compile(
    r"\b(is|are|was|were|be|been|being)\s+(?:not\s+|already\s+|currently\s+)?"
    r"([a-z]+ed|written|sent|read|proven|shown|done|made|taken|given|found|known|seen|set|run)\b",
    re.IGNORECASE,
)

PRESENT_PERFECT_RE = re.compile(
    r"\b(has|have|hasn't|haven't)\s+(?:not\s+|already\s+|been\s+)?([a-z]+ed|written|sent|read|proven|done|made|taken|given|gone|run)\b",
    re.IGNORECASE,
)

CANONICAL_PASSIVE_EXEMPTIONS = {
    "is defined as",
    "are defined as",
}

PRONOUN_SUBJECTS = {"we", "i", "you", "they", "he", "she", "it", "who", "which"}
MODAL_AUXILIARIES = {"will", "would", "can", "could", "shall", "should", "may", "might", "must", "do", "does", "did"}

USEGLOSSARY_RE = re.compile(r"\\useglossary\{([^}@]+)(?:@[^}]+)?\}")
LATEX_ENV_TAG_RE = re.compile(r"\\(?:begin|end)\{[^}]+\}(?:\[[^\]]*\])?")
LATEX_MATH_RE = re.compile(r"\$([^$]+)\$")
INLINE_CODE_RE = re.compile(r"`([^`]+)`")
TOKEN_RE = re.compile(r"[A-Za-z][A-Za-z0-9'-]*")


def _nfc_normalize(value):
    if isinstance(value, str):
        return unicodedata.normalize("NFC", value)
    if isinstance(value, list):
        return [_nfc_normalize(item) for item in value]
    if isinstance(value, dict):
        return {unicodedata.normalize("NFC", k): _nfc_normalize(v) for k, v in value.items()}
    return value


def _jcs_canonicalize(value) -> str:
    norm = _nfc_normalize(value)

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


def _compute_uor_addr(value) -> str:
    return f"sha256:{hashlib.sha256(_jcs_canonicalize(value).encode('utf-8')).hexdigest()}"


def _canonical_lexicon_payload(raw_data: dict, fallback_id: str) -> dict:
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

    payload["approved"] = [
        {
            "lemma": str(e.get("lemma", "")),
            "pos": str(e.get("pos", "")),
            "forms": [str(f) for f in e.get("forms", [])],
            "ir_role": str(e.get("ir_role", "")),
            "definition": str(e.get("definition", "")),
        }
        for e in raw_data.get("approved", [])
    ]
    payload["unapproved"] = [
        {
            "word": str(e.get("word", "")),
            "forms": [str(f) for f in e.get("forms", [])],
            "reason": str(e.get("reason", "")),
            "replacements": [
                {"word": str(r.get("word", "")), "when": str(r.get("when", ""))}
                for r in e.get("replacements", [])
            ],
        }
        for e in raw_data.get("unapproved", [])
    ]
    payload["banned_phrases"] = [
        {"phrase": str(bp.get("phrase", "")), "replacement": str(bp.get("replacement", ""))}
        for bp in raw_data.get("banned_phrases", [])
    ]
    return payload


@dataclass
class Diagnostic:
    path: Path
    line: int
    rule: str
    message: str

    def format(self) -> str:
        return f"{self.path}:{self.line} [{self.rule}]: {self.message}"


class UorSte1Linter:
    def __init__(self, glossary_paths: list[Path], glossary_dir: Path, strict_unknown: bool = True):
        self.glossary_dir = glossary_dir
        self.strict_unknown = strict_unknown
        self.loaded_ids: set[str] = set()
        self.loaded_records: list[dict] = []
        self.form_to_approved: dict[str, dict] = {}
        self.form_to_unapproved: dict[str, dict] = {}
        self.banned_phrases: list[dict] = []
        self.procedural_max = 20
        self.declarative_max = 25
        self.max_noun_cluster = 3

        for p in glossary_paths:
            self.load_glossary_file(p)

    def load_glossary_file(self, path: Path) -> None:
        if path.suffix.lower() == ".json":
            with open(path, "r", encoding="utf-8") as f:
                raw_data = json.load(f)
        else:
            with open(path, "rb") as f:
                raw_data = tomllib.load(f)

        payload = _canonical_lexicon_payload(raw_data, path.stem)
        lex_id = payload["lexicon"]["id"]
        if lex_id in self.loaded_ids:
            return
        self.loaded_ids.add(lex_id)

        addr = _compute_uor_addr(payload)
        self.loaded_records.append(
            {
                "id": lex_id,
                "version": payload["lexicon"]["version"],
                "path": str(path),
                "content_address": addr,
            }
        )

        limits = payload.get("limits", {})
        self.procedural_max = limits.get("procedural_max_words", self.procedural_max)
        self.declarative_max = limits.get("declarative_max_words", self.declarative_max)
        self.max_noun_cluster = limits.get("max_noun_cluster", self.max_noun_cluster)

        for entry in payload["approved"]:
            for form in entry.get("forms", []):
                self.form_to_approved[form.lower()] = entry

        for entry in payload["unapproved"]:
            for form in entry.get("forms", []):
                self.form_to_unapproved[form.lower()] = entry

        for bp in payload["banned_phrases"]:
            self.banned_phrases.append(bp)

    def lexicon_set_address(self) -> str:
        ordered = sorted(
            [
                {
                    "id": r["id"],
                    "version": r["version"],
                    "content_address": r["content_address"],
                }
                for r in self.loaded_records
            ],
            key=lambda r: (r["id"], r["version"], r["content_address"]),
        )
        return _compute_uor_addr({"lexicon_set": ordered})

    def auto_load_tex_glossaries(self, text: str) -> None:
        for match in USEGLOSSARY_RE.finditer(text):
            lex_id = match.group(1).strip()
            if lex_id not in self.loaded_ids:
                toml_candidate = self.glossary_dir / f"{lex_id}.toml"
                json_candidate = self.glossary_dir / f"{lex_id}.json"
                if toml_candidate.exists():
                    self.load_glossary_file(toml_candidate)
                elif json_candidate.exists():
                    self.load_glossary_file(json_candidate)

    def extract_prose_lines(self, path: Path, text: str) -> list[tuple[int, str, bool]]:
        is_tex = path.suffix.lower() == ".tex" or path.name.endswith(".lex.tex")
        if is_tex:
            self.auto_load_tex_glossaries(text)

        lines = text.splitlines()
        extracted: list[tuple[int, str, bool]] = []
        in_fence = False
        in_lexlean = not is_tex
        is_declarative = False

        for idx, raw_line in enumerate(lines, start=1):
            stripped = raw_line.strip()

            if not is_tex:
                if stripped.startswith("```"):
                    in_fence = not in_fence
                    continue
                if in_fence or not stripped:
                    continue
                if stripped.startswith(("#", "<!--", "Kept as-is:")):
                    continue
                cleaned = re.sub(r"^(?:[-*+]|\d+\.)\s+", "", stripped)
                decl_line = cleaned.lower().startswith(
                    ("theorem:", "definition:", "lemma:", "invariant:")
                ) or stripped.lower().startswith("- **verified guarantee")
                cleaned = re.sub(r"^\*\*[^*]+\*\*\s*", "", cleaned)
                cleaned = re.sub(
                    r"^(?:Theorem|Definition|Lemma|Invariant):\s*", "", cleaned, flags=re.IGNORECASE
                )
                extracted.append((idx, cleaned, decl_line))
            else:
                if "\\begin{lexlean}" in stripped:
                    in_lexlean = True
                    continue
                if "\\end{lexlean}" in stripped:
                    in_lexlean = False
                    continue
                if not in_lexlean or not stripped or stripped.startswith("%"):
                    continue
                if (
                    "\\begin{theorem}" in stripped
                    or "\\begin{definition}" in stripped
                    or "\\begin{lemma}" in stripped
                ):
                    is_declarative = True
                elif "\\begin{proof}" in stripped:
                    is_declarative = False
                cleaned = LATEX_ENV_TAG_RE.sub("", stripped).strip()
                if not cleaned or cleaned.startswith("\\"):
                    continue
                extracted.append((idx, cleaned, is_declarative))

        return extracted

    def lint_file(self, path: Path) -> list[Diagnostic]:
        text = path.read_text(encoding="utf-8")
        prose_lines = self.extract_prose_lines(path, text)
        diags: list[Diagnostic] = []

        for line_no, line, is_decl in prose_lines:
            if re.search(r"[;,]\s+(?:and|or)\.?$", line, re.IGNORECASE):
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/dangling-conjunction",
                        "List item ends with a dangling conjunction ('; and' / ', or'). Make each item self-contained.",
                    )
                )

            if ";" in line:
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/semicolon",
                        "Semicolon detected. Split compound clauses into separate atomic sentences.",
                    )
                )

            norm_line = LATEX_MATH_RE.sub(" XVARX ", line)
            norm_line = INLINE_CODE_RE.sub(" XCODEX ", norm_line)

            lower_line = norm_line.lower()
            for bp in self.banned_phrases:
                phrase = bp["phrase"].lower()
                if re.search(r"\b" + re.escape(phrase) + r"\b", lower_line):
                    diags.append(
                        Diagnostic(
                            path,
                            line_no,
                            "uor-ste1/banned-phrase",
                            f"Banned phrase '{bp['phrase']}' -> Replace with: {bp['replacement']}.",
                        )
                    )

            line_for_passive = lower_line
            for exempt in CANONICAL_PASSIVE_EXEMPTIONS:
                line_for_passive = line_for_passive.replace(exempt, "")
            for pm in PASSIVE_RE.finditer(line_for_passive):
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/passive-voice",
                        f"Passive construction '{pm.group(0)}' -> Rewrite in active voice with an explicit typed actor.",
                    )
                )

            for ppm in PRESENT_PERFECT_RE.finditer(lower_line):
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/present-perfect",
                        f"Present-perfect tense '{ppm.group(0)}' -> Use simple present tense.",
                    )
                )

            sentences = [s.strip() for s in re.split(r"[.!?]+", norm_line) if s.strip()]
            for sent in sentences:
                raw_tokens = TOKEN_RE.findall(sent)
                word_count = len(raw_tokens)
                limit = self.declarative_max if is_decl else self.procedural_max
                mode_label = "declarative" if is_decl else "procedural"

                if word_count > limit:
                    diags.append(
                        Diagnostic(
                            path,
                            line_no,
                            "uor-ste1/sentence-length",
                            f"Sentence has {word_count} words (max {limit} for {mode_label} sentences). Split into atomic sentences.",
                        )
                    )

                self._lint_tokens(path, line_no, raw_tokens, diags)

        return diags

    def _lint_tokens(self, path: Path, line_no: int, tokens: list[str], diags: list[Diagnostic]) -> None:
        consecutive_nouns: list[str] = []

        for i, tok in enumerate(tokens):
            if tok in ("XVARX", "XCODEX") or (len(tok) == 1 and tok.isalpha() and tok.lower() != "a"):
                consecutive_nouns.clear()
                continue

            low = tok.lower()
            prev_low = tokens[i - 1].lower() if i > 0 else ""

            if low in self.form_to_unapproved:
                entry = self.form_to_unapproved[low]
                reps = ", ".join(
                    f"'{r['word']}' (when {r['when']})" for r in entry.get("replacements", [])
                )
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/unapproved-word",
                        f"Unapproved word '{tok}' ({entry.get('reason', '')}) -> Replace with: {reps}.",
                    )
                )
                consecutive_nouns.clear()
                continue

            if low in self.form_to_approved:
                entry = self.form_to_approved[low]
                pos = entry["pos"]

                if pos == "NOUN":
                    if prev_low in PRONOUN_SUBJECTS or prev_low in MODAL_AUXILIARIES:
                        diags.append(
                            Diagnostic(
                                path,
                                line_no,
                                "uor-ste1/pos-violation",
                                f"'{tok}' is approved as a NOUN only, but appears in a VERB position after '{tokens[i-1]}'.",
                            )
                        )
                    consecutive_nouns.append(tok)
                    if len(consecutive_nouns) > self.max_noun_cluster:
                        cluster_str = " ".join(consecutive_nouns)
                        diags.append(
                            Diagnostic(
                                path,
                                line_no,
                                "uor-ste1/noun-cluster",
                                f"Noun cluster '{cluster_str}' exceeds {self.max_noun_cluster} nouns. Hyphenate and register as a Technical Name in \\useglossary.",
                            )
                        )
                else:
                    consecutive_nouns.clear()

                if pos.startswith("VERB_") and prev_low in (
                    "the",
                    "a",
                    "an",
                    "every",
                    "each",
                    "some",
                    "this",
                    "that",
                    "no",
                ):
                    diags.append(
                        Diagnostic(
                            path,
                            line_no,
                            "uor-ste1/pos-violation",
                            f"'{tok}' is approved as a {pos} only, but appears in a NOUN position after determiner '{tokens[i-1]}'.",
                        )
                    )
                continue

            consecutive_nouns.clear()
            if self.strict_unknown:
                diags.append(
                    Diagnostic(
                        path,
                        line_no,
                        "uor-ste1/unknown-word",
                        f"Word '{tok}' is not in UOR-STE1 Core or active glossaries. Use an approved core word or register '{low}' in \\useglossary.",
                    )
                )


def main() -> int:
    parser = argparse.ArgumentParser(description="Lint Markdown and .lex.tex files against UOR-STE1 rules.")
    parser.add_argument("files", nargs="+", type=Path, help="Input .md or .lex.tex file(s)")
    parser.add_argument(
        "--glossary",
        "-g",
        action="append",
        type=Path,
        default=[],
        help="Path to glossary .toml or .json file (defaults to glossary/uor.ste1.core.toml)",
    )
    parser.add_argument(
        "--glossary-dir",
        type=Path,
        default=Path("glossary"),
        help="Directory to auto-resolve \\useglossary{...} packages",
    )
    parser.add_argument(
        "--allow-unknown",
        action="store_true",
        help="Do not flag unknown open-world words outside the glossary",
    )
    parser.add_argument(
        "--format",
        choices=["text", "json"],
        default="text",
        help="Output format",
    )
    args = parser.parse_args()

    glossaries = args.glossary
    default_core_toml = args.glossary_dir / "uor.ste1.core.toml"
    default_core_json = args.glossary_dir / "uor.ste1.core.json"
    if not glossaries:
        if default_core_toml.exists():
            glossaries = [default_core_toml]
        elif default_core_json.exists():
            glossaries = [default_core_json]

    linter = UorSte1Linter(
        glossary_paths=glossaries,
        glossary_dir=args.glossary_dir,
        strict_unknown=not args.allow_unknown,
    )

    all_diags: list[Diagnostic] = []
    for fpath in args.files:
        all_diags.extend(linter.lint_file(fpath))

    set_addr = linter.lexicon_set_address()

    if args.format == "json":
        payload = {
            "passed": len(all_diags) == 0,
            "algorithm": "uor-addr/jcs-rfc8785-nfc-sha256",
            "lexicon_set_address": set_addr,
            "lexicons": linter.loaded_records,
            "diagnostics": [
                {
                    "path": str(d.path),
                    "line": d.line,
                    "rule": d.rule,
                    "message": d.message,
                }
                for d in all_diags
            ],
        }
        print(json.dumps(payload, indent=2))
        return 1 if all_diags else 0

    if all_diags:
        for d in all_diags:
            print(d.format(), file=sys.stderr)
        print(
            f"\nFAILED: {len(all_diags)} UOR-STE1 violation(s) found. [lexicon-set: {set_addr}]",
            file=sys.stderr,
        )
        for rec in linter.loaded_records:
            print(f"  - {rec['id']}@{rec['version']}: {rec['content_address']}", file=sys.stderr)
        return 1

    print(
        f"OK: {len(args.files)} file(s) passed all UOR-STE1 structural, lexical, and POS checks. "
        f"[lexicon-set: {set_addr}]"
    )
    for rec in linter.loaded_records:
        print(f"  - {rec['id']}@{rec['version']} ({rec['path']}): {rec['content_address']}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
