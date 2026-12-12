import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { parseGlossaryToml } from './tomlParser';
import { verifyLexicons } from './lexiconLinter';
import { lintUorSte1Text, extractReferencedGlossaries } from './steLinter';
import { compileSte1Preview } from './lexLeanCompiler';
import { buildZipArchive } from './zipBuilder';

const ROOT = process.cwd();

function readRepoFile(relPath: string): string {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8');
}

test('parseGlossaryToml parses core and domain TOML glossaries accurately', () => {
  const coreDoc = parseGlossaryToml(readRepoFile('glossary/uor.ste1.core.toml'), 'uor.ste1.core.toml');
  const taskDoc = parseGlossaryToml(readRepoFile('glossary/uor.mcp.task.toml'), 'uor.mcp.task.toml');

  assert.equal(coreDoc.lexicon.id, 'uor.ste1.core');
  assert.equal(coreDoc.limits.procedural_max_words, 20);
  assert.equal(coreDoc.limits.declarative_max_words, 25);
  assert.ok(coreDoc.approved.length >= 100);
  assert.equal(coreDoc.unapproved.length, 15);
  assert.equal(coreDoc.banned_phrases.length, 8);

  assert.equal(taskDoc.lexicon.id, 'uor.mcp.task');
  assert.equal(taskDoc.approved.length, 9);
});

test('Level 1 verifyLexicons passes on repository glossaries with zero collisions', () => {
  const coreDoc = parseGlossaryToml(readRepoFile('glossary/uor.ste1.core.toml'));
  const taskDoc = parseGlossaryToml(readRepoFile('glossary/uor.mcp.task.toml'));

  const result = verifyLexicons([coreDoc, taskDoc]);
  assert.equal(result.passed, true);
  assert.equal(result.violations.length, 0);
  assert.ok(result.invariants.every((inv) => inv.passed));
});

test('Level 1 verifyLexicons detects Noun/Verb collision and broken redirect', () => {
  const brokenToml = `
[lexicon]
id = "broken.test"
version = "1.0.0"

[[approved]]
lemma = "state"
pos = "NOUN"
forms = ["state"]
ir_role = "N"
definition = "noun"

[[approved]]
lemma = "state-verb"
pos = "VERB_TRANSITIVE"
forms = ["state"]
ir_role = "V"
definition = "verb"

[[unapproved]]
word = "ensure"
forms = ["ensure"]
reason = "bad"
replacements = [{ word = "missing-target", when = "always" }]
`;
  const doc = parseGlossaryToml(brokenToml);
  const result = verifyLexicons([doc]);
  assert.equal(result.passed, false);
  const rules = result.violations.map((v) => v.rule);
  assert.ok(rules.includes('uor-lex/form-collision'));
  assert.ok(rules.includes('uor-lex/pos-disjointness'));
  assert.ok(rules.includes('uor-lex/broken-redirect'));
});

test('Level 2 lintUorSte1Text flags wild_spec.md violations deterministically', () => {
  const coreDoc = parseGlossaryToml(readRepoFile('glossary/uor.ste1.core.toml'));
  const taskDoc = parseGlossaryToml(readRepoFile('glossary/uor.mcp.task.toml'));
  const wildSpec = readRepoFile('tests/fixtures/wild_spec.md');

  const summary = lintUorSte1Text(wildSpec, [coreDoc, taskDoc]);
  assert.equal(summary.passed, false);
  const rules = new Set(summary.diagnostics.map((d) => d.rule));

  assert.ok(rules.has('uor-ste1/passive-voice'));
  assert.ok(rules.has('uor-ste1/unapproved-word'));
  assert.ok(rules.has('uor-ste1/semicolon'));
  assert.ok(rules.has('uor-ste1/banned-phrase'));
  assert.ok(rules.has('uor-ste1/pos-violation'));
});

test('Level 2 lintUorSte1Text passes normalized_spec.md and all .lex.tex repository modules', () => {
  const coreDoc = parseGlossaryToml(readRepoFile('glossary/uor.ste1.core.toml'));
  const taskDoc = parseGlossaryToml(readRepoFile('glossary/uor.mcp.task.toml'));

  const normalizedMd = readRepoFile('tests/fixtures/normalized_spec.md');
  const mdResult = lintUorSte1Text(normalizedMd, [coreDoc, taskDoc]);
  assert.equal(mdResult.passed, true, `Unexpected MD diagnostics: ${JSON.stringify(mdResult.diagnostics)}`);

  for (const texPath of [
    'tests/fixtures/settle_step.lex.tex',
    'src/UorSte1/Registry.lex.tex',
    'src/UorSte1/Specification.lex.tex',
  ]) {
    const tex = readRepoFile(texPath);
    const refs = extractReferencedGlossaries(tex);
    assert.ok(refs.includes('uor.ste1.core'));
    const texResult = lintUorSte1Text(tex, [coreDoc, taskDoc]);
    assert.equal(texResult.passed, true, `Unexpected ${texPath} diagnostics: ${JSON.stringify(texResult.diagnostics)}`);
  }
});

test('compileSte1Preview generates deterministic digest, lex.tex, and contract', () => {
  const normalizedMd = readRepoFile('tests/fixtures/normalized_spec.md');
  const compiled1 = compileSte1Preview(normalizedMd, ['uor.ste1.core@1.0.0', 'uor.mcp.task@1.0.0']);
  const compiled2 = compileSte1Preview(normalizedMd, ['uor.ste1.core@1.0.0', 'uor.mcp.task@1.0.0']);

  assert.equal(compiled1.digest, compiled2.digest);
  assert.ok(compiled1.lexTex.includes('\\begin{lexlean}'));
  assert.ok(compiled1.agentContract.includes(compiled1.digest));
  assert.ok(compiled1.leanSkeleton.includes('theorem spec_invariant'));
});

test('buildZipArchive produces a valid ZIP container with end-of-central-directory record', () => {
  const archive = buildZipArchive([
    { path: 'uor-ste1/README.md', content: '# UOR-STE1\n' },
    { path: 'uor-ste1/SKILL.md', content: '---\nname: uor-ste1\n---\n' },
  ]);

  // Local file header magic PK\x03\x04
  assert.equal(archive[0], 0x50);
  assert.equal(archive[1], 0x4b);
  assert.equal(archive[2], 0x03);
  assert.equal(archive[3], 0x04);

  // End of central directory signature at archive.length - 22 (comment length 0)
  const eocdOffset = archive.length - 22;
  assert.equal(archive[eocdOffset], 0x50);
  assert.equal(archive[eocdOffset + 1], 0x4b);
  assert.equal(archive[eocdOffset + 2], 0x05);
  assert.equal(archive[eocdOffset + 3], 0x06);

  const view = new DataView(archive.buffer);
  assert.equal(view.getUint16(eocdOffset + 8, true), 2);
});
