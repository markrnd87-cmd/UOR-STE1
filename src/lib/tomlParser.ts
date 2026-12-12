export type PartOfSpeech =
  | 'DETERMINER'
  | 'PREPOSITION'
  | 'CONJUNCTION'
  | 'ADVERB'
  | 'COPULA'
  | 'VERB_TRANSITIVE'
  | 'VERB_INTRANSITIVE'
  | 'NOUN'
  | 'ADJECTIVE';

export interface LexiconMeta {
  id: string;
  version: string;
  description: string;
  extends?: string[];
}

export interface LexiconLimits {
  procedural_max_words: number;
  declarative_max_words: number;
  max_noun_cluster: number;
}

export interface ApprovedEntry {
  lemma: string;
  pos: PartOfSpeech | string;
  forms: string[];
  ir_role: string;
  definition: string;
  source?: string;
}

export interface RedirectOption {
  word: string;
  when: string;
}

export interface UnapprovedEntry {
  word: string;
  forms: string[];
  reason: string;
  replacements: RedirectOption[];
  source?: string;
}

export interface BannedPhrase {
  phrase: string;
  replacement: string;
}

export interface GlossaryDocument {
  lexicon: LexiconMeta;
  limits: LexiconLimits;
  hasExplicitLimits?: boolean;
  approved: ApprovedEntry[];
  unapproved: UnapprovedEntry[];
  banned_phrases: BannedPhrase[];
}

function unquote(val: string): string {
  const trimmed = val.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

function parseStringArray(raw: string): string[] {
  const inner = raw.trim().replace(/^\[/, '').replace(/\]$/, '').trim();
  if (!inner) return [];
  const items: string[] = [];
  let current = '';
  let quoteChar: string | null = null;

  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quoteChar) {
      if (ch === quoteChar && inner[i - 1] !== '\\') {
        quoteChar = null;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      quoteChar = ch;
    } else if (ch === ',') {
      if (current.trim()) items.push(unquote(current));
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) items.push(unquote(current));
  return items;
}

function parseInlineObject(raw: string): Record<string, string> {
  const inner = raw.trim().replace(/^\{/, '').replace(/\}$/, '').trim();
  const obj: Record<string, string> = {};
  if (!inner) return obj;

  const pairs: string[] = [];
  let current = '';
  let quoteChar: string | null = null;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    if (quoteChar) {
      if (ch === quoteChar && inner[i - 1] !== '\\') {
        quoteChar = null;
      }
      current += ch;
    } else if (ch === '"' || ch === "'") {
      quoteChar = ch;
      current += ch;
    } else if (ch === ',') {
      pairs.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) pairs.push(current.trim());

  for (const pair of pairs) {
    const eqIdx = pair.indexOf('=');
    if (eqIdx === -1) continue;
    const key = pair.slice(0, eqIdx).trim();
    const val = unquote(pair.slice(eqIdx + 1));
    obj[key] = val;
  }
  return obj;
}

function stripInlineComment(line: string): string {
  let quoteChar: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoteChar) {
      if (ch === quoteChar && line[i - 1] !== '\\') {
        quoteChar = null;
      }
    } else if (ch === '"' || ch === "'") {
      quoteChar = ch;
    } else if (ch === '#') {
      return line.slice(0, i).trim();
    }
  }
  return line.trim();
}

export function parseGlossaryToml(tomlText: string, sourceName = 'glossary.toml'): GlossaryDocument {
  const doc: GlossaryDocument = {
    lexicon: { id: sourceName, version: '1.0.0', description: '' },
    limits: {
      procedural_max_words: 20,
      declarative_max_words: 25,
      max_noun_cluster: 3,
    },
    hasExplicitLimits: false,
    approved: [],
    unapproved: [],
    banned_phrases: [],
  };

  type Section = 'none' | 'lexicon' | 'limits' | 'approved' | 'unapproved' | 'banned_phrases';
  let section: Section = 'none';
  let currentApproved: ApprovedEntry | null = null;
  let currentUnapproved: UnapprovedEntry | null = null;
  let currentBanned: BannedPhrase | null = null;

  const lines = tomlText.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const raw = stripInlineComment(lines[i]);
    i++;
    if (!raw) continue;

    if (raw.startsWith('[[') && raw.endsWith(']]')) {
      const name = raw.slice(2, -2).trim();
      if (name === 'approved') {
        section = 'approved';
        currentApproved = {
          lemma: '',
          pos: 'NOUN',
          forms: [],
          ir_role: '',
          definition: '',
          source: sourceName,
        };
        doc.approved.push(currentApproved);
      } else if (name === 'unapproved') {
        section = 'unapproved';
        currentUnapproved = {
          word: '',
          forms: [],
          reason: '',
          replacements: [],
          source: sourceName,
        };
        doc.unapproved.push(currentUnapproved);
      } else if (name === 'banned_phrases') {
        section = 'banned_phrases';
        currentBanned = { phrase: '', replacement: '' };
        doc.banned_phrases.push(currentBanned);
      }
      continue;
    }

    if (raw.startsWith('[') && raw.endsWith(']')) {
      const name = raw.slice(1, -1).trim();
      if (name === 'lexicon') section = 'lexicon';
      else if (name === 'limits') {
        section = 'limits';
        doc.hasExplicitLimits = true;
      } else section = 'none';
      continue;
    }

    const eqIdx = raw.indexOf('=');
    if (eqIdx === -1) continue;
    const key = raw.slice(0, eqIdx).trim();
    let val = raw.slice(eqIdx + 1).trim();

    if (val.startsWith('[') && !val.endsWith(']')) {
      while (i < lines.length && !val.endsWith(']')) {
        const nextLine = stripInlineComment(lines[i]);
        i++;
        if (nextLine) {
          val += ' ' + nextLine;
        }
      }
    }

    if (section === 'lexicon') {
      if (key === 'id') doc.lexicon.id = unquote(val);
      else if (key === 'version') doc.lexicon.version = unquote(val);
      else if (key === 'description') doc.lexicon.description = unquote(val);
      else if (key === 'extends') doc.lexicon.extends = parseStringArray(val);
    } else if (section === 'limits') {
      const num = Number.parseInt(val, 10);
      if (!Number.isNaN(num)) {
        if (key === 'procedural_max_words') doc.limits.procedural_max_words = num;
        else if (key === 'declarative_max_words') doc.limits.declarative_max_words = num;
        else if (key === 'max_noun_cluster') doc.limits.max_noun_cluster = num;
      }
    } else if (section === 'approved' && currentApproved) {
      if (key === 'lemma') currentApproved.lemma = unquote(val);
      else if (key === 'pos') currentApproved.pos = unquote(val);
      else if (key === 'forms') currentApproved.forms = parseStringArray(val);
      else if (key === 'ir_role') currentApproved.ir_role = unquote(val);
      else if (key === 'definition') currentApproved.definition = unquote(val);
    } else if (section === 'unapproved' && currentUnapproved) {
      if (key === 'word') currentUnapproved.word = unquote(val);
      else if (key === 'forms') currentUnapproved.forms = parseStringArray(val);
      else if (key === 'reason') currentUnapproved.reason = unquote(val);
      else if (key === 'replacements') {
        const inner = val.trim().replace(/^\[/, '').replace(/\]$/, '');
        const objs = inner.match(/\{[^}]+\}/g) ?? [];
        currentUnapproved.replacements = objs.map((o) => {
          const parsed = parseInlineObject(o);
          return { word: parsed.word ?? '', when: parsed.when ?? '' };
        });
      }
    } else if (section === 'banned_phrases' && currentBanned) {
      if (key === 'phrase') currentBanned.phrase = unquote(val);
      else if (key === 'replacement') currentBanned.replacement = unquote(val);
    }
  }

  return doc;
}

export function parseGlossaryJson(jsonText: string, sourceName = 'glossary.json'): GlossaryDocument {
  const raw = JSON.parse(jsonText) as Partial<GlossaryDocument>;
  return {
    lexicon: {
      id: raw.lexicon?.id ?? sourceName,
      version: raw.lexicon?.version ?? '1.0.0',
      description: raw.lexicon?.description ?? '',
      ...(raw.lexicon?.extends ? { extends: raw.lexicon.extends } : {}),
    },
    limits: {
      procedural_max_words: raw.limits?.procedural_max_words ?? 20,
      declarative_max_words: raw.limits?.declarative_max_words ?? 25,
      max_noun_cluster: raw.limits?.max_noun_cluster ?? 3,
    },
    hasExplicitLimits: Boolean(raw.limits),
    approved: (raw.approved ?? []).map((a) => ({
      lemma: a.lemma ?? '',
      pos: a.pos ?? 'NOUN',
      forms: a.forms ?? [],
      ir_role: a.ir_role ?? '',
      definition: a.definition ?? '',
      source: sourceName,
    })),
    unapproved: (raw.unapproved ?? []).map((u) => ({
      word: u.word ?? '',
      forms: u.forms ?? [],
      reason: u.reason ?? '',
      replacements: u.replacements ?? [],
      source: sourceName,
    })),
    banned_phrases: raw.banned_phrases ?? [],
  };
}

export function parseGlossary(text: string, sourceName = 'glossary.toml'): GlossaryDocument {
  if (sourceName.endsWith('.json') || text.trimStart().startsWith('{')) {
    return parseGlossaryJson(text, sourceName);
  }
  return parseGlossaryToml(text, sourceName);
}
