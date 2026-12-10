# Rail panning and pointer gestures

[Design notes index](../DESIGN_NOTES.md)

## § src/gesture.ts:1

*Two pointer-gesture helpers the RAIL PAN owns.*

> **Retired.** `src/gesture.ts` is deleted. The rail pan and the splitter now run on
> `trackPointerDrag` from `@cujuju/solidjs-hooks`, the one drag lifecycle every toolkit
> gesture shares (it also ends a drag whose release the window never saw). The record
> below is kept for history.

HEAD `src/gesture.ts:1` — 172 words. Attached to: `/**`

```text
/**
 * Two pointer-gesture helpers the RAIL PAN owns.
 *
 * ── Why these are here and not imported ─────────────────────────────────────
 * They arrived as part of a vendored copy of `@cujuju/solid-reorder-list`, which
 * this package now depends on for real (see `AccordionGroup`). The reorder
 * primitive itself came back as the dependency; these two did NOT, because they
 * are not part of that library's public surface — its `index.ts` exports only
 * `createReorderList`, `createReorderGrid`, `DEFAULT_SKIP_SELECTOR` and their
 * types, and its `exports` map admits no subpath, so `.../src/shared` cannot be
 * deep-imported past it.
 *
 * So the choice was: reach around a package's declared API, or own the twenty
 * lines. Owning them is the smaller lie. They are consumed by `railPan.ts` — the
 * dock's OWN pan gesture, which is not a reorder and would need this behaviour
 * even if the reorder library did not exist.
 *
 * NOT a fork, and nothing here tracks upstream: if the library ever exports them,
 * delete this file and import them. Until then this is dock code.
 *
 * Original implementation © the `@cujuju/solid-reorder-list` author (same author
 * as this package), reused here with the same intent.
 */
```


## § src/railPan.ts:6

*Drag-to-pan for the rail, coexisting with drag-to-reorder.*

HEAD `src/railPan.ts:6` — 180 words. Attached to: `/** Secondary/middle pointer button, per the UI Events `button` enumeration. */`

```text
/**
 * Drag-to-pan for the rail, coexisting with drag-to-reorder.
 *
 * THE COLLISION, AND HOW IT IS RESOLVED
 *
 * `createReorderList` already owns the bare left-button drag on a rail button.
 * Reorder is available always; panning only means anything once the rail
 * overflows. The always-available gesture therefore keeps the unmodified drag,
 * and pan takes the modified ones. (Team-lead call, recorded here so the next
 * reader does not relitigate it from the code.)
 *
 * Three entry points, and each is unambiguous for a different reason:
 *
 *   1. MIDDLE-BUTTON drag, anywhere in the rail. Costs nothing to allow, because
 *      `createReorderList` returns early on `e.button !== 0` — it never sees a
 *      middle-button press, so there is no contention to arbitrate.
 *   2. SPACE-held + left drag, anywhere in the rail. This one genuinely collides,
 *      and is resolved in the capture phase — see `onPointerDownCapture`.
 *   3. Bare left drag on rail BACKGROUND (not on a button). No reorder gesture
 *      exists there — `itemProps` are attached per-button — so the unmodified
 *      drag is free.
 *
 * Everything about click and reorder suppression reuses the vendored primitive's
 * own helpers rather than reimplementing them, so the two gestures cannot drift
 * apart in feel.
 */
```


## § src/railPan.ts:38

*Movement before a press becomes a pan, in px.*

HEAD `src/railPan.ts:38` — 72 words. Attached to: `const PAN_ACTIVATE_DISTANCE_PX = 5;`

```text
/**
 * Movement before a press becomes a pan, in px.
 *
 * Mirrors `createReorderList`'s `activateDistance` default (5). It is duplicated
 * rather than imported because the vendored file exposes it only as an inline
 * `?? 5` default — but the VALUE must match, or the two gestures would have
 * different dead zones and a user would feel one as looser than the other on the
 * same strip of chrome. If the vendored default ever changes, this follows it.
 */
```


## § src/railPan.ts:85

*Space is the modifier AND the activation key for a focused button, which is a*

HEAD `src/railPan.ts:85` — 106 words. Attached to: `const focusInsideRail = (): boolean => {`

```text
/**
   * Space is the modifier AND the activation key for a focused button, which is a
   * real conflict rather than a theoretical one: a keyboard user on a rail button
   * presses Space to open the panel.
   *
   * It is resolved by narrowing when Space is claimed, not by choosing a winner.
   * Space arms a pan only when the POINTER is over the rail (so the user is in a
   * mouse gesture), the rail actually scrolls (so panning means something), and
   * focus is NOT inside the rail (so no button is waiting for that keypress).
   * Outside that intersection Space keeps every default it has — page scroll,
   * button activation — untouched.
   */
```


## § src/railPan.ts:167

*CAPTURE-PHASE stopPropagation is what keeps a pan from becoming a reorder.*

HEAD `src/railPan.ts:167` — 93 words. Attached to: `e.stopPropagation();`

```text
/**
     * CAPTURE-PHASE stopPropagation is what keeps a pan from becoming a reorder.
     *
     * The reorder primitive listens on the BUTTON, in the bubble phase. Capture
     * runs root→target, so stopping here means the event never reaches the
     * button's handler and no reorder is ever armed — as opposed to letting both
     * start and trying to cancel one afterwards, which is how a gesture ends up
     * committing a reorder it visibly abandoned. Note this is reached only when
     * `wantsPan` is true; an unmodified press on a button falls through
     * untouched, so reorder keeps its gesture exactly as before.
     */
```
