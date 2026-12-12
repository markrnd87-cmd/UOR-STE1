---
name: uor-ste1
description: >
  Rewrite ambiguous agent prompts, tool contracts, and system specifications
  into UOR-STE1 Controlled Natural Language, verify compliance with
  uor-ste1-lint.py, and lower directly into LexLean (.lex.tex) modules.
---

# UOR-STE1 Specification & Rewrite Skill

Use this skill whenever authoring or normalizing agent tool contracts, MCP server specifications, safety invariants, or `.lex.tex` formal prose.

## Core Principles

1. **One Word, One Part of Speech, One Meaning**
   - Use only approved tokens from `glossary/uor.ste1.core.toml` and any active domain glossary imported via `\useglossary{...}`.
   - Never use an approved NOUN (such as `state`, `step`, `task`, `request`, `proof`) as a verb.
   - Never use an approved VERB (such as `call`, `check`, `return`, `transition`) as a noun.

2. **Atomic Sentences & Explicit Actors**
   - Keep procedural instructions to at most 20 words and declarative theorems or definitions to at most 25 words.
   - Write in active voice with an explicit typed actor (`The server`, `The agent`, `The kernel`).
   - Write one instruction or logical claim per sentence. Never join clauses with semicolons (`;`).
   - Use simple present tense (`receives`, `checks`, `transitions`). Never use present-perfect (`has received`) or modal hedges (`should`, `might`, `could`, `must`).

3. **Distinguish Contracts Deterministically**
   - Use **`require`** for an input precondition.
   - Use **`check`** for a decidable boolean test at runtime or lint-time.
   - Use **`verify`** for a formal proof check inside the Lean 4 kernel.
   - Use **`guarantee`** for a proven postcondition or preserved invariant.
   - Never use `ensure` or `validate`.

4. **Domain Glossary Escape Hatch (`Kept as-is:`)**
   - Never drop precision to pass a word-count or vocabulary check.
   - If a domain concept is missing from `uor.ste1.core.toml` and active `\useglossary{...}` files, register a hyphenated Technical Name (e.g., `task-status`, `settle-request`) in the domain `.toml` glossary or annotate the line with `Kept as-is: <reason>` so the compiler team can extend the glossary.

## Iterative Verification Loop

1. Verify glossary invariants and `uor-addr` content addresses first:
   ```bash
   python3 scripts/uor-lexicon-lint.py --check-lock glossary/lexicon.lock.json glossary/uor.ste1.core.json glossary/<domain>.json
   ```
2. Rewrite the specification using atomic UOR-STE1 sentences.
3. Run the Level 2 linter on the Markdown or `.lex.tex` file (it prints `[lexicon-set: sha256:...]` and per-glossary addresses):
   ```bash
   python3 scripts/uor-ste1-lint.py -g glossary/uor.ste1.core.json -g glossary/<domain>.json <file>
   ```
4. Fix every reported diagnostic (`unapproved-word`, `pos-violation`, `passive-voice`, `sentence-length`, `unknown-word`) until the linter exits with status `0`, and record the reported `lexicon-set` `uor-addr` alongside the artifact.
5. When compiling formal modules, wrap the verified sentences in `\begin{lexlean} ... \end{lexlean}` with `\useglossary{uor.ste1.core@1.0.0}` and run `lexlean verify`.
