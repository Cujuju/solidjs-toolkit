import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpdateChannel } from '../feed.js';
import { createUpdater, type UpdaterOptions, type UpdateStatus } from '../updater.js';
import { CONTEXT, fakeGitHub, PUBLIC_PEM, type FakeRelease } from './fixtures.js';

const applied = vi.hoisted(() => [] as { path: string; relaunch: boolean }[]);
/** Set to make the next apply fail to start. */
const applyFailure = vi.hoisted(() => ({ next: null as Error | null }));
vi.mock('../install.js', async (orig) => ({
  ...(await orig<typeof import('../install.js')>()),
  apply: (u: { path: string }, relaunch: boolean, _pid: number, failed: (err: Error) => void) => {
    applied.push({ path: u.path, relaunch });
    if (applyFailure.next) failed(applyFailure.next);
  },
}));

const REPO = 'me/app-updates';
const releases: FakeRelease[] = [
  { version: '0.2.0', builds: { win32: { x64: Buffer.from('stable build') } } },
  { version: '0.3.0', prerelease: true, builds: { win32: { x64: Buffer.from('nightly build') } } },
];

function setup(over: Partial<UpdaterOptions> = {}, list = releases) {
  let channel: UpdateChannel = 'stable';
  let onQuit = (): void => undefined;
  const app = { isPackaged: true, getVersion: () => '0.1.0', quit: vi.fn(() => onQuit()), on: (_: 'quit', fn: () => void) => (onQuit = fn) };
  const dir = path.join(mkdtempSync(path.join(os.tmpdir(), 'eu-')), 'updates');
  const updater = createUpdater({
    app,
    appName: 'App',
    repo: REPO,
    publicKey: PUBLIC_PEM,
    signatureContext: CONTEXT,
    channel: () => channel,
    dir,
    fetch: fakeGitHub(REPO, list).fetch,
    platform: 'win32',
    arch: 'x64',
    ...over,
  });
  const seen: UpdateStatus[] = [];
  updater.on('status', (s) => seen.push(s));
  return { updater, app, dir, seen, setChannel: (c: UpdateChannel) => (channel = c), quit: () => onQuit() };
}

beforeEach(() => {
  applied.length = 0;
  applyFailure.next = null;
});

describe('createUpdater', () => {
  it('is unavailable in dev builds and without a public key', () => {
    expect(setup({ app: { isPackaged: false, getVersion: () => '0', quit() {}, on() {} } }).updater.status().state).toBe('unavailable');
    expect(setup({ publicKey: '' }).updater.status()).toMatchObject({ reason: expect.stringMatching(/public key/) });
  });

  it('finds, downloads, verifies and stages; quitAndInstall applies it with relaunch', async () => {
    const { updater, app, dir } = setup();
    await updater.check();
    expect(updater.status()).toEqual({ state: 'available', version: '0.2.0', nightly: false });
    await updater.download();
    expect(updater.status()).toEqual({ state: 'ready', version: '0.2.0', nightly: false });
    const file = path.join(dir, 'staged', 'App-0.2.0-win32-x64.bin');
    expect(readFileSync(file, 'utf8')).toBe('stable build');
    updater.quitAndInstall();
    expect(app.quit).toHaveBeenCalled();
    expect(applied).toEqual([{ path: file, relaunch: true }]);
  });

  it('reports an update that fails to start at quit as an error', async () => {
    const { updater, seen } = setup();
    await updater.check();
    await updater.download();
    applyFailure.next = new Error('spawn elevate.exe ENOENT\nstack');
    expect(() => updater.quitAndInstall()).not.toThrow();
    expect(seen.at(-1)).toEqual({ state: 'error', message: "The update couldn't start: spawn elevate.exe ENOENT" });
  });

  it('applies nothing at a plain quit unless installOnQuit', async () => {
    const plain = setup();
    await plain.updater.check();
    await plain.updater.download();
    plain.quit();
    expect(applied).toEqual([]);

    const auto = setup({ autoDownload: true, installOnQuit: true });
    await auto.updater.check();
    expect(auto.updater.status().state).toBe('ready');
    auto.quit();
    expect(applied).toEqual([{ path: path.join(auto.dir, 'staged', 'App-0.2.0-win32-x64.bin'), relaunch: false }]);
  });

  it('switching nightly → stable drops a staged nightly', async () => {
    const { updater, setChannel } = setup();
    setChannel('nightly');
    await updater.check();
    await updater.download();
    expect(updater.status()).toMatchObject({ state: 'ready', version: '0.3.0', nightly: true });
    setChannel('stable');
    await updater.check();
    expect(updater.status()).toEqual({ state: 'available', version: '0.2.0', nightly: false });
  });

  it.each(['checking', 'downloading'])('switching channel while %s refreshes the current channel before publishing readiness', async (phase) => {
    const remote = fakeGitHub(REPO, releases);
    let resume!: () => void;
    let entered!: () => void;
    const gate = new Promise<void>((resolve) => { resume = resolve; });
    const waiting = new Promise<void>((resolve) => { entered = resolve; });
    let pause = true;
    const fetch: typeof remote.fetch = async (url, init) => {
      if (pause && url.endsWith(phase === 'checking' ? 'update-win32.json' : '.index')) {
        pause = false;
        entered();
        await gate;
      }
      return remote.fetch(url, init);
    };
    const f = setup({ fetch });
    f.setChannel('nightly');
    if (phase === 'downloading') await f.updater.check();
    const pending = phase === 'checking' ? f.updater.check() : f.updater.download();
    await waiting;
    f.setChannel('stable');
    const changedAt = f.seen.length;
    await f.updater.check();
    resume();
    await pending;
    expect(f.updater.status()).toEqual({ state: 'available', version: '0.2.0', nightly: false });
    expect(f.seen.slice(changedAt).some((s) => (s.state === 'available' || s.state === 'ready') && s.nightly)).toBe(false);
    f.quit();
    expect(applied).toEqual([]);
  });

  it('does not install a staged nightly after selecting stable even before rechecking', async () => {
    const f = setup({ installOnQuit: true });
    f.setChannel('nightly');
    await f.updater.check();
    await f.updater.download();
    f.setChannel('stable');
    f.quit();
    f.updater.quitAndInstall();
    expect(applied).toEqual([]);
    expect(f.app.quit).not.toHaveBeenCalled();
  });

  it('reads function options when found and at quit, with explicit arming taking precedence', async () => {
    let enabled = false;
    const { updater, quit } = setup({ autoDownload: () => enabled, installOnQuit: () => enabled });
    await updater.check();
    expect(updater.status().state).toBe('available');
    enabled = true;
    await updater.check();
    expect(updater.status().state).toBe('ready');
    enabled = false;
    quit();
    expect(applied).toEqual([]);
    enabled = true;
    quit();
    expect(applied).toHaveLength(1);
    expect(applied[0]?.relaunch).toBe(false);
    enabled = false;
    updater.installOnQuit(true);
    quit();
    expect(applied[1]?.relaunch).toBe(true);
  });

  it('keeps a staged update when the channel still allows it', async () => {
    const { updater } = setup();
    await updater.check();
    await updater.download();
    await updater.check();
    expect(updater.status().state).toBe('ready');
  });

  it('refreshes staged nightlies repeatedly without downloading unchanged builds or interrupting readiness', async () => {
    let remote = fakeGitHub(REPO, releases);
    const f = setup({ autoDownload: true, fetch: (url, init) => remote.fetch(url, init) });
    f.setChannel('nightly');
    await f.updater.check();
    const initial = f.seen.length;
    remote.urls.length = 0;
    await f.updater.check();
    expect(remote.urls).toHaveLength(1);
    for (const version of ['0.4.0', '0.5.0']) {
      remote = fakeGitHub(REPO, [{ version, prerelease: true, builds: { win32: { x64: Buffer.from(version) } } }]);
      await f.updater.check();
      expect(f.updater.status()).toMatchObject({ state: 'ready', version });
    }
    expect(f.seen.slice(initial).map(s => s.state)).toEqual(['ready', 'ready']);
    f.updater.quitAndInstall();
    expect(readFileSync(applied[0]!.path, 'utf8')).toBe('0.5.0');
  });

  it.each(['offline', 'corrupt', 'quit', 'stable'])('protects the previous install during refresh (%s)', async (action) => {
    const remote = fakeGitHub(REPO, [...releases, { version: '0.4.0', prerelease: true, builds: { win32: { x64: Buffer.from('next') } } }]);
    let refreshing = false;
    let duringRefresh: UpdateStatus | undefined;
    const first = fakeGitHub(REPO, releases);
    const fetch: typeof remote.fetch = async (url, init) => {
      if (!refreshing) return first.fetch(url, init);
      if (action === 'offline') throw new Error('offline');
      if (url.includes('/0.4.0/') && url.endsWith('.index')) {
        duringRefresh = f.updater.status();
        if (action === 'corrupt') return new Response('invalid');
        if (action === 'quit') f.updater.quitAndInstall();
        if (action === 'stable') {
          f.setChannel('stable');
          await f.updater.check();
          f.updater.quitAndInstall();
        }
      }
      return remote.fetch(url, init);
    };
    const f = setup({ autoDownload: true, installOnQuit: true, fetch });
    f.setChannel('nightly');
    await f.updater.check();
    refreshing = true;
    await f.updater.check();
    if (action !== 'offline') expect(duringRefresh).toMatchObject({ state: 'ready', version: '0.3.0' });
    if (action === 'stable') {
      expect(f.updater.status()).toMatchObject({ state: 'ready', version: '0.2.0', nightly: false });
      expect(applied).toEqual([]);
      return;
    }
    expect(f.updater.status()).toMatchObject({ state: 'ready', version: '0.3.0' });
    if (action !== 'quit') f.updater.quitAndInstall();
    expect(applied).toHaveLength(1);
    expect(readFileSync(applied[0]!.path, 'utf8')).toBe('nightly build');
  });

  it('offers a newer build without downloading it when automatic downloads are off', async () => {
    const f = setup();
    await f.updater.check();
    await f.updater.download();
    f.setChannel('nightly');
    await f.updater.check();
    expect(f.updater.status()).toMatchObject({ state: 'available', version: '0.3.0' });
    await f.updater.download();
    expect(f.updater.status()).toMatchObject({ state: 'ready', version: '0.3.0' });
  });

  it('checks ready nightlies every half hour and catches up once after sleep', async () => {
    const remote = fakeGitHub(REPO, releases);
    const f = setup({ autoDownload: true, fetch: remote.fetch });
    f.setChannel('nightly');
    await f.updater.check();
    remote.urls.length = 0;
    vi.useFakeTimers();
    try {
      f.updater.setAutoCheck(true);
      const minute = 60_000;
      await vi.advanceTimersByTimeAsync(minute);
      expect(remote.urls).toHaveLength(1);
      await vi.advanceTimersByTimeAsync(30 * minute);
      expect(remote.urls).toHaveLength(2);
      vi.setSystemTime(Date.now() + 6 * 60 * minute);
      await vi.advanceTimersByTimeAsync(minute);
      expect(remote.urls).toHaveLength(3);
      f.updater.setAutoCheck(false);
      await vi.advanceTimersByTimeAsync(30 * minute);
      expect(remote.urls).toHaveLength(3);
    } finally { vi.useRealTimers(); }
  });

  it('rejects a file that does not match its signed listing', async () => {
    const { fetch } = fakeGitHub(REPO, releases);
    const tampered: typeof fetch = async (url, init) => (url.endsWith('.index') ? new Response('evil') : fetch(url, init));
    const { updater, dir } = setup({ fetch: tampered });
    await updater.check();
    await updater.download();
    expect(updater.status()).toMatchObject({ state: 'error', message: expect.stringMatching(/does not match/) });
    expect(existsSync(path.join(dir, 'staged', 'App-0.2.0-win32-x64.bin'))).toBe(false);
  });

  it('reports up to date', async () => {
    const { updater } = setup({}, []);
    await updater.check();
    expect(updater.status().state).toBe('up-to-date');
  });
});
