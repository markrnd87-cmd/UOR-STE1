import React, { useMemo, useState } from 'react';
import { Download, GitBranch, Menu } from 'lucide-react';
import { REPO_FILES, REPO_NAME } from './data/repoManifest';
import { parseGlossaryToml, type ApprovedEntry } from './lib/tomlParser';
import { buildZipArchive } from './lib/zipBuilder';
import { SidebarNav, type NavSection } from './components/SidebarNav';
import { RepositoryView } from './components/RepositoryView';
import { WorkbenchView } from './components/WorkbenchView';
import { LexiconView } from './components/LexiconView';
import { SkillSpecView } from './components/SkillSpecView';
import { GitHubGuideModal } from './components/GitHubGuideModal';

const SECTION_LABELS: Record<NavSection, string> = {
  repository: 'Repository',
  workbench: 'Linter Workbench',
  lexicon: 'Lexicon Registry',
  skill: 'Skill & Spec',
};

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('repository');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [pushGuideOpen, setPushGuideOpen] = useState(false);
  const [customEntries, setCustomEntries] = useState<ApprovedEntry[]>([]);

  const baseGlossaries = useMemo(() => {
    return REPO_FILES.filter((f) => f.path.endsWith('.toml')).map((f) =>
      parseGlossaryToml(f.content, f.name)
    );
  }, []);

  const allGlossaries = useMemo(() => {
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

  const totalApprovedCount = useMemo(
    () => allGlossaries.reduce((acc, g) => acc + g.approved.length, 0),
    [allGlossaries]
  );

  const handleDownloadZip = () => {
    const archiveBytes = buildZipArchive(
      REPO_FILES.map((file) => ({
        path: `${REPO_NAME}/${file.path}`,
        content: file.content,
      }))
    );
    const copy = new Uint8Array(archiveBytes.length);
    copy.set(archiveBytes);
    const blob = new Blob([copy.buffer], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${REPO_NAME}.zip`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <SidebarNav
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        fileCount={REPO_FILES.length}
        approvedCount={totalApprovedCount}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-mono font-semibold text-slate-900 whitespace-nowrap">
                uor-ste1
              </span>
              <span className="text-slate-300" aria-hidden="true">/</span>
              <span className="text-slate-600 truncate">{SECTION_LABELS[activeSection]}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setPushGuideOpen(true)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              <GitBranch className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Push to GitHub</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 sm:px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sm:hidden">Download .zip</span>
              <span className="hidden sm:inline">Download Repository (.zip)</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1280px] w-full mx-auto">
          {activeSection === 'repository' && (
            <RepositoryView
              files={REPO_FILES}
              onDownloadZip={handleDownloadZip}
              onOpenPushGuide={() => setPushGuideOpen(true)}
            />
          )}
          {activeSection === 'workbench' && <WorkbenchView glossaries={allGlossaries} />}
          {activeSection === 'lexicon' && (
            <LexiconView
              baseGlossaries={baseGlossaries}
              customEntries={customEntries}
              onAddCustomEntry={(entry) => setCustomEntries((prev) => [...prev, entry])}
              onResetCustomEntries={() => setCustomEntries([])}
            />
          )}
          {activeSection === 'skill' && <SkillSpecView />}
        </main>
      </div>

      <GitHubGuideModal
        open={pushGuideOpen}
        onClose={() => setPushGuideOpen(false)}
        onDownloadZip={handleDownloadZip}
      />
    </div>
  );
}
