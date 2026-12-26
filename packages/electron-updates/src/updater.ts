/**
 * The app-side updater: one path on every OS. Finds the channel's newest signed release, downloads and
 * verifies its file, stages it, and applies it when the app quits.
 */
import { EventEmitter } from 'node:events';
import { join } from 'node:path';
import { mkdir, rm } from './diskFs.js';
import { fetchUpdate, type DownloadProgress } from './sync.js';
import { findUpdate, type Fetch, type FoundUpdate, type UpdateChannel } from './feed.js';
import { apply, installTarget, seedsFor, stage, type InstallTarget, type StagedUpdate } from './install.js';
import { isUpdatePlatform, type UpdatePlatform } from './manifest.js';

/** Releases are occasional: a few checks a day find one the day it ships, well inside GitHub's anonymous rate limit. */
export const AUTO_CHECK_INTERVAL_MS = 6 * 60 * 60_000;
/** Two feed requests per hour on nightly, even when the same build stays staged. */
const NIGHTLY_CHECK_INTERVAL_MS = 30 * 60_000;
/** Bound overdue checks after sleep without requiring Electron's powerMonitor in the host. */
const WAKE_CHECK_MS = 60_000;
/** Lets a login launch settle before the first scheduled check. */
export const STARTUP_CHECK_DELAY_MS = 60_000;

export type UpdateStatus =
  | { state: 'unavailable'; reason: string }
  | { state: 'idle' }
  | { state: 'checking' }
  | { state: 'up-to-date'; checkedAt: string }
  | { state: 'available'; version: string; nightly: boolean }
  /** `bytes` is absent until the installed app is scanned, which decides how much is missing. */
  | { state: 'downloading'; version: string; nightly: boolean; percent: number; bytes?: { received: number; total: number } }
  /** Verified and staged: applied at the next quit, or now by quitAndInstall(). */
  | { state: 'ready'; version: string; nightly: boolean }
  /** Also sent during quit when the staged update can't start. */
  | { state: 'error'; message: string };

/** The parts of Electron's `app` the updater uses. */
export interface UpdaterHost {
  isPackaged: boolean;
  getVersion(): string;
  quit(): void;
  on(event: 'quit', listener: () => void): unknown;
}

export interface UpdaterOptions {
  app: UpdaterHost;
  /** Shown in messages about where the app is installed. */
  appName: string;
  /** `owner/name` of the public repo whose releases are the updates. */
  repo: string;
  /** Ed25519 public key (PEM); empty when the build has none, which disables updates. */
  publicKey: string;
  /** Must match the release script's. */
  signatureContext: string;
  /** Read at each check. */
  channel: () => UpdateChannel;
  /** A folder the updater owns, for downloads and the staged update. */
  dir: string;
  /** Electron's net.fetch: the system's proxy and certificates. */
  fetch: Fetch;
  /** Read when an update is found. Default false: download() waits for the user. */
  autoDownload?: boolean | (() => boolean);
  /** Read at quit; applies a staged update without relaunching. Default false; explicit arming wins. */
  installOnQuit?: boolean | (() => boolean);
  /** Relaunch flags. NSIS installers must forward them through their customInstall hook. */
  relaunchArgs?: readonly string[];
  /** Overrides for tests; default to the running process. */
  platform?: string;
  arch?: string;
  exe?: string;
  env?: Record<string, string | undefined>;
}

/** First line only: network errors can carry whole responses. */
const describe = (err: unknown): string => String((err as Error)?.message ?? err).split('\n')[0] ?? '';

export function createUpdater(o: UpdaterOptions) {
  const events = new EventEmitter<{ status: [UpdateStatus]; found: [string] }>();
  const platform = o.platform ?? process.platform;
  const exe = o.exe ?? process.execPath;
  const target: InstallTarget | string = isUpdatePlatform(platform)
    ? installTarget({ platform, exe, env: o.env ?? process.env, appName: o.appName, relaunchArgs: o.relaunchArgs })
    : `Updates are not supported on ${platform}.`;
  const unavailable = !o.app.isPackaged
    ? 'Updates are checked in installed builds only.'
    : !o.publicKey
      ? 'This build has no update public key, so it cannot verify updates.'
      : typeof target === 'string'
        ? target
        : null;

  let status: UpdateStatus = unavailable ? { state: 'unavailable', reason: unavailable } : { state: 'idle' };
  let found: FoundUpdate | null = null;
  let staged: { update: StagedUpdate; nightly: boolean; slot: 'staged' | 'replacement' } | null = null;
  let busy = false;
  let quitting = false;
  let armed: { relaunch: boolean } | null = null;
  let timer: NodeJS.Timeout | null = null;
  let announced: string | null = null;

  const set = (next: UpdateStatus): void => {
    status = next;
    events.emit('status', next);
  };

  const offChannel = (): boolean => o.channel() === 'stable' && !!staged?.nightly;
  const autoDownload = () => typeof o.autoDownload === 'function' ? o.autoDownload() : o.autoDownload;
  const ready = (): void => {
    if (staged && status.state !== 'ready') set({ state: 'ready', version: staged.update.version, nightly: staged.nightly });
  };

  async function check(scheduled = false): Promise<void> {
    if (unavailable || busy || quitting) return;
    if (offChannel()) {
      staged = null;
      armed = null;
    }
    const channel = o.channel();
    busy = true;
    found = null;
    if (!staged) set({ state: 'checking' });
    try {
      found = await findUpdate({
        fetch: o.fetch,
        repo: o.repo,
        channel,
        platform: platform as UpdatePlatform,
        arch: o.arch ?? process.arch,
        current: staged?.update.version ?? o.app.getVersion(),
        publicKey: o.publicKey,
        context: o.signatureContext,
      });
    } catch (err) {
      busy = false;
      if (o.channel() !== channel) return check(scheduled);
      if (staged) return ready();
      return set({ state: 'error', message: describe(err) });
    }
    busy = false;
    if (quitting) return;
    if (o.channel() !== channel) return check(scheduled);
    if (!found) {
      if (staged) return ready();
      return set({ state: 'up-to-date', checkedAt: new Date().toISOString() });
    }
    const { version, prerelease: nightly } = found.release;
    const automatic = autoDownload();
    if (!staged || !automatic) set({ state: 'available', version, nightly });
    if (scheduled && announced !== version) events.emit('found', (announced = version));
    if (automatic) await download();
  }

  async function download(): Promise<void> {
    const update = found;
    if (busy || quitting || !update || typeof target === 'string') return;
    const channel = o.channel();
    const { version, prerelease: nightly } = update.release;
    if (channel === 'stable' && nightly) return check();
    busy = true;
    found = null;
    // Keep the old ready status and install timer live throughout an automatic replacement.
    const background = status.state === 'ready';
    if (!background) set({ state: 'downloading', version, nightly, percent: 0 });
    const progress = ({ percent, received, total }: DownloadProgress): void => {
      if (!background) set({ state: 'downloading', version, nightly, percent, bytes: { received, total } });
    };
    const slot = staged?.slot === 'staged' ? 'replacement' : 'staged';
    const previous = staged;
    try {
      await rm(previous ? join(o.dir, slot) : o.dir, { recursive: true, force: true });
      await mkdir(o.dir, { recursive: true });
      const rebuilt = await fetchUpdate({ fetch: o.fetch, listing: update.file, indexUrl: update.url,
        assets: update.release.assets, seeds: seedsFor(target, exe, o.env ?? process.env), dir: o.dir,
        slot, onProgress: progress });
      const next = await stage(target, rebuilt, version, exe);
      if (!quitting && o.channel() === channel) {
        staged = { update: next, nightly, slot };
        set({ state: 'ready', version, nightly });
        // A locked old directory is retried before the slot is reused.
        if (previous) await rm(join(o.dir, previous.slot), { recursive: true, force: true }).catch(() => {});
      }
    } catch (err) {
      if (o.channel() === channel) {
        if (staged) ready();
        else set({ state: 'error', message: describe(err) });
      }
    } finally {
      busy = false;
    }
    if (o.channel() !== channel) await check();
  }

  o.app.on('quit', () => {
    quitting = true;
    const run = armed ?? ((typeof o.installOnQuit === 'function' ? o.installOnQuit() : o.installOnQuit) ? { relaunch: false } : null);
    if (staged && run && !offChannel()) apply(staged.update, run.relaunch, process.pid, (err) => set({ state: 'error', message: `The update couldn't start: ${describe(err)}` }));
  });

  return {
    on: events.on.bind(events),
    off: events.off.bind(events),
    status: (): UpdateStatus => status,
    /** Looks for an update now; keeps a verified build ready during automatic refresh. */
    check: (): Promise<void> => check(false),
    download,
    /** Applies the staged update at the next quit, however the app quits; `relaunch` starts it again after. */
    installOnQuit(relaunch: boolean): void {
      if (staged) armed = { relaunch };
    },
    /** Quits now and applies the staged update, starting the app again after. */
    quitAndInstall(): void {
      if (!staged || offChannel()) return;
      armed = { relaunch: true };
      o.app.quit();
    },
    /** Starts or stops scheduled checks; the first runs shortly after this call. */
    setAutoCheck(enabled: boolean): void {
      if (timer) clearTimeout(timer);
      timer = null;
      if (!enabled || unavailable) return;
      let lastCheck: number | null = null;
      const tick = (): void => {
        const interval = o.channel() === 'nightly' ? NIGHTLY_CHECK_INTERVAL_MS : AUTO_CHECK_INTERVAL_MS;
        const now = Date.now();
        if (lastCheck === null || now < lastCheck || now - lastCheck >= interval) {
          lastCheck = now;
          void check(true);
        }
        if (timer) timer = setTimeout(tick, WAKE_CHECK_MS);
      };
      timer = setTimeout(tick, STARTUP_CHECK_DELAY_MS);
    },
  };
}

export type Updater = ReturnType<typeof createUpdater>;
