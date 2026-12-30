// Local verification plan: checks the packages a change can affect, or every package when that cannot be known.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

// Nothing a package's tests or typecheck load. The selection tests cover this file.
const INERT = /\.md$|^\.github\/|^\.claude\/|^verify\.config(?:\.test)?\.mjs$/;
const SCANNED = /\.(?:[cm]?[jt]sx?|css|json|html)$/;
const DEPENDENCY_FIELDS = ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies'];
// A quoted path that climbs out of its folder: imports, `import.meta.glob`, `new URL`, CSS `@import`.
const PARENT_PATH = /(['"`])((?:\.\/)?\.\.\/[^'"`\n]*)\1/g;
// A path assembled from segments (`join(dir, '..', name)`) can reach any package.
const PARENT_SEGMENT = /[(,]\s*(['"`])\.\.\1/;
const COMPUTED = /[*${}[\]]/;

/** @param {string} file @returns {string | undefined} the workspace folder holding a repository path */
const folderOf = (file) => /^(?:packages\/[^/]+|playground)(?=\/|$)/.exec(file)?.[0];

/** @param {string} root @returns {Map<string, Set<string>>} each package folder with the folders it uses */
function dependencyGraph(root) {
  const files = execFileSync('git', ['-C', root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', 'packages', 'playground'],
    { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }).split('\0').filter((file) => file && existsSync(path.join(root, file)));
  const read = (/** @type {string} */ file) => readFileSync(path.join(root, file), 'utf8');
  const folders = files.filter((file) => file === `${folderOf(file)}/package.json`).map((file) => path.posix.dirname(file));
  const manifests = new Map(folders.map((folder) => [folder, JSON.parse(read(`${folder}/package.json`))]));
  const folderByName = new Map([...manifests].map(([folder, { name }]) => [name, folder]));

  const uses = new Map([...manifests].map(([folder, manifest]) => [folder, new Set(DEPENDENCY_FIELDS
    .flatMap((field) => Object.keys(manifest[field] ?? {})).flatMap((name) => folderByName.get(name) ?? []))]));
  for (const file of files) {
    const used = uses.get(folderOf(file) ?? '');
    if (!used || !SCANNED.test(file)) continue;
    const source = read(file);
    const addAll = () => folders.forEach((folder) => used.add(folder));
    if (PARENT_SEGMENT.test(source)) addAll();
    for (const [, , request] of source.matchAll(PARENT_PATH)) {
      // Imports resolve from the file. File reads resolve from the package folder, where Vitest runs.
      for (const base of [path.posix.dirname(file), folderOf(file) ?? '']) {
        const target = path.posix.join(base, request);
        const folder = folderOf(target) ?? target;
        if (uses.has(folder)) used.add(folder);
        else if (COMPUTED.test(folder) && (base !== folderOf(file) || folder.includes('${'))) addAll();
      }
    }
  }
  return uses;
}

/**
 * @param {string} root
 * @param {string[]} changed
 * @param {boolean} [full]
 * @returns {{ reason: string | null, folders: string[] }} why every package runs, or the affected ones
 */
export function plan(root, changed, full = false) {
  const uses = dependencyGraph(root);
  const everything = (/** @type {string} */ reason) => ({ reason, folders: [...uses.keys()].sort() });
  if (full) return everything('--full');
  if (!changed.length) return everything('no changes');

  const affected = new Set();
  for (const file of changed) {
    if (INERT.test(file)) continue;
    const folder = folderOf(file);
    // Root files, the lockfile, packages/_shared and removed packages reach every package.
    if (!folder || !uses.has(folder)) return everything(`untraceable ${file}`);
    affected.add(folder);
  }
  // A Set visits entries added while iterating, so this reaches indirect dependents too.
  for (const folder of affected) for (const [dependent, used] of uses) if (used.has(folder)) affected.add(dependent);
  return { reason: null, folders: [...affected].sort() };
}

/** @param {{ root: string, changed: string[], full: boolean }} context */
export default function toolkitChecks({ root, changed, full }) {
  const { reason, folders } = plan(root, changed, full);
  const filters = reason ? '' : folders.map((folder) => ` --filter ./${folder}`).join('');
  /** @type {{ name: string, command: string | string[], resources?: 'light' | 'exclusive' }[]} */
  const steps = [{ name: 'selection tests', command: [process.execPath, '--test', 'verify.config.test.mjs'], resources: 'light' }];
  if (folders.length) {
    steps.push(
      { name: 'typecheck', command: `pnpm -r${filters} exec tsc --noEmit` },
      // One package at a time: parallel Vitest runs share a transform cache.
      { name: 'tests', command: `pnpm -r --workspace-concurrency=1${filters} run test`, resources: 'exclusive' },
    );
  }
  return { steps, summary: reason ? `every package (${reason})` : `${folders.length} affected packages` };
}
