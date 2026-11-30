# Group context and element slots

[Design notes index](../DESIGN_NOTES.md)

## § src/context.ts:31

*Which edge the rail is docked against (`horizontal` orientation only).*

HEAD `src/context.ts:31` — 78 words. Attached to: `export type AccordionRailSide = 'left' | 'right';`

```text
/**
 * Which edge the rail is docked against (`horizontal` orientation only).
 *
 * The rail is the ANCHOR: columns always grow AWAY from it, in open order. Rail on
 * the left → the first-opened column sits against the rail and later ones extend
 * rightward. Rail on the right → the same thing mirrored, so columns read
 * right-to-left. A panel visually emerges from its own button either way, which is
 * the whole point of docking the rail to an edge rather than floating it.
 */
```


## § src/context.ts:50

*Where a newly-opened panel lands in the column sequence.*

HEAD `src/context.ts:50` — 69 words. Attached to: `export type AccordionOpenPlacement =`

```text
/**
 * Where a newly-opened panel lands in the column sequence.
 *
 * There is exactly ONE order in this control — `AccordionGroupApi.order` — and both
 * the rail and the columns render from it. That is what makes reordering the rail
 * reorder the columns and vice versa: they are not two sequences kept in sync, they
 * are one sequence read twice. This prop only decides whether OPENING a panel also
 * moves it within that sequence.
 */
```


## § src/context.ts:83

*A panel's chrome, registered with the group as ACCESSORS rather than values.*

HEAD `src/context.ts:83` — 63 words. Attached to: `export interface PanelMeta {`

```text
/**
 * A panel's chrome, registered with the group as ACCESSORS rather than values.
 *
 * This matters: in `horizontal` orientation the GROUP renders the rail button for
 * each panel, so it needs the panel's title/count/icon — and a snapshot taken at
 * registration time would freeze them, so a count that ticks would never update on
 * the rail. Thunks keep every read reactive at the group's use site.
 */
```


## § src/context.ts:122

*The id of this panel's CONTENT element.*

HEAD `src/context.ts:122` — 67 words. Attached to: `contentId: string;`

```text
/**
   * The id of this panel's CONTENT element.
   *
   * Published because the element that must reference it — the rail button — is
   * rendered by the GROUP, not by the panel, and `aria-controls` has to name a real
   * id. Without it the rail was a `role="tablist"` of `role="tab"` buttons that
   * controlled nothing, which is a shape assistive technology cannot navigate: the
   * relationship between a tab and its panel IS the pattern.
   */
```


## § src/context.ts:139

*How the group ASKS a leaf to close. Present on leaves, absent on panels.*

HEAD `src/context.ts:139` — 134 words. Attached to: `requestClose?: () => void;`

```text
/**
   * How the group ASKS a leaf to close. Present on leaves, absent on panels.
   *
   * A leaf is CONTROLLED: its visibility is `props.open` on `<AccordionLeaf>`,
   * mirrored into the group by an effect that only re-runs when that prop changes.
   * So the group cannot close one by editing its own open list — the leaf would go
   * on painting while the group believed it closed, leaving a pane on screen with a
   * broken flex `order` and a splitter that no longer finds its neighbour.
   *
   * That hazard used to be prevented by COMMENTS at the two callsites that knew
   * about it (the breadcrumb's truncation skipped leaves explicitly), which is the
   * shape of bug this codebase keeps finding: a rule enforced by remembering.
   * `setOpen(leafId, false)` now routes here instead, so the desync is not
   * something a caller can cause.
   */
```


## § src/context.ts:157

*The complete user-owned arrangement of a group, as a plain serialisable object.*

HEAD `src/context.ts:157` — 62 words. Attached to: `export interface AccordionLayout {`

```text
/**
 * The complete user-owned arrangement of a group, as a plain serialisable object.
 *
 * This is the SAME shape the group persists to localStorage, deliberately: a saved
 * workspace and an auto-persisted session are the same data, so there is one
 * migration story rather than two. `version` exists so a consumer that stored a
 * layout server-side can be told, later, that the shape moved on.
 */
```


## § src/context.ts:180

*The two listeners hover-to-open attaches to a panel's activator.*

HEAD `src/context.ts:180` — 69 words. Attached to: `export interface ActivatorHoverProps {`

```text
/**
 * The two listeners hover-to-open attaches to a panel's activator.
 *
 * Spelled out rather than typed as `JSX.HTMLAttributes<HTMLElement>`: the two
 * activators are different ELEMENTS (a `<button>` in horizontal, a `<div>` header
 * row in vertical), and the generic attribute bag carries a `ref` whose element
 * type then has to match at every spread site. The listeners are all this
 * actually is, so saying so makes it spreadable onto either without a cast.
 */
```


## § src/context.ts:214

*Does any OPEN member declare `grow`?*

HEAD `src/context.ts:214` — 68 words. Attached to: `hasDeclaredGrower: Accessor<boolean>;`

```text
/**
   * Does any OPEN member declare `grow`?
   *
   * Read by every member's sizing, not just the growers: a declaration retires the
   * trailing-member default for the whole group, so a member that declares nothing
   * still has to know whether one exists. Scoped to OPEN members because a closed
   * grower absorbs nothing — the surplus must fall back to the default rather than
   * being promised to a panel that is not on screen.
   */
```


## § src/context.ts:335

*The `⋯` overflow trigger, which STANDS IN for every rail button that did not*

HEAD `src/context.ts:335` — 63 words. Attached to: `railOverflowSlot: ElementSlot;`

```text
/**
   * The `⋯` overflow trigger, which STANDS IN for every rail button that did not
   * fit. Filled by `RailOverflowMenu`.
   *
   * The group needs it as an element rather than a boolean because it is the anchor
   * and the focus target for panels whose own button is not rendered — see
   * `activatorElOf`. Keyed like the others so it can share `slotRef`; there is only
   * ever one, under `RAIL_OVERFLOW_SLOT_KEY`.
   */
```


## § src/context.ts:373

*The element that currently REPRESENTS this panel in the chrome, reactively.*

HEAD `src/context.ts:373` — 158 words. Attached to: `activatorElOf: (id: string) => HTMLElement | undefined;`

```text
/**
   * The element that currently REPRESENTS this panel in the chrome, reactively.
   *
   * Normally the panel's own activator: the vertical header, or the rail button.
   * When the rail overflowed and this panel's button was collapsed into the `⋯`
   * menu, it is that TRIGGER instead — because the trigger is where the panel now
   * lives as far as the user is concerned, and it is the only element on screen a
   * flyout can sensibly emerge from or focus can sensibly return to.
   *
   * Every consumer wants that fallback, which is why it is resolved here rather
   * than at each callsite: an anchored flyout, `moveFocus`, and the focus-restore
   * on dismiss would each otherwise have to know about rail overflow.
   *
   * Reactive because a flyout resolves it during render, before the ref has fired,
   * and because overflow re-partitions the rail as the dock is resized.
   *
   * Returns `undefined` only when the panel has no on-screen representation at all
   * (unregistered, or a leaf — leaves have no activator by definition).
   */
```


## § src/context.ts:396

*The panel's outer element — measured when seeding a resize.*

HEAD `src/context.ts:396` — 66 words. Attached to: `panelElements: ElementSlot;`

```text
/**
   * The panel's outer element — measured when seeding a resize.
   *
   * A slot for the same reason the others are: these were registered with a bare
   * `ref` and NEVER cleared, so every panel that unmounted left a detached node
   * behind. `resize` measures through this map, and a detached node's rect is all
   * zeros — so a stale entry does not fail, it silently seeds a panel's extent as 0.
   */
```


## § src/context.ts:429

*A `ref` callback that fills a slot and empties it on unmount.*

HEAD `src/context.ts:429` — 243 words. Attached to: `export function slotRef<T extends HTMLElement>(`

```text
/**
 * A `ref` callback that fills a slot and empties it on unmount.
 *
 * TWO DEFECTS THIS EXISTS TO REMOVE, both invisible to tsc and to any test that
 * does not look at the DOM afterwards.
 *
 * 1. NOTHING EVER CLEARED. Solid invokes `ref={(el) => …}` exactly once, when the
 *    element is created; there is no second call on unmount. So the obvious
 *    spelling registers an element and then keeps it FOREVER, including after it
 *    has left the document. A detached node reports a zero-size rect at the origin
 *    and swallows `.focus()` — so a flyout anchored to one opened in the corner of
 *    the viewport, `moveFocus` moved focus nowhere, and `resize` seeded a panel's
 *    extent as 0.
 *
 * 2. A CLEAR THAT COULD NOT IDENTIFY ITSELF. Fixing (1) with `clear(key)` produced
 *    a second, quieter bug: when one element replaces another for the same key, the
 *    OUTGOING element's cleanup can run after the incoming one has registered, and
 *    an unconditional clear then deletes the live element.
 *
 *    That is not hypothetical — it is what a vertical→horizontal orientation swap
 *    did. The rail button mounts and registers, the vertical header unmounts and
 *    clears, and the panel is left with no activator at all: `activatorElOf`
 *    returned undefined, so the flyout had no anchor and the keyboard had no
 *    target. (The opposite direction happened to interleave the other way and
 *    worked, which is how it stayed hidden.)
 *
 * Passing the element to `clear` makes the guard something the slot performs rather
 * than something each caller remembers.
 */
```


## § src/context.ts:465

*A throwing cleanup is not a local failure. Solid unwinds an owner tree by*

HEAD `src/context.ts:465` — 144 words. Attached to: `try {`

```text
/*
       * A throwing cleanup is not a local failure. Solid unwinds an owner tree by
       * walking its cleanups, and an exception in ONE of them abandons the walk —
       * every cleanup that had not run yet is skipped, silently.
       *
       * That is not hypothetical either: an earlier version of this helper read an
       * id off a `<Show>`-provided prop during teardown, threw a TypeError, and the
       * abandoned cleanups included the tear-off controller's. The visible result
       * was that navigating away from the dock left its popped-out OS WINDOWS open,
       * orphaned, with no opener to close them — a leak two layers from the line
       * that threw, reported as nothing at all.
       *
       * The root fix is that a slot's `clear` must not read reactive state (it is
       * handed everything it needs). This is the guard that keeps a future
       * violation local instead of taking down every other cleanup in the tree.
       */
```
