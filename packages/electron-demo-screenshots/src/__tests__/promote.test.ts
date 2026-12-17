import { execFileSync, execSync } from 'node:child_process';
import { beforeEach, expect, it, vi } from 'vitest';
import { promoteScreenshots } from '../index.ts';

vi.mock('node:child_process', () => ({ execFileSync: vi.fn(), execSync: vi.fn() }));

const image = 'docs/images/dashboard-dark.png';
const branch = 'release/screenshots-v1.2.3';
const url = 'https://github.com/example/app/pull/1';
const capture = vi.fn(async () => [image]);
const run = (...args: string[]) => promoteScreenshots({ root: '.', repo: 'example/app', args, capture });
const promote = () => run('promote', 'v1.2.3');
const commands: string[] = [];
let answers: Record<string, string | Error>;

beforeEach(() => {
  vi.clearAllMocks();
  commands.length = 0;
  answers = { 'git branch': 'main', 'git status': 'changed', 'gh pr create': url };
  vi.mocked(execFileSync).mockImplementation((file, args) => {
    const cmd = [file, ...(Array.isArray(args) ? args : [])].join(' ');
    commands.push(cmd);
    const key = Object.keys(answers).find(k => cmd.startsWith(k));
    const result = key ? answers[key] : '';
    if (result instanceof Error) throw result;
    return result ?? '';
  });
});

it('skips other commands and dry runs, and rejects a missing version', async () => {
  await run('nightly');
  await run('promote', '1.2.3', '--dry-run');
  await expect(run('promote')).rejects.toThrow('usage');
  expect(commands).toEqual([]);
  expect(execSync).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
});

it.each([['git branch', 'feature'], ['git rev-parse origin/main', 'different']])('rejects a mismatching %s before build', async (key, value) => {
  answers[key!] = value!;
  await expect(promote()).rejects.toThrow('main at origin/main');
  expect(commands[0]).toBe('git fetch origin main');
  expect(execSync).not.toHaveBeenCalled();
  expect(capture).not.toHaveBeenCalled();
});

it('builds before capture and stops on unchanged images', async () => {
  answers['git status'] = '';
  await promote();
  expect(execSync).toHaveBeenCalledWith('pnpm build', expect.anything());
  expect(execSync).toHaveBeenCalledBefore(capture);
  expect(commands.at(-1)).toBe(`git status --porcelain -- ${image}`);
});

it('pushes only captured paths, restores main and creates an auto-merge PR', async () => {
  await promote();
  expect(commands.slice(5)).toEqual([
    `git switch -C ${branch}`, `git add -- ${image}`, `git commit -m docs: refresh screenshots for v1.2.3 -- ${image}`,
    `git push --force -u origin ${branch}`, 'git switch main',
    expect.stringContaining(`gh pr list --repo example/app --base main --head ${branch}`),
    expect.stringContaining(`gh pr create --repo example/app --base main --head ${branch}`),
    `gh pr merge ${url} --auto --squash`,
  ]);
});

it('restores main and propagates push failures', async () => {
  answers['git push'] = new Error('push failed');
  await expect(promote()).rejects.toThrow('push failed');
  expect(commands.at(-1)).toBe('git switch main');
});

it.each([true, false])('reuses the PR and warns only if squash also fails (%s)', async failed => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  answers['gh pr list'] = url;
  answers[`gh pr merge ${url} --auto`] = new Error('auto disabled');
  if (failed) answers[`gh pr merge ${url} --squash`] = new Error('blocked');
  await promote();
  expect(commands.some(cmd => cmd.startsWith('gh pr create'))).toBe(false);
  expect(commands.slice(-2)).toEqual([`gh pr merge ${url} --auto --squash`, `gh pr merge ${url} --squash`]);
  expect(warn).toHaveBeenCalledTimes(failed ? 1 : 0);
  warn.mockRestore();
});
