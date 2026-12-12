import React, { useState } from 'react';
import { Copy, Check, Download, FileText, Folder, GitBranch } from 'lucide-react';
import type { RepoFileEntry } from '../data/repoManifest';

interface RepositoryViewProps {
  files: RepoFileEntry[];
  onDownloadZip: () => void;
  onOpenPushGuide: () => void;
}

const FOLDER_ORDER = ['root', '.github/workflows', 'glossary', 'scripts', 'src/UorSte1', 'tests/fixtures'];

export function RepositoryView({ files, onDownloadZip, onOpenPushGuide }: RepositoryViewProps) {
  const [selectedPath, setSelectedPath] = useState<string>(files[0]?.path ?? 'README.md');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [copiedCmd, setCopiedCmd] = useState(false);

  const selectedFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const lines = selectedFile ? selectedFile.content.split(/\r?\n/) : [];
  const byteCount = selectedFile ? new TextEncoder().encode(selectedFile.content).length : 0;

  const grouped = FOLDER_ORDER.map((folder) => ({
    folder,
    items: files.filter((f) => f.folder === folder),
  })).filter((g) => g.items.length > 0);

  const handleCopyFile = async () => {
    if (!selectedFile) return;
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopiedPath(selectedFile.path);
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      // Clipboard restricted in non-HTTPS contexts
    }
  };

  const handleDownloadSingleFile = () => {
    if (!selectedFile) return;
    const blob = new Blob([selectedFile.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = selectedFile.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const quickCli = `python3 scripts/uor-lexicon-lint.py --check-lock glossary/lexicon.lock.json glossary/uor.ste1.core.json glossary/uor.mcp.task.json
python3 scripts/uor-ste1-lint.py tests/fixtures/settle_step.lex.tex src/UorSte1/Registry.lex.tex`;

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(quickCli);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 border border-slate-200 bg-white p-6 rounded-xl sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            uor-ste1 GitHub Repository
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete standalone repository with Level 1/2 Python linters, content-addressed TOML/JSON glossaries (uor-addr), self-hosting LexLean specs, and GitHub Actions CI.
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-mono tabular-nums">{files.length} files</span>
            <span aria-hidden="true">·</span>
            <span>Zero Python dependencies</span>
            <span aria-hidden="true">·</span>
            <span>Apache-2.0</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenPushGuide}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <GitBranch className="h-4 w-4" aria-hidden="true" />
            <span>GitHub Setup Guide</span>
          </button>
          <button
            type="button"
            onClick={onDownloadZip}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Download uor-ste1.zip</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 items-start">
        <section
          aria-label="Repository file tree"
          className="lg:col-span-4 border border-slate-200 bg-white rounded-xl overflow-hidden"
        >
          <div className="border-b border-slate-200 px-4 py-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Repository Files</h2>
            <span className="font-mono text-xs tabular-nums text-slate-500">{files.length} items</span>
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {grouped.map((group) => (
              <div key={group.folder} className="py-2">
                {group.folder !== 'root' && (
                  <div className="flex items-center gap-2 px-4 py-1.5 text-xs font-medium text-slate-500">
                    <Folder className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                    <span className="font-mono">{group.folder}/</span>
                  </div>
                )}
                <ul className="space-y-0.5 px-2">
                  {group.items.map((file) => {
                    const active = selectedFile?.path === file.path;
                    return (
                      <li key={file.path}>
                        <button
                          type="button"
                          onClick={() => setSelectedPath(file.path)}
                          aria-pressed={active}
                          className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left text-xs transition-colors ${
                            active
                              ? 'bg-blue-50 text-blue-700 font-medium'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2 min-w-0">
                            <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" aria-hidden="true" />
                            <span className="font-mono truncate">{file.name}</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums text-slate-400 shrink-0 ml-2">
                            {file.content.split(/\r?\n/).length}L
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </section>

        <section
          aria-label="File source viewer"
          className="lg:col-span-8 border border-slate-200 bg-white rounded-xl overflow-hidden"
        >
          {selectedFile && (
            <>
              <div className="border-b border-slate-200 px-5 py-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="font-mono text-sm font-medium text-slate-900 truncate">
                    {selectedFile.path}
                  </div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span>{selectedFile.summary}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{lines.length} lines</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{byteCount} bytes</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopyFile}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    {copiedPath === selectedFile.path ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy File</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSingleFile}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Save Raw</span>
                  </button>
                </div>
              </div>

              <div className="max-h-[540px] overflow-auto bg-slate-950 text-slate-100 p-4 text-xs leading-relaxed font-mono">
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((lineText, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/70">
                        <td className="select-none pr-4 text-right text-slate-500 tabular-nums w-10 align-top">
                          {idx + 1}
                        </td>
                        <td className="whitespace-pre text-slate-100">{lineText || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>

      <section className="border border-slate-200 bg-white rounded-xl p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Local CLI &amp; GitHub Actions Verification
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              After unzipping or cloning the repository, run both Level 1 and Level 2 verification locally with Python 3.11+.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCli}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {copiedCmd ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Copied Commands</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Copy CLI Commands</span>
              </>
            )}
          </button>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100 leading-relaxed">
          {quickCli}
        </pre>
      </section>
    </div>
  );
}
