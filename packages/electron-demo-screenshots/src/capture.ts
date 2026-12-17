import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { Cdp, freePort } from './cdp.ts';

interface Demo {
  close(): Promise<void>;
  exitReason?: () => string | null;
}

interface CaptureOptions<App extends Demo, Shot extends { name: string }, Scheme extends { scheme: string }> {
  viewport: { width: number; height: number };
  outDir: string;
  /** Restrict growth to the page when nested panels scroll independently. */
  scrollContainer?: string;
  shots: readonly Shot[];
  schemes: readonly Scheme[];
  launch(port: number, scheme: Scheme): Promise<App>;
  ready?(page: Cdp, app: App): Promise<void>;
  /** Supply this to reuse one profile across schemes. Otherwise launch once per scheme. */
  setScheme?(page: Cdp, scheme: Scheme): Promise<unknown>;
  open(page: Cdp, shot: Shot, app: App): Promise<unknown>;
  afterLayout?(page: Cdp): Promise<unknown>;
}

export function overflowPixels(page: Cdp, selector?: string) {
  if (selector) {
    return page.eval<number>(`((e) => Math.max(0, e.scrollHeight - e.clientHeight))(document.querySelector(${JSON.stringify(selector)}))`);
  }
  return page.eval<number>(`Math.max(0, ...[...document.querySelectorAll('*')]
    .filter(e => e === document.scrollingElement || /auto|scroll/.test(getComputedStyle(e).overflowY))
    .map(e => e.scrollHeight - e.clientHeight))`);
}

export async function captureScreenshots<App extends Demo, Shot extends { name: string }, Scheme extends { scheme: string }>(
  options: CaptureOptions<App, Shot, Scheme>,
): Promise<string[]> {
  const { viewport, outDir, shots, schemes, setScheme } = options;
  const files: string[] = [];
  await mkdir(outDir, { recursive: true });

  async function session(first: Scheme, group: readonly Scheme[]) {
    const port = await freePort();
    const app = await options.launch(port, first);
    let connection: Cdp | undefined;
    try {
      connection = await Cdp.mainWindow(port, app.exitReason);
      const page = connection;
      const resize = (height: number) => page.send('Emulation.setDeviceMetricsOverride', {
        width: viewport.width, height, deviceScaleFactor: 1, mobile: false,
      });
      async function settle() {
        await page.eval('document.fonts.ready.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))');
        await options.afterLayout?.(page);
      }
      await resize(viewport.height);
      await options.ready?.(page, app);
      for (const scheme of group) {
        await setScheme?.(page, scheme);
        for (const shot of shots) {
          await options.open(page, shot, app);
          await settle();
          const below = await overflowPixels(page, options.scrollContainer);
          const height = viewport.height + below;
          if (below > 0) {
            await resize(height);
            await settle();
          }
          const { data } = await page.send<{ data: string }>('Page.captureScreenshot', {
            format: 'png', clip: { x: 0, y: 0, width: viewport.width, height, scale: 1 }, captureBeyondViewport: true,
          });
          if (below > 0) await resize(viewport.height);
          const file = resolve(outDir, `${shot.name}-${scheme.scheme}.png`);
          await writeFile(file, Buffer.from(data, 'base64'));
          files.push(file);
        }
      }
    } finally {
      connection?.close();
      await app.close();
    }
  }

  if (setScheme && schemes[0]) await session(schemes[0], schemes);
  else for (const scheme of schemes) await session(scheme, [scheme]);
  return files;
}
