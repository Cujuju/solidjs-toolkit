import { afterEach, expect, it, vi } from 'vitest';
import { createNoticeOverlay, supportsNoticeOverlay } from '../overlay.js';
import { BASIC_TONES, DEFAULT_NOTICE_CONFIG, NOTICE_CHANNELS, type NoticeView } from '../types.js';
import { defined, valueAt } from '../../../_shared/testing.js';
type WindowEvents = {
  closed?(): void;
  'did-finish-load'?(): void;
  'render-process-gone'?(): void;
  'did-fail-load'?(event: unknown, errorCode: number, errorDescription: string, validatedURL: string, isMainFrame: boolean): void;
};
function mockWindow() {
  const events: WindowEvents = {};
  const on = <K extends keyof WindowEvents>(name: K, cb: NonNullable<WindowEvents[K]>) => { events[name] = cb; };
  return { events, setShape: vi.fn(), setBounds: vi.fn(), showInactive: vi.fn(), hide: vi.fn(), isVisible: () => false, isDestroyed: () => false,
    destroy: vi.fn(() => defined(events.closed, 'closed handler')()), setAlwaysOnTop: vi.fn(), setVisibleOnAllWorkspaces: vi.fn(), setIgnoreMouseEvents: vi.fn(),
    on, webContents: { send: vi.fn(), on, setWindowOpenHandler: vi.fn() } };
}
function setup(platform = 'win32', sessionType?: string) {
  const w = mockWindow();
  const windows = [w];
  const view: NoticeView = { config: { ...DEFAULT_NOTICE_CONFIG }, appearance: { vars: {} }, tones: BASIC_TONES };
  const createWindow = vi.fn(() => {
    const replacement = mockWindow();
    windows.push(replacement);
    return replacement;
  }).mockReturnValueOnce(w);
  const onOpen = vi.fn(), onAction = vi.fn();
  const area = { x: 0, y: 0, width: 1000, height: 800 };
  const overlay = createNoticeOverlay({ createWindow, primaryDisplay: () => ({ bounds: area, workArea: area }), view: () => view, platform, sessionType, onOpen, onAction });
  return { overlay, w, view, events: w.events, createWindow, windows, onOpen, onAction };
}
it('creates lazily, sends view before queued notices and resets on close', async () => {
  const { overlay, w, view, events, createWindow } = setup();
  overlay.refresh(); expect(createWindow).not.toHaveBeenCalled();
  const n = { id: 1, at: 0, pinned: false, title: 't', tone: 'info' as const };
  const result = overlay.show(n); expect(w.webContents.send).not.toHaveBeenCalled();
  events['did-finish-load']?.();
  expect(w.webContents.send).not.toHaveBeenCalled();
  overlay.ready();
  expect(w.webContents.send.mock.calls).toEqual([[NOTICE_CHANNELS.view, view, 'bottom-right', 800], [NOTICE_CHANNELS.notice, n]]);
  overlay.ack(1); expect(await result).toEqual({ delivered: true });
  overlay.resize(300, 100); expect(w.setBounds).toHaveBeenCalledWith({ x: 700, y: 700, width: 300, height: 100 });
  expect(w.showInactive).toHaveBeenCalled();
  overlay.resize(NaN, 100); expect(w.hide).toHaveBeenCalled();
  overlay.pointer(true); expect(w.setIgnoreMouseEvents).toHaveBeenLastCalledWith(false, { forward: true });
  overlay.pointer('true'); expect(w.setIgnoreMouseEvents).toHaveBeenLastCalledWith(true, { forward: true });
  overlay.destroy(); const again = overlay.show(n); expect(createWindow).toHaveBeenCalledTimes(2); overlay.destroy(); await again;
});
it.each(['darwin', 'linux'])('applies platform policy for %s and creates the resting lip', (platform) => {
  const { overlay, w, view, events } = setup(platform);
  view.config.style = 'drip'; view.config.dripLip = true; overlay.refresh();
  expect(w.setAlwaysOnTop).toHaveBeenCalledWith(true, 'screen-saver');
  expect(w.setVisibleOnAllWorkspaces).toHaveBeenCalledTimes(platform === 'darwin' ? 1 : 0);
  overlay.pointer(true); expect(w.setIgnoreMouseEvents).toHaveBeenCalledTimes(platform === 'linux' ? 0 : 2);
  expect(valueAt(w.webContents.setWindowOpenHandler.mock.calls, 0)[0]()).toEqual({ action: 'deny' });
  overlay.ready(); overlay.refresh(); expect(w.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.view, view, 'top-center', 800);
});

it.each([
  [{ platform: 'darwin' }, true],
  [{ platform: 'win32' }, true],
  [{ platform: 'linux' }, false],
  [{ platform: 'linux', sessionType: 'x11' }, true],
  [{ platform: 'linux', sessionType: 'x11', ozonePlatform: 'x11' }, true],
  [{ platform: 'linux', sessionType: 'x11', ozonePlatform: 'wayland' }, false],
  [{ platform: 'linux', sessionType: 'wayland', ozonePlatform: 'x11' }, false],
])('reports overlay support for %j', (environment, supported) => {
  expect(supportsNoticeOverlay(environment)).toBe(supported);
});

it('shows only shaped X11 card areas, and hides when none remain', () => {
  const { overlay, view, w } = setup('linux', 'x11');
  overlay.warm();
  overlay.ready();
  expect(w.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.view, view, 'bottom-right', 800, true);
  overlay.resize(200, 100);
  expect(w.showInactive).not.toHaveBeenCalled();
  overlay.resize(200, 100, [
    { x: 10.2, y: -4, width: 169.9, height: 34 },
    { x: 10, y: 55, width: 190, height: 100 },
    { x: 10, y: 110, width: 100, height: 25 },
    { x: NaN, y: 0, width: 200, height: 100 },
  ]);
  expect(w.setShape).toHaveBeenCalledWith([
    { x: 10, y: 0, width: 171, height: 30 },
    { x: 10, y: 55, width: 190, height: 45 },
  ]);
  expect(w.showInactive).toHaveBeenCalledOnce();
  overlay.resize(200, 100, []);
  expect(w.hide).toHaveBeenCalledTimes(2);
  expect(w.setShape).toHaveBeenCalledOnce();
  expect(w.setIgnoreMouseEvents).not.toHaveBeenCalled();
});

afterEach(() => vi.useRealTimers());
const notice = (id: number) => ({ id, at: 0, pinned: false, tone: 'info', title: 't' });
const NETWORK_CHANGED = { code: -21, description: 'ERR_NETWORK_CHANGED' };
const ABORTED = { code: -3, description: 'ERR_ABORTED' };
function failLoad(w: ReturnType<typeof mockWindow>, failure = NETWORK_CHANGED, isMainFrame = true) {
  defined(w.events['did-fail-load'], 'did-fail-load handler')({}, failure.code, failure.description, 'http://localhost/notice.html', isMainFrame);
}
it('fails a pending notice on main-frame load failure and delivers on the replacement window', async () => {
  vi.useFakeTimers();
  const { overlay, w, createWindow, windows } = setup();
  const pending = overlay.show(notice(1));
  expect(overlay.owns(w.webContents)).toBe(true);
  failLoad(w);
  expect(w.destroy).toHaveBeenCalledOnce();
  expect(overlay.owns(w.webContents)).toBe(false);
  expect(await pending).toEqual({ delivered: false });

  const next = overlay.show(notice(2));
  expect(createWindow).toHaveBeenCalledTimes(2);
  const replacement = valueAt(windows, 1);
  expect(replacement).not.toBe(w);
  expect(overlay.owns(replacement.webContents)).toBe(true);
  overlay.ready();
  expect(replacement.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.notice, notice(2));
  overlay.ack(2);
  expect(await next).toEqual({ delivered: true });
  overlay.destroy();
});
it.each(['warm', 'refresh'] as const)('%s recreates the overlay after a main-frame load failure', (method) => {
  const { overlay, w, view, createWindow, windows } = setup();
  view.config.style = 'drip'; view.config.dripLip = true;
  overlay.warm();
  failLoad(w);
  overlay[method]();
  expect(createWindow).toHaveBeenCalledTimes(2);
  const replacement = valueAt(windows, 1);
  expect(replacement).not.toBe(w);
  overlay.ready();
  expect(replacement.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.view, view, 'top-center', 800);
  overlay.destroy();
});
it.each([
  { name: 'an aborted main-frame load', failure: ABORTED, isMainFrame: true, ready: false },
  { name: 'a subframe load failure', failure: NETWORK_CHANGED, isMainFrame: false, ready: false },
  { name: 'a load failure after ready', failure: NETWORK_CHANGED, isMainFrame: true, ready: true },
])('ignores $name', ({ failure, isMainFrame, ready }) => {
  const { overlay, w } = setup();
  overlay.warm();
  if (ready) overlay.ready();
  failLoad(w, failure, isMainFrame);
  expect(w.destroy).not.toHaveBeenCalled();
  expect(overlay.owns(w.webContents)).toBe(true);
  overlay.destroy();
});
it('times out, withdraws and ignores late acknowledgments', async () => {
  vi.useFakeTimers(); const { overlay, w, events } = setup();
  const result = overlay.show(notice(1)); overlay.ready();
  vi.advanceTimersByTime(5000); expect(await result).toEqual({ delivered: false });
  expect(w.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.withdraw, { id: 1 });
  overlay.ack(1); overlay.ready();
  expect(w.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.view, expect.anything(), 'bottom-right', 800); overlay.destroy();
});
it('does not create an overlay for system delivery', async () => {
  const { overlay, view, createWindow } = setup(); view.config.delivery = 'system';
  expect(await overlay.show(notice(1))).toEqual({ delivered: false }); expect(createWindow).not.toHaveBeenCalled();
});
it('fails pending on renderer crash and replays delivered notices with time left', async () => {
  vi.useFakeTimers(); const { overlay, events, createWindow, windows } = setup();
  const first = overlay.show(notice(1)); overlay.ready(); overlay.ack(1); await first;
  const pending = overlay.show(notice(2)); vi.advanceTimersByTime(1000); defined(events['render-process-gone'], 'render-process-gone handler')();
  expect(await pending).toEqual({ delivered: false });
  const next = overlay.show(notice(3)); expect(createWindow).toHaveBeenCalledTimes(2);
  const replacement = valueAt(windows, 1);
  overlay.ready();
  expect(replacement.webContents.send.mock.calls).toEqual([
    [NOTICE_CHANNELS.view, expect.anything(), 'bottom-right', 800],
    [NOTICE_CHANNELS.notice, { ...notice(1), remainingMs: 5000 }], [NOTICE_CHANNELS.notice, notice(3)],
  ]); overlay.destroy(); await next;
});
it('withdraws live notices', async () => {
  const { overlay, w, events } = setup(); const result = overlay.show({ ...notice(1), key: 'a' }); overlay.ready();
  overlay.withdraw({ key: 'a' }); expect(await result).toEqual({ delivered: false });
  expect(w.webContents.send).toHaveBeenLastCalledWith(NOTICE_CHANNELS.withdraw, { key: 'a' }); overlay.destroy();
});
it('opens live ids and filters actions against the notice actions', async () => {
  const { overlay, events, onOpen, onAction } = setup();
  const n = { ...notice(1), actions: [{ id: 'retry', label: 'Retry' }] };
  const result = overlay.show(n); overlay.ready(); overlay.ack(1); await result;
  overlay.open('1'); overlay.open(99); overlay.open(1);
  overlay.action(1, 'bad'); overlay.action(99, 'retry'); overlay.action(1, 'retry');
  expect(onOpen.mock.calls).toEqual([[n]]); expect(onAction.mock.calls).toEqual([[n, 'retry']]);
  overlay.destroy();
});

it('warms once and owns only its live window sender', () => {
  const { overlay, w, events, createWindow } = setup();
  expect(overlay.owns(w.webContents)).toBe(false);
  overlay.warm(); overlay.warm();
  expect(createWindow).toHaveBeenCalledOnce();
  expect(overlay.owns(w.webContents)).toBe(true);
  expect(overlay.owns({})).toBe(false);
  defined(events.closed, 'closed handler')();
  expect(overlay.owns(w.webContents)).toBe(false);
  overlay.destroy();
});
