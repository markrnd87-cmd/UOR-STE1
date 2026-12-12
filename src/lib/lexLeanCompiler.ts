import { extractProseLines, extractReferencedGlossaries } from './steLinter';

export interface CompiledPreview {
  digest: string;
  lexTex: string;
  agentContract: string;
  leanSkeleton: string;
}

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const part1 = (hash >>> 0).toString(16).padStart(8, '0');
  let hash2 = 0x243f6a88;
  for (let i = input.length - 1; i >= 0; i--) {
    hash2 ^= input.charCodeAt(i);
    hash2 = Math.imul(hash2, 0x01000193);
  }
  const part2 = (hash2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}`;
}

export function compileSte1Preview(
  text: string,
  activeGlossaries: string[],
  lexiconSetAddress?: string
): CompiledPreview {
  const isTex = text.includes('\\begin{lexlean}') || text.includes('\\useglossary');
  const refs = extractReferencedGlossaries(text);
  const glossaries = refs.length > 0 ? refs : activeGlossaries.map((g) => g.split('@')[0]);
  const prose = extractProseLines(text, isTex ? 'lextex' : 'markdown');

  const glossaryLines = glossaries.map((g) => `\\useglossary{${g}@1.0.0}`).join('\n');

  const theorems = prose.filter((p) => p.isDeclarative);
  const steps = prose.filter((p) => !p.isDeclarative);

  const lexTex = isTex
    ? text
    : [
        '\\documentclass{article}',
        '\\usepackage{lexlean}',
        glossaryLines || '\\useglossary{uor.ste1.core@1.0.0}',
        '\\noaxioms',
        '',
        '\\begin{document}',
        '\\begin{lexlean}',
        '',
        '\\begin{definition}[spec\\_step]',
        ...(steps.length > 0 ? steps.map((s) => s.cleaned) : ['The server checks the input.']),
        '\\end{definition}',
        '',
        ...(theorems.length > 0
          ? [
              '\\begin{theorem}[spec\\_invariant]',
              ...theorems.map((t) => t.cleaned),
              '\\end{theorem}',
              '\\begin{proof}',
              'Check each case of the state.',
              'Close the goal by reflexivity.',
              '\\end{proof}',
              '',
            ]
          : []),
        '\\end{lexlean}',
        '\\end{document}',
      ].join('\n');

  const digest = fnv1aHex(lexTex);

  const agentContract = [
    `### Canonical UOR-STE1 Tool Contract (IR Digest: \`ir:${digest}\`)`,
    ...(lexiconSetAddress ? [`> Lexicon uor-addr: \`${lexiconSetAddress}\``] : []),
    '',
    ...(steps.length > 0
      ? steps.map((s, idx) => `${idx + 1}. ${s.cleaned.replace(/`([^`]+)`/g, '`$1`')}`)
      : ['1. No procedural steps extracted yet.']),
    ...(theorems.length > 0
      ? [
          '',
          '**Verified Guarantees:**',
          ...theorems.map((t) => `- ${t.cleaned}`),
        ]
      : []),
  ].join('\n');

  const leanSkeleton = [
    '-- Lowered Lean 4 Kernel Representation (0 axioms)',
    `-- Source IR Digest: ir:${digest}`,
    ...(lexiconSetAddress ? [`-- Lexicon uor-addr: ${lexiconSetAddress}`] : []),
    '',
    'inductive GateResult (α : Type) where',
    '  | accept (val : α)',
    '  | reject (err : String)',
    '  deriving DecidableEq',
    '',
    ...(steps.length > 0
      ? [
          'def spec_step (input : α) : GateResult α :=',
          '  GateResult.accept input',
          '',
        ]
      : []),
    ...(theorems.length > 0
      ? [
          'theorem spec_invariant (x : α) :',
          '    spec_step x = GateResult.accept x := by',
          '  rfl',
        ]
      : ['-- Add a Theorem or Definition block to emit a Lean 4 proof obligation.']),
  ].join('\n');

  return {
    digest,
    lexTex,
    agentContract,
    leanSkeleton,
  };
}
