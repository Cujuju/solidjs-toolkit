import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test, { after } from 'node:test';
import toolkitChecks, { plan } from './verify.config.mjs';

// Git hooks may pass their own checkout and index to subprocesses.
for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_COMMON_DIR']) delete process.env[key];

const manifest = (/** @type {string} */ name, deps = {}) => JSON.stringify({ name: `@cujuju/${name}`, ...deps });
const folders = (/** @type {string[]} */ ...names) => names.map((name) => `packages/${name}`).sort();
const LEAF = 'packages/leaf/src/index.ts';

// Each package here reaches `leaf` from src/reach.ts without declaring it.
const REACHES = {
  'by-import': "import x from '../../leaf/src/index.js';",
  'by-type': "import type { X } from '../../leaf/src/index.js';",
  'by-create-require': "createRequire(import.meta.url)('../../leaf/src/index.js');",
  'by-glob': "import.meta.glob('../../leaf/src/*.css', { query: '?raw' });",
  'by-url': "readFileSync(new URL('../../leaf/data.json', import.meta.url));",
  'by-cwd': "readFileSync('../leaf/data.json');",
};
// These name no package, so they count as using every one.
const REACHES_ALL = {
  'by-package-glob': "import.meta.glob('../../*/package.json');",
  'by-computed-import': 'await import(`../../${name}/src/index.ts`);',
  'by-computed-cwd': 'readFileSync(`../${name}/package.json`);',
  'by-segments': "readdirSync(join(__dirname, '..', '..', name));",
  'by-parent-scan': "readdirSync('..');",
};

// `mid` uses `leaf`, `top` uses `mid`, `other` uses neither.
const root = mkdtempSync(path.join(tmpdir(), 'toolkit-verify-'));
after(() => rmSync(root, { recursive: true, force: true }));
execFileSync('git', ['-C', root, 'init', '-q']);
for (const [file, source] of Object.entries({
  'packages/leaf/package.json': manifest('leaf'),
  [LEAF]: '',
  'packages/mid/package.json': manifest('mid', { peerDependencies: { '@cujuju/leaf': 'workspace:^' } }),
  'packages/top/package.json': manifest('top', { devDependencies: { '@cujuju/mid': 'workspace:^' } }),
  'packages/other/package.json': manifest('other', { dependencies: { 'solid-js': '^1' } }),
  'packages/other/src/index.ts': "import './local.js'; import.meta.glob('../**/*.css'); parts.every((part) => part !== '..');",
  'playground/package.json': manifest('playground'),
  'packages/_shared/testing.ts': '',
  ...Object.fromEntries(Object.entries({ ...REACHES, ...REACHES_ALL }).flatMap(([name, source]) =>
    [[`packages/${name}/package.json`, manifest(name)], [`packages/${name}/src/reach.ts`, source]])),
})) {
  mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  writeFileSync(path.join(root, file), source);
}

test('a changed package brings in direct, indirect and undeclared dependents, and nothing else', () => {
  assert.deepEqual(plan(root, [LEAF]), { reason: null, folders: folders('leaf', 'mid', 'top', ...Object.keys(REACHES), ...Object.keys(REACHES_ALL)) });
  assert.deepEqual(plan(root, ['packages/other/src/index.ts']).folders, folders('other', ...Object.keys(REACHES_ALL)));
});

test('a file added to or deleted from a package runs the same packages as an edit', () => {
  assert.deepEqual(plan(root, ['packages/leaf/src/gone.ts']), plan(root, [LEAF]));
});

test('runs every package when a change cannot be traced', () => {
  const all = ['playground', ...folders('leaf', 'mid', 'top', 'other', ...Object.keys(REACHES), ...Object.keys(REACHES_ALL))].sort();
  for (const file of ['pnpm-lock.yaml', 'package.json', 'pnpm-workspace.yaml', 'packages/_shared/testing.ts',
    'packages/_shared/vitest.base.config.ts', 'packages/removed/src/index.ts', 'scripts/new.mjs']) {
    assert.deepEqual(plan(root, [LEAF, file]), { reason: `untraceable ${file}`, folders: all }, file);
  }
  assert.deepEqual(plan(root, []), { reason: 'no changes', folders: all });
  assert.deepEqual(plan(root, [LEAF], true), { reason: '--full', folders: all });
});

test('documentation alone runs no package', () => {
  assert.deepEqual(plan(root, ['README.md', 'packages/leaf/README.md', '.github/workflows/ci.yml']), { reason: null, folders: [] });
  assert.deepEqual(toolkitChecks({ root, changed: ['README.md'], full: false }).steps.map(({ name }) => name), ['selection tests']);
});

test('typecheck and tests cover the same packages, and tests reserve the machine', () => {
  const changed = ['packages/other/src/index.ts'];
  const commands = (/** @type {boolean} */ full) => toolkitChecks({ root, changed, full }).steps.slice(1).map(({ command }) => command);
  const filters = plan(root, changed).folders.map((folder) => `--filter ./${folder}`).join(' ');
  assert.deepEqual(commands(false), [`pnpm -r ${filters} exec tsc --noEmit`, `pnpm -r --workspace-concurrency=1 ${filters} run test`]);
  assert.deepEqual(commands(true), ['pnpm -r exec tsc --noEmit', 'pnpm -r --workspace-concurrency=1 run test']);
  assert.equal(toolkitChecks({ root, changed, full: false }).steps.at(-1)?.resources, 'exclusive');
});
