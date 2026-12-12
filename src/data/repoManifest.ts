import readmeRaw from '../../README.md?raw';
import skillRaw from '../../SKILL.md?raw';
import licenseRaw from '../../LICENSE?raw';
import ciWorkflowRaw from '../../.github/workflows/uor-ste1-ci.yml?raw';
import coreTomlRaw from '../../glossary/uor.ste1.core.toml?raw';
import coreJsonRaw from '../../glossary/uor.ste1.core.json?raw';
import taskTomlRaw from '../../glossary/uor.mcp.task.toml?raw';
import taskJsonRaw from '../../glossary/uor.mcp.task.json?raw';
import lexiconLockRaw from '../../glossary/lexicon.lock.json?raw';
import lexLintPyRaw from '../../scripts/uor-lexicon-lint.py?raw';
import steLintPyRaw from '../../scripts/uor-ste1-lint.py?raw';
import registryTexRaw from '../../src/UorSte1/Registry.lex.tex?raw';
import specTexRaw from '../../src/UorSte1/Specification.lex.tex?raw';
import wildSpecRaw from '../../tests/fixtures/wild_spec.md?raw';
import normalizedSpecRaw from '../../tests/fixtures/normalized_spec.md?raw';
import settleStepTexRaw from '../../tests/fixtures/settle_step.lex.tex?raw';

export interface RepoFileEntry {
  path: string;
  folder: string;
  name: string;
  language: 'markdown' | 'toml' | 'json' | 'python' | 'latex' | 'yaml' | 'text';
  summary: string;
  content: string;
}

const GITIGNORE_RAW = `__pycache__/
*.py[cod]
.venv/
.pytest_cache/
.DS_Store
dist/
build/
`;

export const REPO_NAME = 'uor-ste1';

export const REPO_FILES: RepoFileEntry[] = [
  {
    path: 'README.md',
    folder: 'root',
    name: 'README.md',
    language: 'markdown',
    summary: 'Repository overview, dual-level architecture, and CLI quickstart',
    content: readmeRaw,
  },
  {
    path: 'SKILL.md',
    folder: 'root',
    name: 'SKILL.md',
    language: 'markdown',
    summary: 'Agent-facing instruction skill for rewriting prose into UOR-STE1',
    content: skillRaw,
  },
  {
    path: 'LICENSE',
    folder: 'root',
    name: 'LICENSE',
    language: 'text',
    summary: 'Apache License 2.0',
    content: licenseRaw,
  },
  {
    path: '.gitignore',
    folder: 'root',
    name: '.gitignore',
    language: 'text',
    summary: 'Standard Python and build artifact ignores',
    content: GITIGNORE_RAW,
  },
  {
    path: '.github/workflows/uor-ste1-ci.yml',
    folder: '.github/workflows',
    name: 'uor-ste1-ci.yml',
    language: 'yaml',
    summary: 'GitHub Actions CI running Level 1 and Level 2 verification',
    content: ciWorkflowRaw,
  },
  {
    path: 'glossary/uor.ste1.core.toml',
    folder: 'glossary',
    name: 'uor.ste1.core.toml',
    language: 'toml',
    summary: 'Core UOR-STE1 approved dictionary, redirects, and banned phrases',
    content: coreTomlRaw,
  },
  {
    path: 'glossary/uor.ste1.core.json',
    folder: 'glossary',
    name: 'uor.ste1.core.json',
    language: 'json',
    summary: 'Content-addressed canonical JSON build of uor.ste1.core with uor-addr digest',
    content: coreJsonRaw,
  },
  {
    path: 'glossary/uor.mcp.task.toml',
    folder: 'glossary',
    name: 'uor.mcp.task.toml',
    language: 'toml',
    summary: 'Domain glossary extension for MCP task state-machine contracts',
    content: taskTomlRaw,
  },
  {
    path: 'glossary/uor.mcp.task.json',
    folder: 'glossary',
    name: 'uor.mcp.task.json',
    language: 'json',
    summary: 'Content-addressed canonical JSON build of uor.mcp.task with uor-addr digest',
    content: taskJsonRaw,
  },
  {
    path: 'glossary/lexicon.lock.json',
    folder: 'glossary',
    name: 'lexicon.lock.json',
    language: 'json',
    summary: 'Pinned uor-addr lockfile for shipped core and domain glossaries',
    content: lexiconLockRaw,
  },
  {
    path: 'scripts/uor-lexicon-lint.py',
    folder: 'scripts',
    name: 'uor-lexicon-lint.py',
    language: 'python',
    summary: 'Level 1 verifier checking POS disjointness and redirect integrity',
    content: lexLintPyRaw,
  },
  {
    path: 'scripts/uor-ste1-lint.py',
    folder: 'scripts',
    name: 'uor-ste1-lint.py',
    language: 'python',
    summary: 'Level 2 structural, closed-lexicon, and POS prose linter',
    content: steLintPyRaw,
  },
  {
    path: 'src/UorSte1/Registry.lex.tex',
    folder: 'src/UorSte1',
    name: 'Registry.lex.tex',
    language: 'latex',
    summary: 'Self-hosting LexLean formalization of lexicon invariants',
    content: registryTexRaw,
  },
  {
    path: 'src/UorSte1/Specification.lex.tex',
    folder: 'src/UorSte1',
    name: 'Specification.lex.tex',
    language: 'latex',
    summary: 'Self-hosting LexLean formalization of atomic sentence rules',
    content: specTexRaw,
  },
  {
    path: 'tests/fixtures/wild_spec.md',
    folder: 'tests/fixtures',
    name: 'wild_spec.md',
    language: 'markdown',
    summary: 'Unnormalized agent prompt demonstrating deterministic lint errors',
    content: wildSpecRaw,
  },
  {
    path: 'tests/fixtures/normalized_spec.md',
    folder: 'tests/fixtures',
    name: 'normalized_spec.md',
    language: 'markdown',
    summary: 'UOR-STE1 compliant Markdown specification fixture',
    content: normalizedSpecRaw,
  },
  {
    path: 'tests/fixtures/settle_step.lex.tex',
    folder: 'tests/fixtures',
    name: 'settle_step.lex.tex',
    language: 'latex',
    summary: 'UOR-STE1 compliant LexLean module for MCP task settlement',
    content: settleStepTexRaw,
  },
];

export const WORKBENCH_PRESETS = [
  {
    id: 'wild',
    label: 'Wild Agent Prompt',
    content: wildSpecRaw,
  },
  {
    id: 'normalized',
    label: 'Normalized Spec',
    content: normalizedSpecRaw,
  },
  {
    id: 'lextex',
    label: 'LexLean Module',
    content: settleStepTexRaw,
  },
  {
    id: 'registry',
    label: 'Registry Spec',
    content: registryTexRaw,
  },
];
