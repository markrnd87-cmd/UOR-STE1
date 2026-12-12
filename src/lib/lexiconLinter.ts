import type { ApprovedEntry, GlossaryDocument } from './tomlParser';
import {
  computeLexiconAddress,
  computeLexiconSetAddress,
  type LexiconAddressRecord,
} from './uorAddr';

export const ALLOWED_POS = new Set<string>([
  'DETERMINER',
  'PREPOSITION',
  'CONJUNCTION',
  'ADVERB',
  'COPULA',
  'VERB_TRANSITIVE',
  'VERB_INTRANSITIVE',
  'NOUN',
  'ADJECTIVE',
]);

const NOMINALIZATION_EXEMPTIONS = new Set<string>([
  'definition',
  'condition',
  'transition',
  'sentence',
  'sentences',
]);

export interface LexiconViolation {
  rule: string;
  source: string;
  message: string;
}

export interface InvariantCheckStatus {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface LexiconVerificationResult {
  passed: boolean;
  approvedCount: number;
  surfaceFormCount: number;
  unapprovedCount: number;
  violations: LexiconViolation[];
  invariants: InvariantCheckStatus[];
  lexiconSetAddress: string;
  lexiconRecords: LexiconAddressRecord[];
}

export function verifyLexicons(docs: GlossaryDocument[]): LexiconVerificationResult {
  const lexiconRecords = docs.map((d) => computeLexiconAddress(d));
  const lexiconSetAddress = computeLexiconSetAddress(lexiconRecords);

  const violations: LexiconViolation[] = [];
  const approvedLemmas = new Map<string, ApprovedEntry>();
  const formToEntry = new Map<string, ApprovedEntry>();
  const nounForms = new Set<string>();
  const verbForms = new Set<string>();

  let formUniquenessViolations = 0;
  let posDisjointViolations = 0;
  let statusDisjointViolations = 0;
  let closedRedirectViolations = 0;
  let nominalizationViolations = 0;

  let totalSurfaceForms = 0;
  let approvedCount = 0;
  let unapprovedCount = 0;

  for (const doc of docs) {
    const src = `${doc.lexicon.id}@${doc.lexicon.version}`;

    for (const entry of doc.approved) {
      approvedCount++;
      const lemma = entry.lemma.trim().toLowerCase();
      const pos = entry.pos.trim();
      const forms = entry.forms.map((f) => f.trim().toLowerCase()).filter(Boolean);
      totalSurfaceForms += forms.length;

      if (!lemma || forms.length === 0) {
        violations.push({
          rule: 'uor-lex/missing-fields',
          source: src,
          message: `Entry '${lemma || '(empty)'}' is missing 'lemma' or 'forms'.`,
        });
        continue;
      }

      if (!ALLOWED_POS.has(pos)) {
        violations.push({
          rule: 'uor-lex/invalid-pos',
          source: src,
          message: `Lemma '${lemma}' has invalid POS '${pos}'.`,
        });
      }

      if (approvedLemmas.has(lemma)) {
        formUniquenessViolations++;
        violations.push({
          rule: 'uor-lex/duplicate-lemma',
          source: src,
          message: `Lemma '${lemma}' is already defined in ${approvedLemmas.get(lemma)?.source ?? 'core'}.`,
        });
      } else {
        approvedLemmas.set(lemma, { ...entry, source: src });
      }

      for (const form of forms) {
        const existing = formToEntry.get(form);
        if (existing && existing.lemma.toLowerCase() !== lemma) {
          formUniquenessViolations++;
          violations.push({
            rule: 'uor-lex/form-collision',
            source: src,
            message: `Surface form '${form}' (lemma '${lemma}', ${pos}) collides with lemma '${existing.lemma}' (${existing.pos}).`,
          });
        } else {
          formToEntry.set(form, { ...entry, source: src });
        }

        if (pos === 'NOUN') {
          nounForms.add(form);
        } else if (pos.startsWith('VERB_')) {
          verbForms.add(form);
        }
      }
    }
  }

  for (const form of nounForms) {
    if (verbForms.has(form)) {
      posDisjointViolations++;
      violations.push({
        rule: 'uor-lex/pos-disjointness',
        source: 'global',
        message: `Form '${form}' is registered as both NOUN and VERB.`,
      });
    }
  }

  for (const form of nounForms) {
    if (NOMINALIZATION_EXEMPTIONS.has(form)) continue;
    if (
      form.endsWith('tion') ||
      form.endsWith('ment') ||
      form.endsWith('ance') ||
      form.endsWith('ence')
    ) {
      nominalizationViolations++;
      violations.push({
        rule: 'uor-lex/nominalization',
        source: 'global',
        message: `Approved noun '${form}' has nominalization suffix (-tion/-ment/-ance/-ence).`,
      });
    }
  }

  for (const doc of docs) {
    const src = `${doc.lexicon.id}@${doc.lexicon.version}`;
    for (const entry of doc.unapproved) {
      unapprovedCount++;
      const word = entry.word.trim().toLowerCase();
      const forms = entry.forms.map((f) => f.trim().toLowerCase()).filter(Boolean);

      for (const form of forms) {
        const app = formToEntry.get(form);
        if (app) {
          statusDisjointViolations++;
          violations.push({
            rule: 'uor-lex/status-disjointness',
            source: src,
            message: `Unapproved form '${form}' (under '${word}') overlaps with approved lemma '${app.lemma}'.`,
          });
        }
      }

      if (entry.replacements.length === 0) {
        closedRedirectViolations++;
        violations.push({
          rule: 'uor-lex/empty-redirect',
          source: src,
          message: `Unapproved word '${word}' has no replacement targets.`,
        });
      }

      for (const rep of entry.replacements) {
        const target = rep.word.trim().toLowerCase();
        if (!approvedLemmas.has(target)) {
          closedRedirectViolations++;
          violations.push({
            rule: 'uor-lex/broken-redirect',
            source: src,
            message: `Unapproved word '${word}' redirects to '${target}', which is not an approved lemma.`,
          });
        }
      }
    }
  }

  const invariants: InvariantCheckStatus[] = [
    {
      id: 'form-uniqueness',
      label: 'Form Uniqueness',
      passed: formUniquenessViolations === 0,
      detail:
        formUniquenessViolations === 0
          ? `${totalSurfaceForms} surface forms map cleanly to ${approvedCount} unique lemmas.`
          : `${formUniquenessViolations} duplicate lemma or surface form collision(s).`,
    },
    {
      id: 'pos-disjointness',
      label: 'Noun / Verb POS Disjointness',
      passed: posDisjointViolations === 0,
      detail:
        posDisjointViolations === 0
          ? `${nounForms.size} noun forms and ${verbForms.size} verb forms are 100% disjoint.`
          : `${posDisjointViolations} noun/verb overlap(s) detected.`,
    },
    {
      id: 'status-disjointness',
      label: 'Approved / Unapproved Disjointness',
      passed: statusDisjointViolations === 0,
      detail:
        statusDisjointViolations === 0
          ? 'Approved and unapproved token sets do not overlap.'
          : `${statusDisjointViolations} overlapping status form(s).`,
    },
    {
      id: 'closed-redirects',
      label: 'Closed Redirect Targets',
      passed: closedRedirectViolations === 0,
      detail:
        closedRedirectViolations === 0
          ? `All ${unapprovedCount} unapproved words redirect to valid approved lemmas.`
          : `${closedRedirectViolations} broken or empty redirect(s).`,
    },
    {
      id: 'no-nominalizations',
      label: 'Nominalization Suffix Ban',
      passed: nominalizationViolations === 0,
      detail:
        nominalizationViolations === 0
          ? 'Zero unexempted -tion/-ment/-ance/-ence nominalization nouns.'
          : `${nominalizationViolations} nominalization noun(s) detected.`,
    },
  ];

  return {
    passed: violations.length === 0,
    approvedCount,
    surfaceFormCount: totalSurfaceForms,
    unapprovedCount,
    violations,
    invariants,
    lexiconSetAddress,
    lexiconRecords,
  };
}
