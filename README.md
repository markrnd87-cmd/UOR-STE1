# UOR-STE1

**Universal Object Reference — Simplified Technical English v1**

`uor-ste1` is an open-source Controlled Natural Language (CNL) lexicon, agent instruction skill, and dual-level deterministic linter that bridges informal human or LLM prose (`Markdown`) and formally verified specifications (`LexLean` / `Lean 4`).

It merges the structural clarity discipline of aerospace Simplified Technical English ([`danyuchn/asd-ste100-skill`](https://github.com/danyuchn/asd-ste100-skill)) with the closed, versioned glossary compiler architecture of [`UOR-Foundation/lexlean`](https://github.com/UOR-Foundation/lexlean)—replacing copyright-restricted 1980s aircraft maintenance vocabulary with an open, machine-checkable lexicon purpose-built for formal verification, state machines, and AI agent tool contracts.

---

## Why UOR-STE1 Exists (The Core Explanation)

### 1. Bridging the Two Halves of Controlled Natural Languages

In computational linguistics, Controlled Natural Languages historically split into two disconnected traditions:

1. **Comprehension-oriented CNLs (e.g., ASD-STE100):** Designed so human readers and downstream agents cannot misparse instructions. They enforce short sentences, active voice, explicit actors, and *"one word, one meaning"*—but they have **no formal semantics** and cannot prove that a specification is logically consistent or preserves meaning.
2. **Logic-oriented CNLs (e.g., LexLean):** Designed to compile controlled prose (`.lex.tex`) into a typed Intermediate Representation (IR) and kernel-checked **Lean 4** proofs. They provide mathematical certainty, **but carry high authoring friction**: arbitrary natural language or LLM-generated prose fails parser checks unless carefully hand-written inside strict grammar productions.

**UOR-STE1 unifies both halves into a single pipeline.** Its structural and lexical rules act as a deterministic **pre-compiler normalizer (Pass 0)** that reshapes messy natural prose into atomic, active-voice, closed-lexicon sentences that map cleanly onto LexLean's deterministic grammar.

### 2. Why a New Lexicon Instead of ASD-STE100?

Retrofitting ASD-STE100 directly for AI agents and LexLean runs into two fundamental blockers:

- **Copyright Blindness in Linters:** Because the official ~900-word ASD-STE100 dictionary is under aerospace copyright, open-source linters cannot bundle it. Without a bundled dictionary, a linter is **lexically blind**—it can check regex heuristics (sentence length, passive voice, semicolons), but it cannot verify whether every word belongs to an approved vocabulary or is used in its single permitted part of speech.
- **Domain Mismatch:** ASD-STE100 prioritizes physical maintenance concepts (*lubricate, torque, valve, solvent*) while omitting or banning primitives essential to software, formal logic, and autonomous agents (*verify, parse, invariant, transition, payload, theorem, reflexivity*).

By defining **`uor.ste1.core` as an open-source, Apache-2.0 lexicon**, `uor-ste1` turns *"one word, one part of speech, one meaning"* from a human style guideline into a **deterministic compiler guarantee**.

---

## System Architecture

```text
[ Wild Natural Language / Agent Prompt / System Spec ]
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│ STAGE 1: Glossary-Grounded Normalization (SKILL.md)      │
│  • Splits compound clauses into atomic 1-claim sentences │
│  • Converts passive voice to explicit typed actors       │
│  • Maps open-world synonyms to locked glossary tokens    │
│  • Flags precision trade-offs via "Kept as-is:"          │
└──────────────────────────────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│ STAGE 2: Dual-Stage Deterministic Linter Gate            │
│  • Level 1 (uor-lexicon-lint.py): Verifies TOML/JSON     │
│    invariants + pins uor-addr SHA-256 lockfile digests   │
│  • Level 2 (uor-ste1-lint.py): Validates structural STE  │
│    rules, closed-lexicon tokens, POS, & reports uor-addr │
└──────────────────────────────────────────────────────────┘
                         │
                         ▼
┌──────────────────────────────────────────────────────────┐
│ STAGE 3: LexLean Typed Semantic IR (.lex.tex)            │
│  • Imports \useglossary{uor.ste1.core@1.0.0} + domain    │
│  • Module-local typed expressions & state transitions    │
└───────────────────┬──────────────────┬───────────────────┘
                    │                  │
         (Target A: Formal)     (Target B: Agent/Human)
                    ▼                  ▼
┌───────────────────────────┐  ┌───────────────────────────┐
│ STAGE 4A: Verified Code   │  │ STAGE 4B: Canonical STE   │
│  • Kernel-checked Lean 4  │  │  • Regenerated from IR    │
│  • Zero-axiom attestation │  │  • Zero-drift MCP tool    │
│  • Certified lowering     │  │    contracts for LLMs     │
└───────────────────────────┘  └───────────────────────────┘
```

### Zero-Drift Agent Tool Contracts

In typical AI systems, a tool's **English prompt description** (read by an LLM) and its **runtime implementation** (executed by a server) live in separate places and drift out of sync. With `uor-ste1` paired with LexLean (such as in `lexlean-mcp` task state machines), both the **verified Lean 4 transition logic** and the **UOR-STE1 canonical tool contract** are emitted from the same typed IR digest.

---

## Core Design Principles

### 1. Strict Part-of-Speech (POS) Disjointness
In English, words like *state*, *check*, *call*, *step*, and *transition* frequently act as both nouns and verbs, creating shift/reduce ambiguities in deterministic parsers. `uor.ste1.core` enforces **100% disjoint Noun and Verb surface forms**:
- `state`, `step`, `task`, `request`, `response`, `proof`, and `error` are **NOUN only** (writing *"We state that..."* triggers `uor-ste1/pos-violation`; use **`declare`**).
- `call`, `check`, `verify`, `return`, and `transition` are **VERB only** (writing *"the transition of..."* triggers `uor-ste1/pos-violation`; use **`step`**).

### 2. Contract Verb Disambiguation
Vague specification verbs like **`ensure`** and **`validate`** hide whether a requirement is an input assumption, a runtime boolean test, or a formal proof obligation. UOR-STE1 bans them and redirects authors to four non-overlapping contract verbs:

| Approved Verb | Formal Role | Canonical Example | Replaces Banned Words |
| :--- | :--- | :--- | :--- |
| **`require`** | Input precondition | `The server requires that the task-status is active-status.` | *ensure, must, shall, should* |
| **`check`** | Decidable runtime or lint test | `The server checks the task-status of the task.` | *validate, inspect, audit, ensure* |
| **`verify`** | Formal Lean 4 kernel proof check | `The kernel verifies the state transition.` | *certify, double-check, ensure* |
| **`guarantee`** | Proven postcondition / invariant | `The step guarantees that the store remains valid.` | *promise, preserve, shall maintain* |

### 3. Atomic Sentences & Explicit Actors
- **Max 20 words** per procedural instruction; **max 25 words** per declarative definition or theorem.
- **Active voice only** with an explicit typed actor (`The server`, `The agent`, `The kernel`), with canonical definitions (`is defined as`) exempted.
- **Simple present tense only** (`receives`, `checks`, `transitions`). Present-perfect tense (*"has received"*) and weak modals (*"should"*, *"might"*, *"could"*) are rejected.
- **One claim per sentence**: semicolons (`;`) and dangling list conjunctions (`; and`, `, or`) are rejected.

### 4. The `Kept as-is:` Escape Hatch
Following `asd-ste100-skill`, an author or agent must never silently drop technical precision just to pass a lint check. If a domain concept cannot yet be expressed without losing meaning, register a hyphenated Technical Name in a domain `.toml` glossary (imported via `\useglossary{...}`) or annotate the source with `Kept as-is: <reason>` to signal that the glossary needs an extension.

---

## Dual-Level Deterministic Verification

### Level 1: Lexicon Invariant Verifier (`scripts/uor-lexicon-lint.py`)
Runs against `glossary/*.toml` or canonical `glossary/*.json` before any prose is checked, proving five structural invariants with zero NLP/ML dependencies:

| Rule ID | Invariant Guaranteed |
| :--- | :--- |
| `uor-lex/form-uniqueness` | Every approved surface form maps to at most one lemma. |
| `uor-lex/pos-disjointness` | Approved `NOUN` surface forms and `VERB_*` surface forms have empty intersection. |
| `uor-lex/status-disjointness` | Approved surface forms and unapproved surface forms have empty intersection. |
| `uor-lex/closed-redirects` | Every replacement target in `[[unapproved]]` resolves to an existing approved lemma. |
| `uor-lex/nominalization` | Approved nouns cannot end in `-tion`, `-ment`, `-ance`, or `-ence` (unless explicitly exempted). |

### Content-Addressed Lexicons (`uor-addr`)
Every glossary file ships in both authoring TOML (`glossary/*.toml`) and canonical JSON (`glossary/*.json`), content-addressed using **RFC 8785 JSON Canonicalization Scheme (JCS) + Unicode NFC normalization + SHA-256**—matching [`UOR-Foundation/uor-addr`](https://github.com/UOR-Foundation/uor-addr) (`sha256:<64hex>`).

- **Deterministic Equivalence**: Parsing either `.toml` or `.json` produces the exact same `sha256:<64hex>` address for a lexicon.
- **Linter Provenance Reporting**: Both `uor-lexicon-lint.py` and `uor-ste1-lint.py` report the exact `content_address` of every glossary loaded plus an order-independent `lexicon_set_address` (`[lexicon-set: sha256:...]`), so two reviewers can tell immediately whether their lint results came from the identical lexicon version.
- **Pinned Shipped Addresses (`glossary/lexicon.lock.json`)**:
  - `uor.ste1.core@1.0.0`: `sha256:1531ec8d151ccc6bbb90da7af73427ac69dc1875285a61017dbd1c0b55a99423`
  - `uor.mcp.task@1.0.0`: `sha256:c53580be30d2a0d19b5765c2d54a0b31ce06ec1ac888fe6ef9bb1ee79172b0bb`
  - Combined `lexicon_set_address`: `sha256:7db739cab09bef167276bfb86209f8519d0ede391e38380c2a130ff33b634cda`

### Level 2: Prose & `.lex.tex` Linter (`scripts/uor-ste1-lint.py`)
Validates both CommonMark Markdown (`.md`) and LexLean (`.lex.tex`) modules, automatically loading `\useglossary{...}` packages referenced in LaTeX preambles:

| Rule ID | Check Performed |
| :--- | :--- |
| `uor-ste1/passive-voice` | Flags passive constructions (`is received`, `been settled`) outside `is defined as`. |
| `uor-ste1/present-perfect` | Flags `has`/`have` + participle constructions; requires simple present tense. |
| `uor-ste1/sentence-length` | Enforces 20-word procedural and 25-word declarative sentence ceilings. |
| `uor-ste1/semicolon` | Rejects semicolons; forces splitting compound clauses into atomic sentences. |
| `uor-ste1/dangling-conjunction` | Rejects list items ending in `; and` or `, or`. |
| `uor-ste1/banned-phrase` | Flags multi-word filler (`spin up`, `make sure`, `in order to`, `result in`). |
| `uor-ste1/unapproved-word` | Flags banned words (`ensure`, `utilize`, `handle`, `persist`) and prints exact replacements. |
| `uor-ste1/pos-violation` | Detects nouns used after pronoun/modal subjects (`We state...`) and verbs used after determiners (`the transition...`). |
| `uor-ste1/noun-cluster` | Flags unhyphenated sequences exceeding 3 consecutive nouns. |
| `uor-ste1/unknown-word` | Flags open-world tokens not registered in `uor.ste1.core` or active domain glossaries. |

---

## End-to-End Walkthrough

### Before: Wild Agent Specification (`tests/fixtures/wild_spec.md`)

> When a settlement request is received from an agent, we must first ensure that the task is currently active and hasn't already been settled or cancelled. Utilizing an invalid task ID or attempting to settle a task that has already terminated will result in the request being rejected with an error; otherwise, the server updates the task's state to settled and persists the result. We state that the transition of the task is valid.

Running `uor-ste1-lint.py` flags the passive constructions, present-perfect clauses, 38-word compound sentence, banned words (`ensure`, `Utilizing`, `attempting`, `terminated`, `updates`, `persists`), and POS violations (`We state...`, `the transition...`).

### After: Normalized UOR-STE1 Markdown (`tests/fixtures/normalized_spec.md`)

```markdown
1. The server receives a `settle-request` for a task.
2. The server checks the `task-status` of the task.
3. If the `task-status` is not `active-status`, then the server rejects the `settle-request` and returns an error.
4. If the `task-status` is `active-status`, then the task transitions to `settled-status`.
5. When the task transitions to `settled-status`, the server writes the output to the store.
6. Theorem: If the server accepts the `settle-request`, then the `task-status` before the request is `active-status`.
```

### Lowered LexLean Module (`tests/fixtures/settle_step.lex.tex`)

```latex
\documentclass{article}
\usepackage{lexlean}
\useglossary{uor.ste1.core@1.0.0}
\useglossary{uor.mcp.task@1.0.0}
\noaxioms

\begin{document}
\begin{lexlean}

\begin{definition}[settle\_step]
For every task $t$ and every output $v$:
If the task-status of $t$ is active-status, then settle-step of $t$ and $v$ returns accept-result with settled-status and $v$.
If the task-status of $t$ is not active-status, then settle-step of $t$ and $v$ returns reject-result with status-error.
\end{definition}

\begin{theorem}[settle\_requires\_active]
For every task $t$ and every output $v$:
If settle-step of $t$ and $v$ returns accept-result, then the task-status of $t$ is active-status.
\end{theorem}
\begin{proof}
Check each case of the task-status of $t$.
Close the goal by reflexivity.
\end{proof}

\end{lexlean}
\end{document}
```

---

## Quickstart (Python 3.11+, Zero External Dependencies)

Both CLI tools use only Python's standard library (`tomllib`, `re`, `pathlib`, `argparse`).

### 1. Verify Lexicon Invariants & Content Addresses (Level 1)

```bash
# Verify invariants and check shipped JSON glossaries against the pinned lockfile:
python3 scripts/uor-lexicon-lint.py \
  --check-lock glossary/lexicon.lock.json \
  glossary/uor.ste1.core.json \
  glossary/uor.mcp.task.json

# Regenerate canonical JSON glossaries and update lockfile after editing TOML:
python3 scripts/uor-lexicon-lint.py \
  --emit-json glossary \
  --write-lock glossary/lexicon.lock.json \
  glossary/uor.ste1.core.toml \
  glossary/uor.mcp.task.toml
```

### 2. Lint Markdown Specifications (Level 2)

```bash
# Expected to fail with deterministic diagnostics and lexicon-set uor-addr:
python3 scripts/uor-ste1-lint.py -g glossary/uor.ste1.core.json -g glossary/uor.mcp.task.json tests/fixtures/wild_spec.md

# Expected to pass cleanly (also supports --format json for CI/tooling):
python3 scripts/uor-ste1-lint.py -g glossary/uor.ste1.core.json -g glossary/uor.mcp.task.json tests/fixtures/normalized_spec.md
```

Sample output (both passing and failing runs report the exact `uor-addr` digests used):

```text
OK: 1 file(s) passed all UOR-STE1 structural, lexical, and POS checks. [lexicon-set: sha256:7db739cab09bef167276bfb86209f8519d0ede391e38380c2a130ff33b634cda]
  - uor.ste1.core@1.0.0 (glossary/uor.ste1.core.json): sha256:1531ec8d151ccc6bbb90da7af73427ac69dc1875285a61017dbd1c0b55a99423
  - uor.mcp.task@1.0.0 (glossary/uor.mcp.task.json): sha256:c53580be30d2a0d19b5765c2d54a0b31ce06ec1ac888fe6ef9bb1ee79172b0bb
```

### 3. Lint LexLean Modules (`.lex.tex`)

`uor-ste1-lint.py` automatically resolves `\useglossary{...}` declarations inside `--glossary-dir` (defaulting to `glossary/`, supporting `.toml` and `.json`):

```bash
python3 scripts/uor-ste1-lint.py \
  tests/fixtures/settle_step.lex.tex \
  src/UorSte1/Registry.lex.tex \
  src/UorSte1/Specification.lex.tex
```

---

## Creating a Domain Extension Glossary

To extend `uor.ste1.core` for a specific protocol or module without modifying the core dictionary, create a TOML file in `glossary/<domain>.toml`:

```toml
[lexicon]
id = "uor.my.domain"
version = "1.0.0"
extends = ["uor.ste1.core@1.0.0"]
description = "Technical Names for my protocol"

[[approved]]
lemma = "digest-hash"
pos = "NOUN"
forms = ["digest-hash", "digest-hashes"]
ir_role = "CONTENT_DIGEST"
definition = "A content-addressed SHA-256 digest."
```

Then validate your extension against the core lexicon:

```bash
python3 scripts/uor-lexicon-lint.py glossary/uor.ste1.core.toml glossary/uor.my.domain.toml
```

---

## Using `SKILL.md` with AI Agents

`SKILL.md` is formatted as a drop-in agent skill for Claude Code, Cursor, Codex, and MCP tool-authoring workflows. Point your agent at `SKILL.md` so it:

1. Rewrites ambiguous natural-language specifications into atomic UOR-STE1 sentences.
2. Runs `scripts/uor-ste1-lint.py` iteratively until exit status `0`.
3. Emits `.lex.tex` modules importing `\useglossary{uor.ste1.core@1.0.0}` for formal verification with LexLean.

---

## Repository Layout

```text
uor-ste1/
├── .github/workflows/
│   └── uor-ste1-ci.yml        # GitHub Actions CI for Level 1, uor-addr lock, & Level 2 checks
├── glossary/
│   ├── lexicon.lock.json      # Pinned uor-addr SHA-256 lockfile for shipped glossaries
│   ├── uor.ste1.core.toml     # Core UOR-STE1 dictionary, redirects, and limits
│   ├── uor.ste1.core.json     # Canonical JSON build of uor.ste1.core (uor-addr)
│   ├── uor.mcp.task.toml      # Sample MCP task state-machine domain glossary
│   └── uor.mcp.task.json      # Canonical JSON build of uor.mcp.task (uor-addr)
├── scripts/
│   ├── uor-lexicon-lint.py    # Level 1 formal lexicon verifier & uor-addr generator
│   └── uor-ste1-lint.py       # Level 2 structural, closed-lexicon, and POS linter
├── src/UorSte1/
│   ├── Registry.lex.tex       # Self-hosting LexLean spec of lexicon invariants
│   └── Specification.lex.tex  # Self-hosting LexLean spec of atomic sentence rules
├── tests/fixtures/
│   ├── wild_spec.md           # Unnormalized agent prose (demonstrates lint errors)
│   ├── normalized_spec.md     # UOR-STE1 compliant Markdown fixture
│   └── settle_step.lex.tex    # UOR-STE1 compliant LexLean module fixture
├── .gitignore
├── LICENSE                    # Apache-2.0
├── README.md
└── SKILL.md                   # Agent-facing rewrite & verification skill
```

---

## GitHub Actions CI

Every push and pull request to `main` runs `.github/workflows/uor-ste1-ci.yml`, verifying:
1. All TOML and canonical JSON glossaries satisfy Level 1 invariants and match `glossary/lexicon.lock.json` (`uor-lexicon-lint.py --check-lock`).
2. Normalized Markdown fixtures pass Level 2 checks (`uor-ste1-lint.py`) with reported `uor-addr` digests.
3. All `.lex.tex` modules—including self-hosting `Registry.lex.tex` and `Specification.lex.tex`—pass Level 2 checks.

---

## Related Projects

- [`UOR-Foundation/lexlean`](https://github.com/UOR-Foundation/lexlean) — Controlled Natural Language compiler emitting canonical prose and kernel-checked Lean 4.
- [`UOR-Foundation/uor-addr`](https://github.com/UOR-Foundation/uor-addr) — Canonical JCS + SHA-256 content addressing for UOR JSON artifacts.
- [`danyuchn/asd-ste100-skill`](https://github.com/danyuchn/asd-ste100-skill) — Agent skill and structural linter for ASD-STE100 Simplified Technical English.

---

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE).
