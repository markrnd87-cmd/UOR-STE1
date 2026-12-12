import React from 'react';
import { FolderGit2, Terminal, BookOpen, FileCode2, X } from 'lucide-react';

export type NavSection = 'repository' | 'workbench' | 'lexicon' | 'skill';

interface SidebarNavProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  fileCount: number;
  approvedCount: number;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'repository', label: 'Repository', icon: FolderGit2 },
  { id: 'workbench', label: 'Linter Workbench', icon: Terminal },
  { id: 'lexicon', label: 'Lexicon Registry', icon: BookOpen },
  { id: 'skill', label: 'Skill & Spec', icon: FileCode2 },
];

export function SidebarNav({
  activeSection,
  onSelectSection,
  fileCount,
  approvedCount,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const navContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-white px-4 py-6">
      <div>
        <div className="px-2 pb-6">
          <div className="text-base font-semibold tracking-tight text-slate-900">
            UOR-STE1
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Controlled Natural Language for LexLean and AI agents
          </p>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectSection(item.id);
                  onCloseMobile();
                }}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-4 px-2 text-xs text-slate-500 space-y-1.5">
        <div className="flex items-center justify-between">
          <span>Repository Files</span>
          <span className="font-mono tabular-nums text-slate-700">{fileCount}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Core &amp; Domain Lemmas</span>
          <span className="font-mono tabular-nums text-slate-700">{approvedCount}</span>
        </div>
        <div className="pt-1 text-slate-400">
          Apache-2.0 · Python 3.11+
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-64 lg:shrink-0">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <div className="relative z-50 w-64 max-w-full bg-white h-full">
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-md p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            {navContent}
          </div>
        </div>
      )}
    </>
  );
}
