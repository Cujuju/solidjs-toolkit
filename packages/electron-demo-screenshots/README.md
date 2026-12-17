# @cujuju/electron-demo-screenshots

Run a built Electron app on synthetic data and capture README PNGs through its DevTools port. The app owns its disposable profile, backend, theme and navigation.

With a sibling toolkit checkout, link this package as a dev dependency and run `node --conditions=cujuju-source scripts/demo/main.mts` on Node 24. The default import uses the built package.

```ts
import { captureScreenshots, promoteScreenshots } from '@cujuju/electron-demo-screenshots';

const capture = () => captureScreenshots({
  viewport: DEMO_WINDOW,
  outDir: resolve(root, 'docs/images'),
  shots: [{ name: 'dashboard', page: 'Dashboard' }],
  schemes: [{ scheme: 'dark' }, { scheme: 'light' }],
  launch: (debuggingPort, { scheme }) => launchDemo({ debuggingPort, theme: scheme }),
  open: (page, shot, app) => openPage(page, shot.page, app.exitReason),
});
```

Append `...AUTOMATION_SWITCHES` to the Electron debugging arguments so covered windows keep drawing frames. Return an app with async `close()` and optional `exitReason()` returning a failure string or null. The window URL must include `index.html`. Use `ready(page, app)` for startup probes and wait for seeded content in `open`. Each scheme gets a new launch unless you provide `setScheme(page, scheme)` to switch in place. The package waits for fonts and two frames, calls optional `afterLayout(page)`, grows by the largest vertical overflow and settles again before capture. Set `scrollContainer` to the page selector when inner panels scroll independently. It returns absolute paths in scheme then shot order.

Call `await promoteScreenshots({ root, repo, capture })` before the release CLI. Only a non-dry-run `promote <version>` on main at origin/main builds and captures. Changed output paths are committed on `release/screenshots-v<version>`. Reruns force-push that branch. The helper creates or reuses the PR, tries auto-merge then immediate squash and warns if both fail. Earlier failures stop promotion.
