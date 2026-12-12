import type { GlossaryDocument } from './tomlParser';

const K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * Pure synchronous SHA-256 over UTF-8 bytes returning lowercase 64-char hex.
 * Runs identically in Node.js and browsers without async WebCrypto waterfalls.
 */
export function sha256Hex(input: string): string {
  const bytes = new TextEncoder().encode(input);
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;

  const view = new DataView(padded.buffer);
  const highBits = Math.floor(bitLen / 0x100000000);
  const lowBits = bitLen >>> 0;
  view.setUint32(paddedLen - 8, highBits, false);
  view.setUint32(paddedLen - 4, lowBits, false);

  let h0 = 0x6a09e667;
  let h1 = 0xbb67ae85;
  let h2 = 0x3c6ef372;
  let h3 = 0xa54ff53a;
  let h4 = 0x510e527f;
  let h5 = 0x9b05688c;
  let h6 = 0x1f83d9ab;
  let h7 = 0x5be0cd19;

  const w = new Uint32Array(64);

  for (let offset = 0; offset < paddedLen; offset += 64) {
    for (let i = 0; i < 16; i++) {
      w[i] = view.getUint32(offset + i * 4, false);
    }
    for (let i = 16; i < 64; i++) {
      const s0 =
        ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
        ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
        (w[i - 15] >>> 3);
      const s1 =
        ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
        ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
        (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
    }

    let a = h0;
    let b = h1;
    let c = h2;
    let d = h3;
    let e = h4;
    let f = h5;
    let g = h6;
    let h = h7;

    for (let i = 0; i < 64; i++) {
      const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
      const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) >>> 0;

      h = g;
      g = f;
      f = e;
      e = (d + temp1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (temp1 + temp2) >>> 0;
    }

    h0 = (h0 + a) >>> 0;
    h1 = (h1 + b) >>> 0;
    h2 = (h2 + c) >>> 0;
    h3 = (h3 + d) >>> 0;
    h4 = (h4 + e) >>> 0;
    h5 = (h5 + f) >>> 0;
    h6 = (h6 + g) >>> 0;
    h7 = (h7 + h) >>> 0;
  }

  return [h0, h1, h2, h3, h4, h5, h6, h7]
    .map((n) => n.toString(16).padStart(8, '0'))
    .join('');
}

function nfcNormalize(value: unknown): unknown {
  if (typeof value === 'string') {
    return value.normalize('NFC');
  }
  if (Array.isArray(value)) {
    return value.map(nfcNormalize);
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k.normalize('NFC')] = nfcNormalize(v);
    }
    return out;
  }
  return value;
}

/**
 * Serializes a JSON-compatible value according to RFC 8785 (JCS) with
 * Unicode NFC normalization and UTF-16 code unit key ordering.
 */
export function jcsCanonicalize(value: unknown): string {
  const norm = nfcNormalize(value);

  const encode = (v: unknown): string => {
    if (v === null) return 'null';
    if (typeof v === 'boolean') return v ? 'true' : 'false';
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) {
        throw new TypeError('Non-finite numbers are not valid in JCS JSON.');
      }
      return JSON.stringify(v);
    }
    if (typeof v === 'string') {
      return JSON.stringify(v);
    }
    if (Array.isArray(v)) {
      return '[' + v.map(encode).join(',') + ']';
    }
    if (typeof v === 'object') {
      const rec = v as Record<string, unknown>;
      // Default JS Array.prototype.sort compares UTF-16 code units, matching RFC 8785.
      const keys = Object.keys(rec)
        .filter((k) => rec[k] !== undefined)
        .sort();
      return '{' + keys.map((k) => JSON.stringify(k) + ':' + encode(rec[k])).join(',') + '}';
    }
    throw new TypeError(`Unsupported type for JCS canonicalization: ${typeof v}`);
  };

  return encode(norm);
}

/**
 * Computes a uor-addr compatible canonical content address ('sha256:<64hex>').
 */
export function computeUorAddr(value: unknown): string {
  return `sha256:${sha256Hex(jcsCanonicalize(value))}`;
}

export function canonicalLexiconPayload(doc: GlossaryDocument): Record<string, unknown> {
  const lexObj: Record<string, unknown> = {
    id: doc.lexicon.id,
    version: doc.lexicon.version,
    description: doc.lexicon.description,
  };
  if (doc.lexicon.extends && doc.lexicon.extends.length > 0) {
    lexObj.extends = [...doc.lexicon.extends];
  }

  const payload: Record<string, unknown> = {
    lexicon: lexObj,
  };

  if (doc.hasExplicitLimits) {
    payload.limits = {
      procedural_max_words: doc.limits.procedural_max_words,
      declarative_max_words: doc.limits.declarative_max_words,
      max_noun_cluster: doc.limits.max_noun_cluster,
    };
  }

  payload.approved = doc.approved.map((a) => ({
    lemma: a.lemma,
    pos: a.pos,
    forms: [...a.forms],
    ir_role: a.ir_role,
    definition: a.definition,
  }));

  payload.unapproved = doc.unapproved.map((u) => ({
    word: u.word,
    forms: [...u.forms],
    reason: u.reason,
    replacements: u.replacements.map((r) => ({
      word: r.word,
      when: r.when,
    })),
  }));

  payload.banned_phrases = doc.banned_phrases.map((bp) => ({
    phrase: bp.phrase,
    replacement: bp.replacement,
  }));

  return payload;
}

export interface LexiconAddressRecord {
  id: string;
  version: string;
  contentAddress: string;
}

export function computeLexiconAddress(doc: GlossaryDocument): LexiconAddressRecord {
  return {
    id: doc.lexicon.id,
    version: doc.lexicon.version,
    contentAddress: computeUorAddr(canonicalLexiconPayload(doc)),
  };
}

export function computeLexiconSetAddress(records: LexiconAddressRecord[]): string {
  const ordered = [...records]
    .sort((a, b) => {
      if (a.id !== b.id) return a.id < b.id ? -1 : 1;
      if (a.version !== b.version) return a.version < b.version ? -1 : 1;
      if (a.contentAddress !== b.contentAddress) {
        return a.contentAddress < b.contentAddress ? -1 : 1;
      }
      return 0;
    })
    .map((r) => ({
      id: r.id,
      version: r.version,
      content_address: r.contentAddress,
    }));

  return computeUorAddr({ lexicon_set: ordered });
}
