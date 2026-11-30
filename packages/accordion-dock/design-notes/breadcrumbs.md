# Breadcrumbs and path navigation

[Design notes index](../DESIGN_NOTES.md)

## § src/breadcrumb.css:1

*Breadcrumb chrome for the accordion-dock mock.*

HEAD `src/breadcrumb.css:1` — 74 words. Attached to: `.acc-breadcrumb {`

```text
/*
 * Breadcrumb chrome for the accordion-dock mock.
 *
 * Separate file only because `styles.css` is owned elsewhere while this lands;
 * it is meant to be folded in on promotion. Every colour, radius and metric
 * comes from an existing --acc-* token so the bar cannot drift from the dock it
 * describes — the two new tokens below are declared on the bar itself, not on
 * :root, so they stay overridable per instance without widening the group's
 * global token surface.
 */
```


## § src/breadcrumb.css:13

*Cap on ONE crumb's label. The elision handles "too many crumbs"; this*

HEAD `src/breadcrumb.css:13` — 60 words. Attached to: `--acc-crumb-max-width: 180px;`

```text
/* Cap on ONE crumb's label. The elision handles "too many crumbs"; this
     handles "one crumb with an absurd label", which elision cannot: a single
     600px filename would blow out the bar no matter how few crumbs there are.
     Sized just under the default column width (--acc-col-width: 230px) so a
     crumb never claims more room than the column it stands for. */
```


## § src/Breadcrumb.tsx:24

*The path across the open columns, for the Miller-column use of the dock:*

HEAD `src/Breadcrumb.tsx:24` — 105 words. Attached to: `/** Default separator glyph. `›` rather than `/` or `>` because the dock's chrome`

```text
/**
 * The path across the open columns, for the Miller-column use of the dock:
 * `src › components › AppShell.tsx`. Clicking a crumb truncates the chain.
 *
 * It owns NO open state. Everything it draws comes from `buildCrumbPath`, which
 * is a pure read of `visualOpenIds()` + `meta()`; everything it does goes back
 * through `setOpen` / the consumer's `onTruncate`. A breadcrumb that cached what
 * was open would be a second source of truth about the dock, and the first thing
 * it would do is disagree with the columns next to it.
 *
 * The only local state is presentational: which crumb holds the roving tab stop,
 * and whether the user has expanded an elided middle.
 */
```


## § src/Breadcrumb.tsx:43

*Ref-map key for the elision button, so it can take part in arrow-key movement*

HEAD `src/Breadcrumb.tsx:43` — 76 words. Attached to: `const ELLIPSIS_KEY = '#acc-breadcrumb-ellipsis';`

```text
/**
 * Ref-map key for the elision button, so it can take part in arrow-key movement
 * alongside real crumbs (which are keyed by panel id).
 *
 * Residual failure mode, stated rather than hidden: a panel whose id is literally
 * this string would share the slot. The consequence is confined to which element
 * an arrow key focuses — no open, close or truncate is routed through this map —
 * and the `#` prefix is not something an author writes in an `id` prop.
 */
```


## § src/Breadcrumb.tsx:63

*Render the CONTENT of a crumb. `index` is the position among VISIBLE entries*

HEAD `src/Breadcrumb.tsx:63` — 86 words. Attached to: `renderCrumb?: (crumb: CrumbData, index: number) => JSX.Element;`

```text
/**
   * Render the CONTENT of a crumb. `index` is the position among VISIBLE entries
   * (post-elision); `crumb.index` is the position in the full path.
   *
   * Deliberately the content, not the whole element: the wrapper carries the tab
   * stop, `aria-current`, the click-to-truncate and the arrow-key handler, and
   * handing those to every custom renderer is how a control loses its keyboard
   * story one consumer at a time. A consumer who genuinely needs to own the
   * element should skip this component and render from `buildCrumbPath` +
   * `elideCrumbs`, which are exported for exactly that.
   */
```


## § src/Breadcrumb.tsx:113

*Identity of the current path, used only to decide when an expansion the user*

HEAD `src/Breadcrumb.tsx:113` — 129 words. Attached to: `const pathKey = createMemo<string>(() => path().map((c) => c.id).join('\0'));`

```text
/** Identity of the current path, used only to decide when an expansion the user
   *  asked for has been answered by the path itself changing.
   *
   *  NUL is the delimiter because no panel id can contain one, so two different
   *  paths can never join into the same key.
   *
   *  It MUST be written as the escape sequence and never as a raw byte. A literal
   *  NUL sat in this line until 2026-07-24, and one such byte makes `file(1)`
   *  report the whole module as `data` — at which point grep skips it as binary,
   *  silently and with no error. Every code search, audit sweep and `grep -r` in
   *  this repo was blind to this file for as long as that byte was there, which
   *  is exactly how a dead-code sweep reported its classes unused. */
```


## § src/Breadcrumb.tsx:150

*Focusable elements by key, for arrow-key movement.*

HEAD `src/Breadcrumb.tsx:150` — 106 words. Attached to: `const els = new Map<string, HTMLElement>();`

```text
/**
   * Focusable elements by key, for arrow-key movement.
   *
   * Through the shared slot rather than a bare `els.set`: a ref that only ever adds
   * keeps a detached node alive for every crumb the path has ever held, and
   * `focusAt` would then move focus into something no longer in the document.
   *
   * This file had its own correct implementation of that — identity-guarded clear
   * and all — while the GROUP had an unguarded one, and the group's is where the
   * orientation-swap bug lived. Two implementations of one contract, one of them
   * right, is the same hazard as none: whichever a new callsite copies decides
   * whether it is correct. Now there is one.
   */
```


## § src/breadcrumbPath.ts:4

*The DATA half of the breadcrumb: turning the group's open sequence into a path,*

HEAD `src/breadcrumbPath.ts:4` — 93 words. Attached to: `/**`

```text
/**
 * The DATA half of the breadcrumb: turning the group's open sequence into a path,
 * and eliding that path when it gets long. Split out of `Breadcrumb.tsx` on
 * purpose — everything interesting about a breadcrumb is the derivation and the
 * truncation semantics, and both are testable against a hand-built
 * `AccordionGroupApi` stub with no renderer and no DOM.
 *
 * There is no state in this file. The path is a pure function of
 * `visualOpenIds()` + `meta()`, which is the whole point: a Miller browser must
 * not be able to have a breadcrumb that disagrees with its own columns.
 */
```


## § src/breadcrumbPath.ts:94

*Fired BEFORE the truncation is applied, with every id that is about to be*

HEAD `src/breadcrumbPath.ts:94` — 115 words. Attached to: `onTruncate?: (closedIds: readonly string[], crumb: CrumbData) => void;`

```text
/**
   * Fired BEFORE the truncation is applied, with every id that is about to be
   * closed and the crumb that was clicked.
   *
   * This is not a notification — for a Miller browser it is REQUIRED wiring. A
   * `<AccordionLeaf>` is controlled: its `open` prop is the consumer's signal,
   * mirrored into the group by an effect. So the breadcrumb cannot close a leaf
   * by calling `setOpen` (see `applyTruncation`); the consumer has to clear the
   * selection that opened it, exactly as it already does for the leaf's own ×
   * button. Panels driven by a consumer effect (`setOpen('files', folder() !==
   * null)`) want the same treatment for the same reason — the group would close
   * them, but the consumer's selection state would still claim otherwise.
   */
```


## § src/breadcrumbPath.ts:110

*Renderable label for a crumb, most specific first.*

HEAD `src/breadcrumbPath.ts:110` — 74 words. Attached to: `function resolveCrumbLabel(meta: PanelMeta): string | JSX.Element {`

```text
/**
 * Renderable label for a crumb, most specific first.
 *
 * `title` over `railLabel`: `railLabel` exists because the rail is ~40px wide and
 * the label is rotated into it, a constraint the breadcrumb does not share. It is
 * used only when a panel supplied no title at all.
 *
 * The id is the last resort. It is ugly, but a blank crumb is worse: it reads as
 * a rendering bug and gives the user nothing to aim at.
 */
```


## § src/breadcrumbPath.ts:143

*Close everything after `index`.*

HEAD `src/breadcrumbPath.ts:143` — 215 words. Attached to: `function applyTruncation(`

```text
/**
 * Close everything after `index`.
 *
 * PINNED PANELS ARE CLOSED TOO. That is a deliberate choice against the other
 * plausible reading, so the rule it follows is worth stating in full:
 *
 *   The pin exempts a panel from AUTOMATIC collapse, not from an EXPLICIT close.
 *
 * `single`-policy auto-collapse and `collapseAll()` are both things that happen
 * to a panel as a side effect of an action aimed somewhere else — "I opened
 * another panel", "I pressed Collapse All". The pin is protection from collateral
 * damage, and it is why those two spare it.
 *
 * A crumb click is not collateral. The user pointed at a position in the path and
 * said "it ends here"; every column after it is precisely the subject of the
 * action, not a bystander. Sparing a pinned one would leave the bar reading `src
 * › components › Search` immediately after the user clicked `components` — a
 * breadcrumb that contradicts the click that produced it is worse than a pin that
 * did not hold.
 *
 * This also matches what the control already does: `AccordionPanel`'s own × calls
 * `setOpen(id, false)` with no pin check, so an explicit close has never
 * respected the pin. The breadcrumb is a contiguous run of exactly that close.
 *
 * The pin STATE survives — `togglePin` is never called here — so reopening the
 * panel brings its pin back and it resumes surviving auto-collapse.
 */
```


## § src/breadcrumbPath.ts:189

*No leaf special case any more. `setOpen` on a leaf is a REQUEST that routes*

HEAD `src/breadcrumbPath.ts:189` — 78 words. Attached to: `group.setOpen(c.id, false);`

```text
    // No leaf special case any more. `setOpen` on a leaf is a REQUEST that routes
    // to the leaf's own `requestClose` (see `PanelMeta.requestClose`), so the
    // consumer flips the prop and the group's state follows — which is what this
    // loop used to have to arrange by skipping leaves and relying on `onTruncate`
    // above having done the same job. The skip was correct and load-bearing, and
    // it was also a rule that lived in a comment at one of several callsites.
```
