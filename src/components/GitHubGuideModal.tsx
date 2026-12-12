import React, { useState } from 'react';
import { X, Copy, Check, Download } from 'lucide-react';

interface GitHubGuideModalProps {
  open: boolean;
  onClose: () => void;
  onDownloadZip: () => void;
}

export function GitHubGuideModal({ open, onClose, onDownloadZip }: GitHubGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const gitCommands = `unzip uor-ste1.zip -d uor-ste1
cd uor-ste1
git init -b main
git add .
git commit -m "feat: initialize uor-ste1 lexicon, dual linter, and LexLean specs"
gh repo create uor-ste1 --public --source=. --remote=origin --push`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(gitCommands);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="github-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="github-guide-title" className="text-lg font-semibold text-slate-900">
              Publish uor-ste1 to GitHub
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Download the standalone archive and initialize a repository with GitHub Actions CI pre-configured.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close GitHub setup guide"
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div>
              <div className="text-sm font-medium text-slate-900">1. Download Repository Bundle</div>
              <div className="text-xs text-slate-500 mt-0.5">
                Includes Python linters, TOML glossaries, SKILL.md, LexLean specs, and CI workflow.
              </div>
            </div>
            <button
              type="button"
              onClick={onDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>uor-ste1.zip</span>
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <div className="text-sm font-medium text-slate-900">2. Initialize and Push with Git</div>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Commands</span>
                  </>
                )}
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto rounded-lg bg-slate-950 p-4 font-mono text-xs text-slate-100 leading-relaxed">
              {gitCommands}
            </pre>
          </div>
        </div>

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
