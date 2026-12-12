import React, { useMemo, useState } from 'react';
import { CheckCircle2, AlertCircle, Plus, RotateCcw, Search, Copy, Check } from 'lucide-react';
import type { ApprovedEntry, GlossaryDocument } from '../lib/tomlParser';
import { ALLOWED_POS, verifyLexicons } from '../lib/lexiconLinter';

interface LexiconViewProps {
  baseGlossaries: GlossaryDocument[];
  customEntries: ApprovedEntry[];
  onAddCustomEntry: (entry: ApprovedEntry) => void;
  onResetCustomEntries: () => void;
}

type FilterMode = 'all' | 'approved' | 'unapproved' | 'nouns' | 'verbs';

export function LexiconView({
  baseGlossaries,
  customEntries,
  onAddCustomEntry,
  onResetCustomEntries,
}: LexiconViewProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [newLemma, setNewLemma] = useState('');
  const [newPos, setNewPos] = useState('NOUN');
  const [newForms, setNewForms] = useState('');
  const [newDef, setNewDef] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveGlossaries = useMemo<GlossaryDocument[]>(() => {
    if (customEntries.length === 0) return baseGlossaries;
    return [
      ...baseGlossaries,
      {
        lexicon: {
          id: 'custom.sandbox',
          version: '1.0.0',
          description: 'Session custom Technical Names and Verbs',
        },
        limits: {
          procedural_max_words: 20,
          declarative_max_words: 25,
          max_noun_cluster: 3,
        },
        approved: customEntries,
        unapproved: [],
        banned_phrases: [],
      },
    ];
  }, [baseGlossaries, customEntries]);

  const verification = useMemo(() => verifyLexicons(effectiveGlossaries), [effectiveGlossaries]);

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    type RowItem =
      | {
          kind: 'approved';
          word: string;
          posOrReason: string;
          formsOrRedirect: string;
          roleOrDesc: string;
          source: string;
        }
      | {
          kind: 'unapproved';
          word: string;
          posOrReason: string;
          formsOrRedirect: string;
          roleOrDesc: string;
          source: string;
        };

    const items: RowItem[] = [];

    for (const g of effectiveGlossaries) {
      const src = `${g.lexicon.id}@${g.lexicon.version}`;
      if (filter !== 'unapproved') {
        for (const a of g.approved) {
          if (filter === 'nouns' && a.pos !== 'NOUN') continue;
          if (filter === 'verbs' && !a.pos.startsWith('VERB_')) continue;
          items.push({
            kind: 'approved',
            word: a.lemma,
            posOrReason: a.pos,
            formsOrRedirect: a.forms.join(', '),
            roleOrDesc: a.ir_role || a.definition,
            source: src,
          });
        }
      }
      if (filter === 'all' || filter === 'unapproved') {
        for (const u of g.unapproved) {
          items.push({
            kind: 'unapproved',
            word: u.word,
            posOrReason: 'UNAPPROVED',
            formsOrRedirect: u.replacements.map((r) => `${r.word} (${r.when})`).join(' · '),
            roleOrDesc: u.reason,
            source: src,
          });
        }
      }
    }

    if (!query) return items;
    return items.filter(
      (item) =>
        item.word.toLowerCase().includes(query) ||
        item.posOrReason.toLowerCase().includes(query) ||
        item.formsOrRedirect.toLowerCase().includes(query) ||
        item.roleOrDesc.toLowerCase().includes(query)
    );
  }, [effectiveGlossaries, filter, search]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLemma = newLemma.trim().toLowerCase();
    if (!cleanLemma) {
      setFormError('Enter a lemma such as "settlement-record" or "verify".');
      return;
    }
    const parsedForms = newForms
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    const finalForms = parsedForms.length > 0 ? parsedForms : [cleanLemma];

    setFormError(null);
    onAddCustomEntry({
      lemma: cleanLemma,
      pos: newPos,
      forms: finalForms,
      ir_role: 'CUSTOM_DOMAIN_TERM',
      definition: newDef.trim() || `Custom ${newPos} entry for ${cleanLemma}.`,
    });
    setNewLemma('');
    setNewForms('');
    setNewDef('');
  };

  const handleCopyAddress = async (key: string, address: string) => {
    try {
      await navigator.clipboard.writeText(address);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div className="border border-slate-200 bg-white rounded-xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">
              Level 1 Lexicon Invariant Audit
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Deterministic verification of POS disjointness, form uniqueness, and closed redirect targets across active glossaries.
            </p>
          </div>
          <div
            className={`inline-flex items-center gap-2 text-sm font-semibold ${
              verification.passed ? 'text-emerald-700' : 'text-red-700'
            }`}
          >
            {verification.passed ? (
              <>
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  Verified · {verification.approvedCount} lemmas · {verification.surfaceFormCount} forms
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">
                  Failed · {verification.violations.length} invariant violation(s)
                </span>
              </>
            )}
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/50 md:grid-cols-2 md:divide-y-0 lg:grid-cols-5 lg:divide-x">
          {verification.invariants.map((inv) => (
            <div
              key={inv.id}
              className={`p-3.5 ${inv.passed ? '' : 'bg-red-50/70'}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900">{inv.label}</span>
                {inv.passed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 shrink-0">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Pass</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-red-700 shrink-0">
                    <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Fail</span>
                  </span>
                )}
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{inv.detail}</p>
            </div>
          ))}
        </div>

        <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50/40 divide-y divide-slate-200">
          <div className="px-4 py-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="text-xs font-semibold text-slate-900">
                Lexicon Set uor-addr (JCS RFC 8785 + Unicode NFC + SHA-256)
              </div>
              <div className="mt-1 font-mono text-xs text-slate-800 break-all tabular-nums">
                {verification.lexiconSetAddress}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyAddress('set', verification.lexiconSetAddress)}
              className="inline-flex items-center gap-1.5 self-start sm:self-center rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'set' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy Set Address</span>
                </>
              )}
            </button>
          </div>

          <div className="divide-y divide-slate-100 bg-white rounded-b-lg">
            {verification.lexiconRecords.map((rec) => {
              const rowKey = `${rec.id}@${rec.version}`;
              return (
                <div
                  key={rowKey}
                  className="px-4 py-2.5 flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-3 min-w-0">
                    <span className="font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {rowKey}
                    </span>
                    <span className="font-mono text-xs text-slate-600 break-all tabular-nums">
                      {rec.contentAddress}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyAddress(rowKey, rec.contentAddress)}
                    aria-label={`Copy uor-addr for ${rowKey}`}
                    className="inline-flex items-center gap-1 self-start sm:self-center text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap shrink-0"
                  >
                    {copiedKey === rowKey ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span className="text-emerald-700">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {verification.violations.length > 0 && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-4">
            <h2 className="text-xs font-semibold text-red-800">Invariant Violations</h2>
            <ul className="mt-2 space-y-1.5 text-xs text-red-900">
              {verification.violations.map((v, i) => (
                <li key={i} className="font-mono">
                  [{v.rule}] ({v.source}): {v.message}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <section className="border border-slate-200 bg-white rounded-xl p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Test Custom Technical Name or Verb
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Register a domain entry (or intentionally test a colliding noun/verb like &quot;state&quot; as VERB_TRANSITIVE) to observe live invariant enforcement.
            </p>
          </div>
          {customEntries.length > 0 && (
            <button
              type="button"
              onClick={onResetCustomEntries}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Custom Entries ({customEntries.length})</span>
            </button>
          )}
        </div>

        <form onSubmit={handleAddSubmit} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="custom-lemma" className="block text-xs font-medium text-slate-700">
              Lemma
            </label>
            <input
              id="custom-lemma"
              type="text"
              value={newLemma}
              onChange={(e) => setNewLemma(e.target.value)}
              placeholder="e.g. settlement-record"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="custom-pos" className="block text-xs font-medium text-slate-700">
              Part of Speech
            </label>
            <select
              id="custom-pos"
              value={newPos}
              onChange={(e) => setNewPos(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
            >
              {Array.from(ALLOWED_POS).map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="custom-forms" className="block text-xs font-medium text-slate-700">
              Surface Forms (comma-separated)
            </label>
            <input
              id="custom-forms"
              type="text"
              value={newForms}
              onChange={(e) => setNewForms(e.target.value)}
              placeholder="e.g. settlement-record, settlement-records"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Entry</span>
            </button>
          </div>
        </form>
        {formError && <p className="mt-2 text-xs text-red-700">{formError}</p>}
      </section>

      <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="border-b border-slate-200 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative w-full sm:w-80">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <label htmlFor="lexicon-search" className="sr-only">
              Search lexicon entries
            </label>
            <input
              id="lexicon-search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lemmas, forms, or banned words..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'approved', label: 'Approved' },
                { id: 'unapproved', label: 'Unapproved' },
                { id: 'nouns', label: 'Nouns' },
                { id: 'verbs', label: 'Verbs' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  filter === tab.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600">
                <th className="px-4 py-2.5">Lemma / Word</th>
                <th className="px-4 py-2.5">Classification</th>
                <th className="px-4 py-2.5">Surface Forms or Redirects</th>
                <th className="px-4 py-2.5">IR Role / Rationale</th>
                <th className="px-4 py-2.5 text-right">Glossary</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                    No lexicon entries match &quot;{search}&quot;.
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={`${row.source}-${row.word}-${idx}`} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 whitespace-nowrap">
                      {row.word}
                    </td>
                    <td className="px-4 py-2.5 font-mono whitespace-nowrap">
                      {row.kind === 'unapproved' ? (
                        <span className="text-red-700 font-medium">UNAPPROVED</span>
                      ) : (
                        <span className="text-slate-700">{row.posOrReason}</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700">{row.formsOrRedirect}</td>
                    <td className="px-4 py-2.5 text-slate-600">{row.roleOrDesc}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {row.source}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
