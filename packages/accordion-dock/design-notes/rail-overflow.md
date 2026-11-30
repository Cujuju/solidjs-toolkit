# Rail overflow and its menu

[Design notes index](../DESIGN_NOTES.md)

## § src/rail.css:1

*Rail overflow + pan chrome for the accordion-dock mock.*

HEAD `src/rail.css:1` — 61 words. Attached to: `.acc-rail {`

```text
/*
 * Rail overflow + pan chrome for the accordion-dock mock.
 *
 * A new file only because `styles.css` is owned elsewhere while this lands; it is
 * meant to be folded in on promotion. Every value comes from an existing --acc-*
 * token, with one new token declared on the rail itself rather than on :root so
 * it stays per-instance overridable without widening the global token surface.
 */
```


## § src/railOverflow.ts:4

*Deciding which rail buttons FIT, so the ones that do not can collapse into a*

HEAD `src/railOverflow.ts:4` — 171 words. Attached to: `/**`

```text
/**
 * Deciding which rail buttons FIT, so the ones that do not can collapse into a
 * `⋯` menu instead of summoning a scrollbar into a 40px strip.
 *
 * WHY THIS IS NOT JUST `scrollHeight > clientHeight`
 *
 * The naive version of this feature measures the rail, hides the tail, and then
 * re-measures — at which point the rail no longer overflows, so the tail comes
 * back, so it overflows again. That flicker loop is the entire difficulty of an
 * overflow menu, and it is structural: the measurement's input depends on the
 * decision the measurement produces.
 *
 * The fix here is to break that dependency rather than damp it. Measurement only
 * ever happens during a MEASURE PASS, in which every button is rendered (see
 * `measuring`); the fit decision is then a pure function of inputs that no longer
 * move — each button's own extent, the rail's extent, and the trigger's extent.
 * Hiding buttons cannot change any of those three, so the decision cannot feed
 * back into its own inputs. Convergence is not a tuning problem; there is nothing
 * to tune.
 */
```


## § src/railOverflow.ts:25

*Attribute the rail's buttons must carry, so measurements bind to a panel by*

HEAD `src/railOverflow.ts:25` — 65 words. Attached to: `export const RAIL_ITEM_ATTR = 'data-panel-id';`

```text
/**
 * Attribute the rail's buttons must carry, so measurements bind to a panel by
 * IDENTITY rather than by position.
 *
 * Index-based mapping (nth child ↔ nth id) would be one reorder away from
 * silently attributing one panel's height to another, and the symptom — the wrong
 * button collapsing into the menu — looks like a measurement bug rather than a
 * mapping bug. See the wiring note in this phase's handoff.
 */
```


## § src/railOverflow.ts:39

*Everything in the rail that is a CONTROL rather than background, as a selector*

HEAD `src/railOverflow.ts:39` — 120 words. Attached to: `export const RAIL_CONTROL_SELECTOR = `[${RAIL_ITEM_ATTR}], [${RAIL_OVERFLOW_ATTR}]`;`

```text
/**
 * Everything in the rail that is a CONTROL rather than background, as a selector.
 *
 * Built from the two constants above rather than written out, because it is
 * consumed by a different module (`railPan`, to tell a press on a button from a
 * press on bare rail) and that module used to spell the attributes as literals.
 * Nothing would have failed if the two spellings drifted: `closest()` would simply
 * return null for every press, every bare left-drag on a rail button would be read
 * as a pan, and the capture-phase `stopPropagation` that makes panning work would
 * have silently killed drag-reorder. Exported as a finished selector so there is
 * one place the answer to "is this a rail control" is written down.
 */
```


## § src/railOverflow.ts:53

*The rail always keeps at least this many buttons.*

HEAD `src/railOverflow.ts:53` — 70 words. Attached to: `export const MIN_VISIBLE_RAIL_ITEMS = 1;`

```text
/**
 * The rail always keeps at least this many buttons.
 *
 * One. A rail rendered as nothing but a `⋯` reads as broken chrome rather than as
 * a dense rail — the user loses the "this is a strip of panels" affordance
 * entirely, and the menu becomes primary navigation by accident. If even a single
 * button genuinely cannot fit, showing it clipped is more honest than showing
 * none: the clipping is visible and self-explaining.
 */
```


## § src/railOverflow.ts:86

*Extents are rounded UP.*

HEAD `src/railOverflow.ts:86` — 71 words. Attached to: `function extentOf(el: Element): number {`

```text
/**
 * Extents are rounded UP.
 *
 * Sub-pixel layout means a button can measure 27.5px and two of them 55.0px; a
 * floor or a raw float lets accumulated error decide a fit by a fraction of a
 * pixel, which is exactly the boundary case that produces a one-frame flicker.
 * Rounding up is the conservative direction: the fit is under-estimated, so the
 * failure mode is "one fewer button than strictly possible", never "one button
 * clipped".
 */
```


## § src/railOverflow.ts:125

*Fallback reserve for the `⋯` trigger, used only on the very first frame in*

HEAD `src/railOverflow.ts:125` — 92 words. Attached to: `const fallbackReserve = (s: ReadonlyMap<string, number>): number => {`

```text
/**
   * Fallback reserve for the `⋯` trigger, used only on the very first frame in
   * which overflow appears and the trigger has therefore not rendered yet.
   *
   * The tallest measured button is a deliberate OVER-estimate: the trigger is
   * plainer chrome than a labelled button, so reserving a button's worth of space
   * can only under-fill the rail, never clip. It is a measurement rather than a
   * constant so that a density change or a font swap moves it automatically —
   * a hardcoded px here would be a second, silently-drifting copy of a value the
   * stylesheet already owns.
   */
```


## § src/railOverflow.ts:217

*Per-button observation, which is what makes this robust to a density change*

HEAD `src/railOverflow.ts:217` — 96 words. Attached to: `createEffect(() => {`

```text
/**
   * Per-button observation, which is what makes this robust to a density change
   * or a late font load: both alter a button's box, and neither fires any other
   * signal this module could listen to.
   *
   * The guard is the important part. `ResizeObserver.observe()` delivers an
   * immediate callback for every element it starts watching, so re-observing
   * after each render would re-enter the measure pass forever. Comparing against
   * the cached extent turns that burst into a no-op and leaves only genuine size
   * changes to trigger work — the same reason a measure pass that finds nothing
   * changed emits no new `sizes` value.
   */
```


## § src/RailOverflowMenu.tsx:6

*The `⋯` at the end of the rail: the panels that did not fit, reachable as a*

HEAD `src/RailOverflowMenu.tsx:6` — 67 words. Attached to: `/** Trigger glyph. A horizontal ellipsis rather than a vertical one: it reads as`

```text
/**
 * The `⋯` at the end of the rail: the panels that did not fit, reachable as a
 * menu instead of behind a scrollbar.
 *
 * The menu itself is `@cujuju/solidjs-context-menu` — the same package Phase 4's
 * panel menu uses. Positioning, top-layer promotion, outside-click and Escape
 * dismissal are all solved there, and a second implementation of dismissal
 * semantics inside the accordion would drift from the first one the moment either
 * is touched.
 */
```


## § src/RailOverflowMenu.tsx:34

*Rows for the overflow menu.*

HEAD `src/RailOverflowMenu.tsx:34` — 99 words. Attached to: `export function buildRailOverflowItems(`

```text
/**
 * Rows for the overflow menu.
 *
 * Exported and pure for the same reason `buildPanelMenuItems` is: the interesting
 * part is which panels appear and what state they show, and that should be
 * assertable without a renderer.
 *
 * Every row is enabled. Unlike the panel context menu — where "Close" on an
 * already-closed panel is a real no-op worth greying out — a rail button's action
 * is `toggle`, which is meaningful in both directions. The open ones are marked
 * with a checkmark rather than disabled, because the row's job here is to be the
 * rail button it replaced, and a rail button never disables itself.
 */
```
