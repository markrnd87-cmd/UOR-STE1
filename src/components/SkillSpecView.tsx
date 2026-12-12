import React from 'react';
import { REPO_FILES } from '../data/repoManifest';

const CONTRACT_VERBS = [
  {
    verb: 'require',
    pos: 'VERB_TRANSITIVE',
    role: 'Precondition',
    usage: 'The server requires that the task-status is active-status.',
    replaces: 'ensure, must, should',
  },
  {
    verb: 'check',
    pos: 'VERB_TRANSITIVE',
    role: 'Decidable Runtime/Lint Test',
    usage: 'The server checks the task-status of the task.',
    replaces: 'validate, inspect, audit, ensure',
  },
  {
    verb: 'verify',
    pos: 'VERB_TRANSITIVE',
    role: 'Kernel Proof Check',
    usage: 'The kernel verifies the state transition.',
    replaces: 'certify, double-check, ensure',
  },
  {
    verb: 'guarantee',
    pos: 'VERB_TRANSITIVE',
    role: 'Postcondition / Invariant',
    usage: 'The transition guarantees that the store remains valid.',
    replaces: 'promise, preserve, shall maintain',
  },
];

const PIPELINE_STAGES = [
  {
    step: '01. Wild Prose Normalization',
    detail:
      'Agents apply SKILL.md to split compound clauses, eliminate passive voice, and replace open-world synonyms with approved UOR-STE1 tokens.',
  },
  {
    step: '02. Dual Deterministic Linter Gate',
    detail:
      'uor-lexicon-lint.py verifies Noun/Verb POS disjointness; uor-ste1-lint.py validates sentence limits, active voice, and closed-lexicon compliance.',
  },
  {
    step: '03. LexLean Typed Semantic IR',
    detail:
      'Compliant sentences parse cleanly into .lex.tex definitions, theorems, and state transitions anchored to \\useglossary{uor.ste1.core@1.0.0}.',
  },
  {
    step: '04. Synchronized Dual Emission',
    detail:
      'From a single IR digest, LexLean emits kernel-checked Lean 4 code and canonical UOR-STE1 tool contracts for downstream AI agents.',
  },
];

export function SkillSpecView() {
  const skillFile = REPO_FILES.find((f) => f.path === 'SKILL.md');

  return (
    <div className="space-y-6">
      <div className="border border-slate-200 bg-white rounded-xl p-6">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          UOR-STE1 Skill &amp; Architecture Specification
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          How UOR-STE1 merges aerospace Controlled Natural Language constraints with LexLean formal verification.
        </p>

        <div className="mt-6 grid grid-cols-1 divide-y divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/50 md:grid-cols-2 md:divide-y-0 lg:grid-cols-4 lg:divide-x">
          {PIPELINE_STAGES.map((stage) => (
            <div key={stage.step} className="p-4">
              <div className="text-sm font-semibold text-slate-900">{stage.step}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{stage.detail}</p>
            </div>
          ))}
        </div>
      </div>

      <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">
            Contract Verb Disambiguation
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Ambiguous specification verbs such as &quot;ensure&quot; and &quot;validate&quot; are banned in favor of four distinct formal verbs.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                <th className="px-6 py-2.5">Approved Verb</th>
                <th className="px-6 py-2.5">Formal Role</th>
                <th className="px-6 py-2.5">Canonical Example</th>
                <th className="px-6 py-2.5">Replaces Banned Words</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {CONTRACT_VERBS.map((row) => (
                <tr key={row.verb} className="hover:bg-slate-50/80">
                  <td className="px-6 py-3 font-mono font-semibold text-slate-900">{row.verb}</td>
                  <td className="px-6 py-3 text-slate-700">{row.role}</td>
                  <td className="px-6 py-3 font-mono text-slate-700">{row.usage}</td>
                  <td className="px-6 py-3 font-mono text-red-700">{row.replaces}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {skillFile && (
        <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
          <div className="border-b border-slate-200 px-6 py-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">SKILL.md (Agent Prompt Specification)</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Included at the repository root for Claude Code, Cursor, and MCP agent toolchains.
              </p>
            </div>
            <span className="font-mono text-xs text-slate-500">SKILL.md</span>
          </div>
          <pre className="max-h-[420px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100 whitespace-pre-wrap">
            {skillFile.content}
          </pre>
        </section>
      )}
    </div>
  );
}
