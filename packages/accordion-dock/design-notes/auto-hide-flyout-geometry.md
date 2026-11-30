# Auto-hide flyout sizing and inherited styles

[Design notes index](../DESIGN_NOTES.md)

## § src/autoHide.tsx:22

*AUTO-HIDE — an unpinned panel opens as a transient FLYOUT over the columns*

HEAD `src/autoHide.tsx:22` — 612 words. Attached to: `/**`

```text
/**
 * AUTO-HIDE — an unpinned panel opens as a transient FLYOUT over the columns
 * instead of as a docked column that reflows the layout. Pinning promotes it to
 * a real column; unpinning demotes it back.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * THE CENTRAL DESIGN DECISION: flyout-ness is DERIVED, never stored.
 *
 *     isFlyout(id)  ⇔  autoHide ∧ isOpen(id) ∧ ¬isPinned(id) ∧ ¬isLeaf(id)
 *
 * There is no `flyingOut` set, no promote() and no demote(). `togglePin` already
 * flips `isPinned`, so pin-while-flying-out becomes a column and unpin-a-column
 * becomes a flyout with ZERO transition code — the predicate simply reads
 * differently on the next render. Persistence needs nothing new either: `open`
 * and `pinned` are already persisted, and together they reconstruct the flyout
 * state exactly.
 *
 * Storing a third state would have meant three states that can disagree
 * (open/pinned/flying-out), a reconciliation rule for every pair, and a
 * migration for the persisted layout. The derivation cannot disagree with
 * itself.
 *
 * It also makes the pin mean what the phase is for. Today the pin means "exempt
 * from auto-collapse"; here `pinned` IS the docked/transient axis, and the
 * existing exemption falls out of it rather than competing with it.
 *
 * WHAT THIS BUYS FOR FREE — no code in this file, and none needed in the group:
 *
 *  - `single` policy: `setOpen` already closes every unpinned sibling on open.
 *    Under auto-hide "unpinned" means "is a flyout", so opening a flyout closes
 *    the other FLYOUTS and leaves docked columns alone. That is exactly the
 *    rule this phase wants (see the answer to Q5 in the handoff) and it is the
 *    existing code path, untouched.
 *  - `collapseAll` (closes unpinned, spares pinned) becomes "dismiss every
 *    flyout, keep every docked column".
 *  - `expandAll` under `multi` opens flyouts, not columns — which is the
 *    non-destructive reading of it.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHAT IS REUSED RATHER THAN REBUILT
 *
 * Placement, viewport clamping, outside-click dismiss, Escape dismiss and the
 * top-layer shell all come from `@cujuju/solidjs-anchored-popover`, which is
 * already a playground dependency. Nothing in this file computes a rect. See
 * the handoff for the point-by-point fit assessment.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * SCOPE — auto-hide applies to BOTH orientations. One rule, one axis rotated.
 *
 * The invariant that matters is that THE ACTIVATOR SURVIVES THE DISMISSAL, so
 * there is always a way back. Both orientations satisfy it, by different means:
 *
 *   horizontal — the activator is a rail button in a permanent strip that no
 *                overlay covers. The flyout emerges from the rail's outer edge,
 *                over the columns.
 *   vertical   — the activator is the panel's own header bar, which stays in
 *                flow. The flyout is anchored BELOW it (`bottom-start`), so it
 *                covers the content and the sibling panels beneath — never the
 *                bar it came from. Dismissing it returns the bar to a collapsed
 *                panel, which is a visible change of state, not a no-op.
 *
 * This file previously declared vertical out of scope on the reasoning that "an
 * overlay anchored to a full-width header would cover its own siblings". Covering
 * siblings is what an overlay IS — the horizontal one covers the columns, which
 * is the entire proposition. The claim that would have justified the exclusion is
 * that it covers its own ACTIVATOR, and a bottom-anchored flyout does not: it
 * opens away from the bar, exactly as the horizontal one opens away from the
 * rail. The exclusion was wrong as stated and is removed.
 *
 * What genuinely differs between the two is the CROSS-AXIS size, and only that:
 * a horizontal flyout is as wide as its own panel (so pinning does not resize
 * it), while a vertical flyout is as wide as its CONTENT — floored at the width
 * of the section it came from. A vertical panel has no private width to preserve,
 * so there is nothing to inherit except the dock's own narrowness, and inheriting
 * that is what made a flyout clip the very content it exists to show. See
 * `flyoutCrossAxis`, which owns the rule and states it in full.
 */
```

Editor’s note: The phase handoff containing the Q5 fit assessment is not available in this repository.


## § src/autoHide.tsx:100

*Delay before a hovered rail button opens its flyout, ms.*

HEAD `src/autoHide.tsx:100` — 131 words. Attached to: `export const FLYOUT_HOVER_ENTER_DELAY_MS = 350;`

```text
/**
 * Delay before a hovered rail button opens its flyout, ms.
 *
 * The rail is a stack of buttons the pointer must travel ALONG to reach any
 * particular one, so every intervening button is hovered in passing. The delay
 * has to exceed that incidental dwell or the traverse leaves a wake of opening
 * overlays.
 *
 * Estimate behind the value (called out as an estimate — not measured here): a
 * rail button is ~28-40px tall, and a deliberate pointer traverse runs at
 * roughly 400-800 px/s, so an intervening button is under the pointer for
 * ~35-100ms. 350ms clears the slow end of that by ~3.5x, while staying well
 * under the ~1s mark where a delay starts reading as "the app is stuck" rather
 * than "I have not committed yet". Tune against real input, not against this
 * arithmetic.
 */
```


## § src/autoHide.tsx:118

*Grace period after the pointer leaves the rail button or the flyout, before*

HEAD `src/autoHide.tsx:118` — 156 words. Attached to: `export const FLYOUT_HOVER_LEAVE_GRACE_MS = 260;`

```text
/**
 * Grace period after the pointer leaves the rail button or the flyout, before
 * the flyout dismisses, ms.
 *
 * Two jobs. First, the pointer crossing the gap between the button and the
 * flyout is briefly over NEITHER — without a grace period the flyout would
 * dismiss in the act of being reached. Second, a pointer that overshoots the
 * flyout's edge by a few px on the way to a control inside it must not be
 * punished.
 *
 * Deliberately shorter than the enter delay: opening is the destructive,
 * uncommitted act (an overlay the user did not ask for), closing is the
 * recoverable one (hover again). Asymmetry favours the cheaper mistake.
 *
 * A "safe triangle" (tracking pointer trajectory toward the flyout) was
 * considered and rejected: the anchor gap here is the popover's 4px default, so
 * the corridor between button and flyout is a few pixels wide and effectively
 * unmissable. Trajectory tracking earns its complexity on wide submenu fans, not
 * on an adjacent panel.
 */
```


## § src/autoHide.tsx:154

*The flyout's CROSS-AXIS sizing, as three CSS values.*

HEAD `src/autoHide.tsx:154` — 320 words. Attached to: `export function flyoutCrossAxis(input: {`

```text
/**
 * The flyout's CROSS-AXIS sizing, as three CSS values.
 *
 * A pure function on purpose: this is the rule that decides whether a flyout can
 * clip its own content, and it is worth testing without needing layout — the
 * measurements come in as numbers, the decision goes out as strings.
 *
 * ── The rule ────────────────────────────────────────────────────────────────
 * A DOCKED section is as wide as the user's layout allows and may scroll. A
 * FLYOUT is an overlay with the whole window to spend, so it must never be the
 * reason content clips. The two orientations reach that differently because they
 * differ in whether a user-chosen width exists at all:
 *
 * horizontal — the panel's OWN width, used as an exact width. That number is a
 *   real choice (a column is as wide as the user dragged it), so a flyout is
 *   shown at it and promotion to a column does not resize anything. It also
 *   cannot overflow the viewport, being a width that already fits in the dock,
 *   so it needs no ceiling.
 *
 * vertical — the CONTENT's natural width (`max-content`), floored at the
 *   anchor's width and capped by `--acc-flyout-max-width`. A vertical panel has
 *   no private width — it spans the dock, and `sizeOf` on this axis is its HEIGHT
 *   — so there is no user choice to preserve, only the dock's own narrowness to
 *   avoid inheriting. Handing a flyout the group's width is what put a horizontal
 *   scrollbar under a 10-row symbol list in a narrow sidebar and clipped every
 *   P/L value in it.
 *
 * The FLOOR keeps a flyout from ever being narrower than the section it came out
 * of, which would read as the panel shrinking on open. The CEILING is left to the
 * stylesheet token rather than written here, so a consumer can restate it — and
 * so a pathological row scrolls horizontally INSIDE the flyout instead of
 * spanning the window. That last resort is deliberate: clipping data silently is
 * worse than a scrollbar, so the scrollbar is what a genuinely-too-wide row gets.
 */
```


## § src/autoHide.tsx:221

*The inherited CSS properties a Portal'd flyout must be told, because it cannot*

HEAD `src/autoHide.tsx:221` — 285 words. Attached to: `const INHERITED_TYPOGRAPHY = [`

```text
/**
 * The inherited CSS properties a Portal'd flyout must be told, because it cannot
 * inherit them.
 *
 * THE CLASS OF BUG THIS CLOSES. This control deliberately owns no typography:
 * `.acc-rail-btn`, `.acc-rail-overflow` and the header all declare `font:
 * inherit`, so a dock adopts whatever type scale its host page sets on an
 * ancestor. That contract holds for every docked column — they are real
 * descendants of the group — and silently breaks for a flyout, which is Portal'd
 * to `<body>` and therefore inherits from the document root instead. A host that
 * sets a 12px body scale on its panel container gets 12px columns and a 16px
 * flyout: the SAME panel renders at two physical sizes depending only on whether
 * it happens to be pinned. (Observed in StockApp's Risk Console, whose panel root
 * carries a `text-body` = 12px utility class; the symbol cards grew on hover.)
 *
 * The fix is at the portal boundary rather than per-property, because the bug is
 * not "font-size is wrong" — it is "inheritance stops at the Portal". Two other
 * instances were already patched one at a time before this list existed: the
 * per-panel `--acc-accent` (restated in `shellStyle`) and the group's density
 * (restated as `data-density` on the flyout host). Those are custom properties
 * and an attribute; these are the real inherited properties, which no `:root`
 * token restatement can reach.
 *
 * Scope is TYPOGRAPHY, deliberately, and not "every inherited property":
 * `color`, `cursor` and `visibility` are also inherited, but the flyout sets its
 * own `color` from `--acc-text` (a token, so it already crosses the portal) and
 * copying the rest would import state the surface is meant to define for itself.
 * Anything a host needs beyond this list is a token restatement at `:root`, the
 * same escape hatch the colour palette already uses.
 */
```


## § src/autoHide.tsx:260

*Read the typography the group resolves to, as inline style for the flyout.*

HEAD `src/autoHide.tsx:260` — 107 words. Attached to: `function inheritedTypographyOf(groupEl: Element | null | undefined): Record<string, string> {`

```text
/**
 * Read the typography the group resolves to, as inline style for the flyout.
 *
 * The LONGHANDS rather than the `font` shorthand: `getComputedStyle().font`
 * serializes to an empty string whenever the longhands cannot be losslessly
 * expressed as one shorthand (which is most real pages, and every page whose
 * `line-height` came from a separate declaration), so the shorthand reads as
 * "no typography" exactly when there is some. `letter-spacing` is outside the
 * shorthand entirely and would be dropped by it in all cases.
 *
 * Returns nothing when the group is not reachable — a flyout with the document's
 * typography is the status quo, and inventing values would be worse than
 * inheriting the wrong ones.
 */
```


## § src/autoHide.tsx:287

*Class on the AnchoredPopover SHELL (the element carrying `popover`). A MARKER*

HEAD `src/autoHide.tsx:287` — 88 words. Attached to: `const FLYOUT_SHELL_CLASS = 'acc-flyout-shell';`

```text
/**
 * Class on the AnchoredPopover SHELL (the element carrying `popover`). A MARKER
 * ONLY: it exists so the dismiss-suppression predicate can tell our flyouts
 * apart from every other popover on the page, and `autoHide.css` deliberately
 * defines NO rule for it.
 *
 * That is a hard constraint, not an omission. The primitive documents a cascade
 * trap: the UA hides a closed popover with
 * `[popover]:not(:popover-open) { display: none }`, which only wins because no
 * author class competes at equal specificity. A `display`/`visibility` rule on
 * `shellClass` would beat it and leave closed flyouts painted on screen.
 */
```
