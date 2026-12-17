import { execFileSync, execSync } from 'node:child_process';

interface PromoteOptions {
  root: string;
  repo: string;
  capture(): Promise<string[]>;
  args?: string[];
}

/** Run before the release CLI. Only merge failures are non-fatal. */
export async function promoteScreenshots({ root, repo, capture, args = process.argv.slice(2) }: PromoteOptions) {
  if (args[0] !== 'promote' || args.includes('--dry-run')) return;
  const version = args[1]?.replace(/^v/, '');
  if (!version || version.startsWith('-')) throw new Error('usage: promote <version> [--dry-run]');

  const run = (command: string, ...argv: string[]) => execFileSync(command, argv, { cwd: root, encoding: 'utf8' }).trim();
  const git = (...argv: string[]) => run('git', ...argv);
  const pr = (...argv: string[]) => run('gh', 'pr', ...argv);
  git('fetch', 'origin', 'main');
  if (git('branch', '--show-current') !== 'main' || git('rev-parse', 'HEAD') !== git('rev-parse', 'origin/main')) {
    throw new Error('Promote from main at origin/main. The screenshot PR is based on it.');
  }

  execSync('pnpm build', { cwd: root, stdio: 'inherit' });
  const files = await capture();
  if (!files.length || !git('status', '--porcelain', '--', ...files)) return;

  const branch = `release/screenshots-v${version}`;
  const title = `docs: refresh screenshots for v${version}`;
  git('switch', '-C', branch);
  try {
    git('add', '--', ...files);
    git('commit', '-m', title, '--', ...files);
    git('push', '--force', '-u', 'origin', branch);
  } finally {
    git('switch', 'main');
  }

  const open = pr('list', '--repo', repo, '--base', 'main', '--head', branch, '--state', 'open', '--json', 'url', '--jq', '.[0].url');
  const url = open || pr('create', '--repo', repo, '--base', 'main', '--head', branch, '--title', title,
    '--body', `Demo screenshots refreshed by pnpm release promote ${version}. The release doesn't depend on it.`);
  console.log(`Screenshot PR: ${url}`);
  try {
    pr('merge', url, '--auto', '--squash');
  } catch {
    try {
      pr('merge', url, '--squash');
    } catch {
      console.warn(`Couldn't merge ${url}. Merge it by hand.`);
    }
  }
}
