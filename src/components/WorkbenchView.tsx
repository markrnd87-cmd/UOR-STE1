import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Check,
  RotateCcw,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { GlossaryDocument } from '../lib/tomlParser';
import { lintUorSte1Text } from '../lib/steLinter';
import { compileSte1Preview } from '../lib/lexLeanCompiler';
import { WORKBENCH_PRESETS } from '../data/repoManifest';

interface WorkbenchViewProps {
  glossaries: GlossaryDocument[];
}

type OutputTab = 'diagnostics' | 'lextex' | 'contract' | 'lean';

export function WorkbenchView({ glossaries }: WorkbenchViewProps) {
  const [sourceText, setSourceText] = useState<string>(WORKBENCH_PRESETS[0].content);
  const [activePreset, setActivePreset] = useState<string>(WORKBENCH_PRESETS[0].id);
  const [strictUnknown, setStrictUnknown] = useState<boolean>(true);
  const [outputTab, setOutputTab] = useState<OutputTab>('diagnostics');
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);
  const [copiedAddr, setCopiedAddr] = useState<boolean>(false);
  const [showLexiconDetails, setShowLexiconDetails] = useState<boolean>(false);

  const lintResult = useMemo(
    () => lintUorSte1Text(sourceText, glossaries, { strictUnknown }),
    [sourceText, glossaries, strictUnknown]
  );

  const compiled = useMemo(
    () =>
      compileSte1Preview(
        sourceText,
        lintResult.activeGlossaries,
        lintResult.lexiconSetAddress
      ),
    [sourceText, lintResult.activeGlossaries, lintResult.lexiconSetAddress]
  );

  const handleSelectPreset = (id: string) => {
    const preset = WORKBENCH_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    setActivePreset(id);
    setSourceText(preset.content);
  };

  const activeArtifactText =
    outputTab === 'lextex'
      ? compiled.lexTex
      : outputTab === 'contract'
      ? compiled.agentContract
      : outputTab === 'lean'
      ? compiled.leanSkeleton
      : '';

  const handleCopyArtifact = async () => {
    if (!activeArtifactText) return;
    try {
      await navigator.clipboard.writeText(activeArtifactText);
      setCopiedOutput(true);
      setTimeout(() => setCopiedOutput(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyLexiconAddr = async () => {
    try {
      await navigator.clipboard.writeText(lintResult.lexiconSetAddress);
      setCopiedAddr(true);
      setTimeout(() => setCopiedAddr(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const tokenCoverage =
    lintResult.wordCount > 0
      ? Math.round((lintResult.approvedTokenCount / lintResult.wordCount) * 100)
      : 100;

  return (
    <div className="space-y-6">
      <div className="border border-slate-200 bg-white p-5 rounded-xl space-y-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            UOR-STE1 Linter &amp; LexLean Workbench
          </h1>
          <p className="text-sm text-slate-600">
            Test agent prompts, Markdown contracts, and LexLean modules against the closed UOR-STE1 core and domain glossaries.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
            {WORKBENCH_PRESETS.map((preset) => {
              const selected = activePreset === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    selected
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => {
              setActivePreset('custom');
              setSourceText('');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Clear</span>
          </button>
        </div>

        <div className="border-t border-slate-100 pt-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-2.5 min-w-0">
              <span className="text-xs font-semibold text-slate-700 whitespace-nowrap">
                Lexicon uor-addr
              </span>
              <span className="font-mono text-xs text-slate-800 break-all tabular-nums">
                {lintResult.lexiconSetAddress}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowLexiconDetails((prev) => !prev)}
                aria-expanded={showLexiconDetails}
                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <span className="tabular-nums">
                  {lintResult.lexiconRecords.length} glossaries
                </span>
                {showLexiconDetails ? (
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={handleCopyLexiconAddr}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                {copiedAddr ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Address</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {showLexiconDetails && (
            <div className="mt-2.5 rounded-lg border border-slate-200 bg-slate-50/50 divide-y divide-slate-200">
              {lintResult.lexiconRecords.map((rec) => (
                <div
                  key={`${rec.id}@${rec.version}`}
                  className="px-3 py-2 flex flex-col gap-0.5 sm:flex-row sm:items-center sm:justify-between text-xs"
                >
                  <span className="font-mono font-medium text-slate-800 whitespace-nowrap">
                    {rec.id}@{rec.version}
                  </span>
                  <span className="font-mono text-slate-600 break-all tabular-nums">
                    {rec.contentAddress}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-stretch">
        <section
          aria-label="Specification input editor"
          className="lg:col-span-6 flex flex-col border border-slate-200 bg-white rounded-xl overflow-hidden"
        >
          <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-4">
            <label htmlFor="spec-editor" className="text-sm font-semibold text-slate-900">
              Specification Input (Markdown or .lex.tex)
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none whitespace-nowrap">
              <input
                type="checkbox"
                checked={strictUnknown}
                onChange={(e) => setStrictUnknown(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span>Strict closed lexicon</span>
            </label>
          </div>

          <textarea
            id="spec-editor"
            value={sourceText}
            onChange={(e) => {
              setActivePreset('custom');
              setSourceText(e.target.value);
            }}
            spellCheck={false}
            placeholder="Write UOR-STE1 Markdown or \begin{lexlean} prose here..."
            className="min-h-[420px] w-full flex-1 resize-y bg-slate-50/50 p-4 font-mono text-xs leading-relaxed text-slate-900 focus:bg-white focus:outline-none"
          />

          <div className="border-t border-slate-200 bg-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <span className="font-mono tabular-nums">{lintResult.sentenceCount} sentences</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{lintResult.wordCount} words</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{tokenCoverage}% in lexicon</span>
            </div>
            <div className="font-mono text-[11px] text-slate-400">
              IR digest: {compiled.digest}
            </div>
          </div>
        </section>

        <section
          aria-label="Linter and compiler output"
          className="lg:col-span-6 flex flex-col border border-slate-200 bg-white rounded-xl overflow-hidden"
        >
          <div className="border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-3 overflow-x-auto">
            <div role="tablist" aria-label="Compiler output views" className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 shrink-0">
              {(
                [
                  { id: 'diagnostics', label: `Diagnostics (${lintResult.diagnostics.length})` },
                  { id: 'lextex', label: '.lex.tex IR' },
                  { id: 'contract', label: 'Agent Contract' },
                  { id: 'lean', label: 'Lean 4 Kernel' },
                ] as const
              ).map((tab) => {
                const active = outputTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setOutputTab(tab.id)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                      active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {outputTab === 'diagnostics' ? (
              <div
                className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0 ${
                  lintResult.passed ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                {lintResult.passed ? (
                  <>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Passed</span>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-4 w-4" aria-hidden="true" />
                    <span className="tabular-nums">
                      Failed · {lintResult.diagnostics.length}
                    </span>
                  </>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleCopyArtifact}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {copiedOutput ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Output</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto max-h-[480px] p-4">
            {outputTab === 'diagnostics' ? (
              sourceText.trim().length === 0 ? (
                <div className="flex h-64 flex-col items-center justify-center text-center px-4">
                  <p className="text-sm font-medium text-slate-900">No specification text entered</p>
                  <p className="mt-1 text-xs text-slate-500 max-w-sm">
                    Type UOR-STE1 sentences on the left or choose one of the repository fixtures above to inspect live diagnostics.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectPreset('wild')}
                    className="mt-4 rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    Load Wild Agent Prompt
                  </button>
                </div>
              ) : lintResult.passed ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>All UOR-STE1 structural, lexical, and POS checks passed</span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-emerald-900">
                    Every sentence respects active voice, simple present tense, atomic word limits, and verified tokens from {lintResult.activeGlossaries.join(', ')}.
                  </p>
                  <p className="mt-2 font-mono text-[11px] text-emerald-800 break-all tabular-nums">
                    Lexicon uor-addr: {lintResult.lexiconSetAddress}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setOutputTab('lextex')}
                      className="rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                    >
                      Inspect .lex.tex IR
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutputTab('contract')}
                      className="rounded-md border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-50"
                    >
                      Inspect Agent Contract
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {lintResult.diagnostics.map((d, idx) => (
                    <li
                      key={`${d.line}-${d.rule}-${idx}`}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 font-medium text-red-700">
                          <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Error</span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-slate-700 tabular-nums">Line {d.line}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="font-mono text-slate-600">{d.rule}</span>
                      </div>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-800">{d.message}</p>
                    </li>
                  ))}
                </ul>
              )
            ) : (
              <pre className="rounded-lg bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100 overflow-x-auto whitespace-pre-wrap">
                {activeArtifactText}
              </pre>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
