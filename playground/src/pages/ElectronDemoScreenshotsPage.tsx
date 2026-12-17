import type { JSX } from 'solid-js';
import { Code } from '../ui';

export function ElectronDemoScreenshotsPage(): JSX.Element {
  return (
    <>
      <h1>@cujuju/electron-demo-screenshots</h1>
      <p class="note">
        Capture dark and light README images from a built Electron app. Run this in Node with a disposable
        profile and a fake backend. The browser playground only shows the integration.
      </p>
      <h2>Capture a page</h2>
      <Code open>{`import { captureScreenshots, promoteScreenshots } from '@cujuju/electron-demo-screenshots';

const capture = () => captureScreenshots({
  viewport: DEMO_WINDOW,
  outDir: resolve(root, 'docs/images'),
  schemes: [{ scheme: 'dark' }, { scheme: 'light' }],
  shots: [{ name: 'dashboard', page: 'Dashboard' }],
  launch: (debuggingPort, { scheme }) => launchDemo({ debuggingPort, theme: scheme }),
  open: (page, shot, app) => openPage(page, shot.page, app.exitReason),
});`}</Code>
      <p class="note">
        Wait for seeded content in <code>open</code>. Capture waits for fonts and two frames, then expands
        the viewport for tall pages. Set <code>scrollContainer</code> when panels scroll independently.
        The example writes <code>dashboard-dark.png</code> and <code>dashboard-light.png</code> at 1×.
      </p>
      <h2>Refresh on promotion</h2>
      <Code open>{`await promoteScreenshots({ root, repo, capture });`}</Code>
      <p class="note">
        Call this before the release CLI. A real promotion from up-to-date main builds the app and captures
        the images. If they change, the helper opens or reuses a PR and tries auto-merge, then immediate squash.
        Dry runs skip the refresh.
      </p>
    </>
  );
}
