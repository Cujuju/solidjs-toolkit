# Tear-off document and style mirroring

[Design notes index](../DESIGN_NOTES.md)

## § src/tearOff.tsx:160

*Style nodes worth mirroring into the popup. `<style>` is what Vite's dev*

HEAD `src/tearOff.tsx:160` — 63 words. Attached to: `const STYLE_NODE_SELECTOR = 'style, link[rel~="stylesheet"]';`

```text
/** Style nodes worth mirroring into the popup. `<style>` is what Vite's dev
 *  server injects (it ships CSS as JS that appends a style tag); `<link
 *  rel=stylesheet>` is what a production build emits. Both paths exist because
 *  the SAME code runs under both, and handling only one means the popup is
 *  unstyled in exactly one of dev or prod — the half that nobody tests. */
```


## § src/tearOff.tsx:370

*Mirror the opener's stylesheets into the popup, and keep mirroring them.*

HEAD `src/tearOff.tsx:370` — 141 words. Attached to: `function syncStyles(source: Document, target: Document): () => void {`

```text
/**
 * Mirror the opener's stylesheets into the popup, and keep mirroring them.
 *
 * `adoptedStyleSheets` was considered and rejected: a constructed `CSSStyleSheet`
 * is bound to the document that constructed it, so handing the opener's sheets to
 * the popup's `adoptedStyleSheets` is a spec-level error, and rebuilding them in
 * the popup realm would mean reading `cssRules` — which throws for any
 * cross-origin sheet. Cloning nodes has neither problem and works for both the
 * dev and prod shapes above.
 *
 * The MutationObserver exists for HMR: Vite mutates the opener's style tags on
 * every CSS save, and without it a torn-off panel keeps the stylesheet it was
 * born with for the rest of the session. Repaints are coalesced into one
 * microtask so a burst of mutations costs one rebuild, and because the rebuild
 * removes and re-adds within a single task there is no paint in between and so
 * no flash.
 */
```


## § src/tearOff.tsx:468

*Attributes the TARGET owns, which mirroring must never touch.*

HEAD `src/tearOff.tsx:468` — 148 words. Attached to: `const TARGET_OWNED_ATTRS = new Set(['style']);`

```text
/**
 * Attributes the TARGET owns, which mirroring must never touch.
 *
 * `style` only, and it is load-bearing. `prepareDocument` builds the popup's
 * frame in inline styles on `<body>` — `margin: 0`, `height: 100vh`, `overflow:
 * hidden`, and the column flexbox the Portal container fills. `syncStyles` then
 * calls `mirrorAttributes(source.body, target.body)`, and because the opener's
 * own `<body>` carries no inline style in any normal page, the reconciliation
 * loop below removed the popup's `style` attribute outright — wiping that frame
 * milliseconds after it was set, and again on every coalesced resync.
 *
 * The visible result was a torn-off panel that did not fill its window and a
 * popup document that scrolled, which is precisely the "the window IS the panel"
 * contract `prepareDocument` documents.
 *
 * Excluded by NAME rather than by switching to a class/data-* allowlist, because
 * the mirror legitimately carries more than theme: `dir` drives this control's
 * RTL handling, and an allowlist built around theming would silently drop it.
 */
```
