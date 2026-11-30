# Content sizing and splitter controls

[Design notes index](../DESIGN_NOTES.md)

## § src/contentSize.ts:1

*`defaultSize="content"` — size a column to what it actually holds, ONCE.*

HEAD `src/contentSize.ts:1` — 206 words. Attached to: `import { createEffect } from 'solid-js';`

```text
/**
 * `defaultSize="content"` — size a column to what it actually holds, ONCE.
 *
 * ── Why measure-and-freeze rather than a live `max-content` column ───────────
 * A CSS `width: max-content` column tracks its content forever, which sounds
 * like the same feature and is not: in a dock whose columns hold live numbers, a
 * P/L crossing a digit boundary (`$9.99` → `$10.01`) re-resolves the track and
 * the whole column — and every column after it — twitches sideways. The column
 * is also no longer draggable in any meaningful sense, because the next render
 * throws the user's width away.
 *
 * So this measures the natural width at the moment a panel first opens with no
 * size of its own, commits it through `setSize`, and then gets out of the way.
 * From that point the column is an ordinary explicit size: draggable, persisted,
 * and never measured again.
 *
 * ── Why the frozen width carries digit slack ────────────────────────────────
 * Freezing has one failure mode, and it is the same digit boundary: a column
 * frozen around `$9.99` compresses (or clips) the moment the number becomes
 * `$10.01`. The slack is therefore not padding-for-looks — it is the cost of
 * freezing, and it is derived from the content's OWN font so it scales with the
 * type scale instead of being a px fudge that is right at exactly one size.
 */
```


## § src/contentSize.ts:31

*How many extra digit-widths a frozen column carries.*

HEAD `src/contentSize.ts:31` — 75 words. Attached to: `export const CONTENT_SLACK_DIGITS = 1;`

```text
/**
 * How many extra digit-widths a frozen column carries.
 *
 * ONE. It covers the single rollover that a frozen column is actually exposed to
 * within a session (a price gaining a digit, a P/L crossing a power of ten). Two
 * would buy a second rollover that essentially never happens while making every
 * column visibly too wide — and the column is draggable, so an under-estimate
 * costs the user one drag while an over-estimate costs every user the space.
 */
```


## § src/contentSize.ts:42

*Ceiling on a measured column, as a fraction of the group's own extent.*

HEAD `src/contentSize.ts:42` — 79 words. Attached to: `export const CONTENT_MAX_GROUP_FRACTION = 0.4;`

```text
/**
 * Ceiling on a measured column, as a fraction of the group's own extent.
 *
 * Content-sizing trusts the content, and content can be pathological: one
 * user-renamed strategy ("Jan 2027 diagonal — roll candidate, do not close") is
 * a single unbreakable string that would otherwise freeze a 600px column and
 * leave the plot a sliver. At 40% the widest legitimate column still fits with
 * the dock's own two-columns-plus-surface layout intact, and anything past it is
 * an outlier the user can drag wider deliberately.
 */
```


## § src/contentSize.ts:69

*The advance width of `'0'` in an element's own resolved font.*

HEAD `src/contentSize.ts:69` — 62 words. Attached to: `export function digitAdvancePx(computed: CSSStyleDeclaration): number {`

```text
/**
 * The advance width of `'0'` in an element's own resolved font.
 *
 * Built from the font LONGHANDS rather than `computed.font`: the shorthand
 * serializes to an empty string whenever the longhands cannot be losslessly
 * combined into one (which includes every element whose `line-height` came from
 * a separate declaration), and an empty font string silently measures in the
 * canvas default face instead of the content's.
 */
```


## § src/contentSize.ts:91

*The element's natural extent along one axis, in px.*

HEAD `src/contentSize.ts:91` — 154 words. Attached to: `function naturalExtentPx(el: HTMLElement, axis: 'width' | 'height'): number {`

```text
/**
 * The element's natural extent along one axis, in px.
 *
 * `scrollWidth` IS NOT THIS, and the difference is the whole reason this
 * function exists: `scrollWidth` reports the scrollable overflow, so it equals
 * `clientWidth` whenever the box is already at least as wide as its content —
 * i.e. it answers "how much does this overflow" when the question is "how wide
 * does this want to be". Measuring a column that is currently too WIDE with
 * `scrollWidth` returns the too-wide width and freezes the mistake.
 *
 * The element is therefore forced to its intrinsic size and read back. Both the
 * write and the restore happen inside one synchronous task, so the browser has
 * no opportunity to paint the intermediate state — the read forces a synchronous
 * reflow, not a visible frame. `flex` is neutralised alongside the size because
 * the host is a flex item, and a flex item's base size loses to the flex
 * algorithm before it ever reaches layout.
 */
```


## § src/contentSize.ts:138

*The size to freeze a content-sized panel at, or `undefined` when there is*

HEAD `src/contentSize.ts:138` — 71 words. Attached to: `export function measureContentSize(input: ContentSizeInput): number | undefined {`

```text
/**
 * The size to freeze a content-sized panel at, or `undefined` when there is
 * nothing to measure.
 *
 * Returns `undefined` rather than a number whenever layout cannot answer (a
 * zero-extent host: display:none, an unattached tree, or jsdom, which has no
 * layout at all). A caller that treats "no layout" as "0px, clamped up to the
 * minimum" would freeze every column at the minimum width in exactly the
 * environments where the measurement is meaningless.
 */
```


## § src/contentSize.ts:180

*Seed a panel's opening size — the ONE implementation of the `defaultSize`*

HEAD `src/contentSize.ts:180` — 194 words. Attached to: `export function seedDefaultSize(input: {`

```text
/**
 * Seed a panel's opening size — the ONE implementation of the `defaultSize`
 * rule, consumed by both `AccordionPanel` and `AccordionLeaf`.
 *
 * Shared rather than written twice on purpose: this is the second rule in this
 * package to be seeded identically by those two components (the first, the
 * plain-number branch, WAS duplicated), and a rule with two implementations is
 * one edit away from a leaf and a panel disagreeing about when a size is
 * allowed to be overwritten.
 *
 * TIMING is the substance here, and the two branches genuinely differ:
 *
 *  - A NUMBER needs no layout, so it is seeded on mount — before first paint,
 *    which is what stops a column opening at the mode's automatic width and
 *    visibly snapping to its default.
 *  - `'content'` cannot be measured until the content has a box, which means
 *    the panel must be OPEN and laid out. It therefore waits for the first open
 *    and measures after paint. A closed panel's host is `hidden`, and hidden
 *    boxes measure zero.
 *
 * Both branches are one-shot in the same sense: they only ever act while the
 * panel has no size at all, so a persisted layout, a splitter drag, or an
 * earlier measurement all pre-empt them permanently.
 */
```


## § src/Splitter.tsx:4

*The drag handle on a panel's TRAILING edge — the boundary between it and the n*

HEAD `src/Splitter.tsx:4` — 239 words. Attached to: `/** One arrow press. The engine owns the DISTANCE (see `KEYBOARD_STEP_PX` there), so`

```text
/**
 * The drag handle on a panel's TRAILING edge — the boundary between it and the next
 * open panel.
 *
 * It is rendered by the panel rather than as a standalone sibling because flex
 * `order` decides visual sequence here: a free-standing splitter element would have
 * to be given an order value interleaved with the columns', and every reorder or
 * open/close would have to re-thread them. Anchoring the handle to the panel it
 * resizes makes that bookkeeping disappear.
 *
 * Renders only when there IS a next open panel — a handle on the last column would
 * resize the group itself, which the group does not own.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * IT IS A CONTROL, NOT DECORATION.
 *
 * This was a `role="separator"` with no `tabindex`, no key handler and no
 * `aria-value*`: resize was reachable by pointer only. `keys.ts` already states the
 * principle for the other gesture in this control — "drag-to-reorder that has no
 * keyboard equivalent is an accessibility hole, not a missing nicety: a
 * pointer-only affordance makes the feature unreachable rather than awkward" — and
 * reorder duly got Alt+Arrow while resize got nothing.
 *
 * So it is now a focusable window splitter per the ARIA pattern: arrows move the
 * boundary, Shift takes a coarse step, Home/End go to the panel's floor and
 * ceiling. The keys map to the AXIS the panels grow along, which is the axis the
 * handle visibly slides on — Left/Right between columns, Up/Down between stacked
 * panels — so the binding is the one the geometry suggests rather than one to learn.
 */
```


## § src/Splitter.tsx:51

*SUPPRESSED ON THE RAIL BOUNDARY.*

HEAD `src/Splitter.tsx:51` — 106 words. Attached to: `const shown = (): boolean =>`

```text
/**
   * SUPPRESSED ON THE RAIL BOUNDARY.
   *
   * The last pinned column's trailing edge is the rail, not another column. A
   * handle there would be a resizer whose "next panel" is on the far side of a
   * divider the user deliberately put between them — it would either drag the
   * rail around or resize a panel the user is not touching. The rail is a
   * boundary, so the boundary does not resize.
   *
   * `neighborOpenId` still answers with the next panel in painted order (the rail
   * is not a panel and never enters that sequence), which is exactly why this
   * needs its own check rather than falling out of the existing one.
   */
```
