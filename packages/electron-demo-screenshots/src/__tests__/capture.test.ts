import { runInNewContext } from 'node:vm';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, expect, it, vi } from 'vitest';
import { captureScreenshots, Cdp, overflowPixels, until } from '../index.ts';

afterEach(() => vi.restoreAllMocks());

async function fixture() {
  const outDir = await mkdtemp(join(tmpdir(), 'demo-shots-'));
  const app = { close: vi.fn(async () => {}), exitReason: () => null };
  const page = {
    close: vi.fn(),
    send: vi.fn(async () => ({ data: Buffer.from('png').toString('base64') })),
    eval: vi.fn(async (_expression: string) => 0),
  };
  vi.spyOn(Cdp, 'mainWindow').mockResolvedValue(page as unknown as Cdp);
  const options = {
    outDir, viewport: { width: 900, height: 600 },
    schemes: [{ scheme: 'dark' }, { scheme: 'light' }],
    shots: [{ name: 'settings' }, { name: 'home' }],
    launch: vi.fn(async () => app),
    open: vi.fn(async () => {}),
  };
  return { options, app, page, cleanup: () => rm(outDir, { recursive: true }) };
}

it('settles before measuring and after growth, then restores the 1x viewport for the next shot', async ({ onTestFinished }) => {
  const { options, page, cleanup } = await fixture();
  onTestFinished(cleanup);
  const setScheme = vi.fn(async () => {});
  page.eval.mockImplementation(async expression => expression.includes('scrollHeight') && options.open.mock.calls.length === 1 ? 120 : 0);
  const files = await captureScreenshots({ ...options, setScheme });
  expect(files).toEqual(['settings-dark', 'home-dark', 'settings-light', 'home-light'].map(name => join(options.outDir, name + '.png')));
  expect(await readFile(files[0]!, 'utf8')).toBe('png');
  expect(options.launch).toHaveBeenCalledTimes(1);
  expect(setScheme).toHaveBeenCalledTimes(2);
  const resize = (height: number) => ['Emulation.setDeviceMetricsOverride', { width: 900, height, deviceScaleFactor: 1, mobile: false }];
  const capture = (height: number) => ['Page.captureScreenshot', {
    format: 'png', clip: { x: 0, y: 0, width: 900, height, scale: 1 }, captureBeyondViewport: true,
  }];
  expect(page.send.mock.calls).toEqual([resize(600), resize(720), capture(720), resize(600), capture(600), capture(600), capture(600)]);
  const settle = expect.stringMatching(/fonts.ready.*requestAnimationFrame.*requestAnimationFrame/);
  expect(page.eval.mock.calls.slice(0, 3)).toEqual([[settle], [expect.stringContaining('scrollHeight')], [settle]]);
});

it('launches once per scheme without a switch hook and cleans up on navigation failure', async ({ onTestFinished }) => {
  const { options, app, page, cleanup } = await fixture();
  onTestFinished(cleanup);
  options.open.mockResolvedValueOnce(undefined).mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error('navigation'));
  await expect(captureScreenshots(options)).rejects.toThrow('navigation');
  expect(options.launch).toHaveBeenLastCalledWith(expect.any(Number), { scheme: 'light' });
  expect(Cdp.mainWindow).toHaveBeenCalledWith(expect.any(Number), app.exitReason);
  expect(page.close).toHaveBeenCalledTimes(2);
  expect(app.close).toHaveBeenCalledTimes(2);
});

it('accepts false as a probe value and aborts before probing an exited app', async () => {
  const probe = vi.fn(async () => false);
  expect(await until('content', probe)).toBe(false);
  await expect(until('content', probe, () => 'exited')).rejects.toThrow('exited while waiting for content');
  expect(probe).toHaveBeenCalledTimes(1);
});

it('measures the page independently of taller scrollable tiles', async () => {
  const page = { scrollHeight: 1369, clientHeight: 1179 };
  const tile = { scrollHeight: 843, clientHeight: 100 };
  const document = {
    querySelector: (selector: string) => selector === 'main.page' ? page : null,
    querySelectorAll: () => [page, tile],
  };
  const cdp = {
    eval: async (expression: string) => runInNewContext(expression, { document, getComputedStyle: () => ({ overflowY: 'auto' }) }),
  } as Cdp;
  expect(await overflowPixels(cdp)).toBe(743);
  expect(await overflowPixels(cdp, 'main.page')).toBe(190);
});
