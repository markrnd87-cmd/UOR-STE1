import type { ApprovedEntry, BannedPhrase, GlossaryDocument, UnapprovedEntry } from './tomlParser';
import {
  computeLexiconAddress,
  computeLexiconSetAddress,
  type LexiconAddressRecord,
} from './uorAddr';

const PASSIVE_RE =
  /\b(is|are|was|were|be|been|being)\s+(?:not\s+|already\s+|currently\s+)?([a-z]+ed|written|sent|read|proven|shown|done|made|taken|given|found|known|seen|set|run)\b/gi;

const PRESENT_PERFECT_RE =
  /\b(has|have|hasn't|haven't)\s+(?:not\s+|already\s+|been\s+)?([a-z]+ed|written|sent|read|proven|done|made|taken|given|gone|run)\b/gi;

const CANONICAL_PASSIVE_EXEMPTIONS = ['is defined as', 'are defined as'];

const PRONOUN_SUBJECTS = new Set(['we', 'i', 'you', 'they', 'he', 'she', 'it', 'who', 'which']);
const MODAL_AUXILIARIES = new Set([
  'will',
  'would',
  'can',
  'could',
  'shall',
  'should',
  'may',
  'might',
  'must',
  'do',
  'does',
  'did',
]);
const DETERMINERS = new Set(['the', 'a', 'an', 'every', 'each', 'some', 'this', 'that', 'no']);

const USEGLOSSARY_RE = /\\useglossary\{([^}@]+)(?:@[^}]+)?\}/g;
const LATEX_ENV_TAG_RE = /\\(?:begin|end)\{[^}]+\}(?:\[[^\]]*\])?/g;
const LATEX_MATH_RE = /\$([^$]+)\$/g;
const INLINE_CODE_RE = /`([^`]+)`/g;
const TOKEN_RE = /[A-Za-z][A-Za-z0-9'-]*/g;

export type LintRuleId =
  | 'uor-ste1/dangling-conjunction'
  | 'uor-ste1/semicolon'
  | 'uor-ste1/banned-phrase'
  | 'uor-ste1/passive-voice'
  | 'uor-ste1/present-perfect'
  | 'uor-ste1/sentence-length'
  | 'uor-ste1/unapproved-word'
  | 'uor-ste1/pos-violation'
  | 'uor-ste1/noun-cluster'
  | 'uor-ste1/unknown-word';

export interface LintDiagnostic {
  line: number;
  rule: LintRuleId;
  severity: 'error' | 'warning';
  message: string;
}

export interface ProseLine {
  line: number;
  cleaned: string;
  isDeclarative: boolean;
}

export interface LintSummary {
  passed: boolean;
  diagnostics: LintDiagnostic[];
  proseLinesCount: number;
  sentenceCount: number;
  wordCount: number;
  approvedTokenCount: number;
  activeGlossaries: string[];
  lexiconSetAddress: string;
  lexiconRecords: LexiconAddressRecord[];
}

export function extractReferencedGlossaries(text: string): string[] {
  const found: string[] = [];
  for (const m of text.matchAll(USEGLOSSARY_RE)) {
    const id = m[1]?.trim();
    if (id && !found.includes(id)) found.push(id);
  }
  return found;
}

export function extractProseLines(text: string, mode: 'markdown' | 'lextex'): ProseLine[] {
  const lines = text.split(/\r?\n/);
  const extracted: ProseLine[] = [];
  let inFence = false;
  let inLexlean = mode === 'markdown';
  let isDeclarative = false;

  lines.forEach((rawLine, idx) => {
    const lineNo = idx + 1;
    const stripped = rawLine.trim();

    if (mode === 'markdown') {
      if (stripped.startsWith('```')) {
        inFence = !inFence;
        return;
      }
      if (inFence || !stripped) return;
      if (stripped.startsWith('#') || stripped.startsWith('<!--') || stripped.startsWith('Kept as-is:')) {
        return;
      }

      let cleaned = stripped.replace(/^(?:[-*+]|\d+\.)\s+/, '');
      const lower = cleaned.toLowerCase();
      const declLine =
        lower.startsWith('theorem:') ||
        lower.startsWith('definition:') ||
        lower.startsWith('lemma:') ||
        lower.startsWith('invariant:') ||
        stripped.toLowerCase().startsWith('- **verified guarantee');

      cleaned = cleaned.replace(/^\*\*[^*]+\*\*\s*/, '');
      cleaned = cleaned.replace(/^(?:Theorem|Definition|Lemma|Invariant):\s*/i, '');
      extracted.push({ line: lineNo, cleaned, isDeclarative: declLine });
    } else {
      if (stripped.includes('\\begin{lexlean}')) {
        inLexlean = true;
        return;
      }
      if (stripped.includes('\\end{lexlean}')) {
        inLexlean = false;
        return;
      }
      if (!inLexlean || !stripped || stripped.startsWith('%')) return;

      if (
        stripped.includes('\\begin{theorem}') ||
        stripped.includes('\\begin{definition}') ||
        stripped.includes('\\begin{lemma}')
      ) {
        isDeclarative = true;
      } else if (stripped.includes('\\begin{proof}')) {
        isDeclarative = false;
      }

      const cleaned = stripped.replace(LATEX_ENV_TAG_RE, '').trim();
      if (!cleaned || cleaned.startsWith('\\')) return;
      extracted.push({ line: lineNo, cleaned, isDeclarative });
    }
  });

  return extracted;
}

export function lintUorSte1Text(
  text: string,
  glossaries: GlossaryDocument[],
  options: { mode?: 'auto' | 'markdown' | 'lextex'; strictUnknown?: boolean } = {}
): LintSummary {
  const mode: 'markdown' | 'lextex' =
    options.mode && options.mode !== 'auto'
      ? options.mode
      : text.includes('\\begin{lexlean}') || text.includes('\\useglossary')
      ? 'lextex'
      : 'markdown';

  const strictUnknown = options.strictUnknown ?? true;

  const formToApproved = new Map<string, ApprovedEntry>();
  const formToUnapproved = new Map<string, UnapprovedEntry>();
  const bannedPhrases: BannedPhrase[] = [];
  let proceduralMax = 20;
  let declarativeMax = 25;
  let maxNounCluster = 3;

  const activeGlossaries: string[] = [];
  const lexiconRecords: LexiconAddressRecord[] = [];

  for (const g of glossaries) {
    activeGlossaries.push(`${g.lexicon.id}@${g.lexicon.version}`);
    lexiconRecords.push(computeLexiconAddress(g));
    proceduralMax = g.limits.procedural_max_words || proceduralMax;
    declarativeMax = g.limits.declarative_max_words || declarativeMax;
    maxNounCluster = g.limits.max_noun_cluster || maxNounCluster;

    for (const entry of g.approved) {
      for (const f of entry.forms) {
        formToApproved.set(f.toLowerCase(), entry);
      }
    }
    for (const entry of g.unapproved) {
      for (const f of entry.forms) {
        formToUnapproved.set(f.toLowerCase(), entry);
      }
    }
    for (const bp of g.banned_phrases) {
      bannedPhrases.push(bp);
    }
  }

  const proseLines = extractProseLines(text, mode);
  const diagnostics: LintDiagnostic[] = [];
  let sentenceCount = 0;
  let wordCount = 0;
  let approvedTokenCount = 0;

  for (const { line, cleaned, isDeclarative } of proseLines) {
    if (/[;,]\s+(?:and|or)\.?$/i.test(cleaned)) {
      diagnostics.push({
        line,
        rule: 'uor-ste1/dangling-conjunction',
        severity: 'error',
        message: "List item ends with a dangling conjunction ('; and' / ', or'). Make each item self-contained.",
      });
    }

    if (cleaned.includes(';')) {
      diagnostics.push({
        line,
        rule: 'uor-ste1/semicolon',
        severity: 'error',
        message: 'Semicolon detected. Split compound clauses into separate atomic sentences.',
      });
    }

    const normLine = cleaned
      .replace(LATEX_MATH_RE, ' XVARX ')
      .replace(INLINE_CODE_RE, ' XCODEX ');
    const lowerLine = normLine.toLowerCase();

    for (const bp of bannedPhrases) {
      const escaped = bp.phrase.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const re = new RegExp(`\\b${escaped}\\b`, 'i');
      if (re.test(lowerLine)) {
        diagnostics.push({
          line,
          rule: 'uor-ste1/banned-phrase',
          severity: 'error',
          message: `Banned phrase '${bp.phrase}' -> Replace with: ${bp.replacement}.`,
        });
      }
    }

    let lineForPassive = lowerLine;
    for (const ex of CANONICAL_PASSIVE_EXEMPTIONS) {
      lineForPassive = lineForPassive.replaceAll(ex, '');
    }
    for (const pm of lineForPassive.matchAll(PASSIVE_RE)) {
      diagnostics.push({
        line,
        rule: 'uor-ste1/passive-voice',
        severity: 'error',
        message: `Passive construction '${pm[0]}' -> Rewrite in active voice with an explicit typed actor.`,
      });
    }

    for (const ppm of lowerLine.matchAll(PRESENT_PERFECT_RE)) {
      diagnostics.push({
        line,
        rule: 'uor-ste1/present-perfect',
        severity: 'error',
        message: `Present-perfect tense '${ppm[0]}' -> Use simple present tense.`,
      });
    }

    const sentences = normLine
      .split(/[.!?]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    for (const sent of sentences) {
      sentenceCount++;
      const tokens = sent.match(TOKEN_RE) ?? [];
      wordCount += tokens.length;

      const limit = isDeclarative ? declarativeMax : proceduralMax;
      const modeLabel = isDeclarative ? 'declarative' : 'procedural';
      if (tokens.length > limit) {
        diagnostics.push({
          line,
          rule: 'uor-ste1/sentence-length',
          severity: 'error',
          message: `Sentence has ${tokens.length} words (max ${limit} for ${modeLabel} sentences). Split into atomic sentences.`,
        });
      }

      let consecutiveNouns: string[] = [];

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i];
        if (tok === 'XVARX' || tok === 'XCODEX' || (tok.length === 1 && tok.toLowerCase() !== 'a')) {
          consecutiveNouns = [];
          approvedTokenCount++;
          continue;
        }

        const low = tok.toLowerCase();
        const prevLow = i > 0 ? tokens[i - 1].toLowerCase() : '';

        const unapp = formToUnapproved.get(low);
        if (unapp) {
          const reps = unapp.replacements.map((r) => `'${r.word}' (${r.when})`).join(', ');
          diagnostics.push({
            line,
            rule: 'uor-ste1/unapproved-word',
            severity: 'error',
            message: `Unapproved word '${tok}' (${unapp.reason}) -> Replace with: ${reps}.`,
          });
          consecutiveNouns = [];
          continue;
        }

        const app = formToApproved.get(low);
        if (app) {
          approvedTokenCount++;
          if (app.pos === 'NOUN') {
            if (PRONOUN_SUBJECTS.has(prevLow) || MODAL_AUXILIARIES.has(prevLow)) {
              diagnostics.push({
                line,
                rule: 'uor-ste1/pos-violation',
                severity: 'error',
                message: `'${tok}' is approved as a NOUN only, but appears in a VERB position after '${tokens[i - 1]}'.`,
              });
            }
            consecutiveNouns.push(tok);
            if (consecutiveNouns.length > maxNounCluster) {
              diagnostics.push({
                line,
                rule: 'uor-ste1/noun-cluster',
                severity: 'error',
                message: `Noun cluster '${consecutiveNouns.join(' ')}' exceeds ${maxNounCluster} nouns. Register as a Technical Name in \\useglossary.`,
              });
            }
          } else {
            consecutiveNouns = [];
          }

          if (app.pos.startsWith('VERB_') && DETERMINERS.has(prevLow)) {
            diagnostics.push({
              line,
              rule: 'uor-ste1/pos-violation',
              severity: 'error',
              message: `'${tok}' is approved as a ${app.pos} only, but appears in a NOUN position after determiner '${tokens[i - 1]}'.`,
            });
          }
          continue;
        }

        consecutiveNouns = [];
        if (strictUnknown) {
          diagnostics.push({
            line,
            rule: 'uor-ste1/unknown-word',
            severity: 'error',
            message: `Word '${tok}' is not in UOR-STE1 Core or active glossaries. Use an approved word or register '${low}' in \\useglossary.`,
          });
        }
      }
    }
  }

  const lexiconSetAddress = computeLexiconSetAddress(lexiconRecords);

  return {
    passed: diagnostics.length === 0,
    diagnostics,
    proseLinesCount: proseLines.length,
    sentenceCount,
    wordCount,
    approvedTokenCount,
    activeGlossaries,
    lexiconSetAddress,
    lexiconRecords,
  };
}
