# Resize engine

[Design notes index](../DESIGN_NOTES.md)

## § src/resize.ts:4

*Splitter drag engine.*

HEAD `src/resize.ts:4` — 264 words. Attached to: `/**`

```text
/**
 * Splitter drag engine.
 *
 * The model is deliberately CONSERVATIVE: a drag moves the boundary between exactly
 * two adjacent open panels, adding to one and taking the same amount from the other.
 * The group's total extent never changes, so a resize cannot make the dock overflow
 * its container or leave a gap — the two failure modes of the naive "just set this
 * panel's width" approach.
 *
 * Sizes are seeded from the DOM at gesture start rather than tracked continuously:
 * before the first drag every panel is sized by the mode (`fill` splits evenly,
 * `natural` uses a token width), and those computed sizes are exactly what the user
 * sees and expects to start dragging FROM.
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * PREVIEW vs COMMIT — a gesture is ONE decision, not sixty.
 *
 * A pointermove is not a decision the user made; releasing the pointer is. The
 * engine therefore writes intermediate sizes through `previewSizes` (signal only)
 * and the settled one through `commitSizes` (persisted, and reported to the
 * consumer). Everything the user sees during a drag comes from the preview, so the
 * feel is identical.
 *
 * It used to call one setter for both, which meant a `JSON.stringify` plus a
 * synchronous `localStorage.setItem` on EVERY pointermove — a write per frame for
 * the whole gesture, of which exactly one was worth keeping — and one
 * `onSizeChange` per frame for a consumer that almost certainly wanted the result.
 * The intermediate values are not merely wasteful to store, they are wrong to
 * store: a drag interrupted by a crash would persist whatever pixel the pointer
 * happened to be over, and a consumer mirroring the callback would record sixty
 * layout revisions for one adjustment.
 */
```


## § src/resize.ts:44

*How far PAST a panel's minimum the pointer must travel before the drag is read as*

HEAD `src/resize.ts:44` — 81 words. Attached to: `const COLLAPSE_OVERDRAG_PX = 40;`

```text
/**
 * How far PAST a panel's minimum the pointer must travel before the drag is read as
 * "collapse this" rather than "make it as small as allowed".
 *
 * It has to be a deliberate overshoot, not a hair past the floor: a panel already
 * clamped at its minimum sits under a pointer that is still moving, so a 1px trigger
 * would collapse panels every time someone dragged firmly to the edge. Wide enough
 * to require intent, short enough to discover by accident once.
 */
```


## § src/resize.ts:59

*How much one arrow keypress moves the boundary, px.*

HEAD `src/resize.ts:59` — 85 words. Attached to: `const KEYBOARD_STEP_PX = 8;`

```text
/**
 * How much one arrow keypress moves the boundary, px.
 *
 * The keyboard equivalent of a drag has to answer a question the pointer never
 * asks: how far is "a bit"? 8px is deliberately fine rather than convenient — a
 * splitter is a precision control, and a user who wants to travel a long way holds
 * the key (autorepeat makes that fast) or uses the coarse step below. Erring coarse
 * would make fine adjustment impossible; erring fine only makes the long adjustment
 * slower, which is the cheaper mistake.
 */
```


## § src/resize.ts:76

*The flex declaration for ONE open member, given its explicit size (if any).*

HEAD `src/resize.ts:76` — 813 words. Attached to: `export function columnFlex(opts: {`

```text
/**
 * The flex declaration for ONE open member, given its explicit size (if any).
 *
 * ONE definition for both `<AccordionPanel>` and `<AccordionLeaf>`: the leaf is a
 * first-class member for sizing, so two copies of this rule would be two places to
 * forget the surplus case below — which is exactly how the dead gap got shipped.
 *
 * ── The surplus has to go somewhere ─────────────────────────────────────────
 * `fill` mode means "the dock has this extent and divides ALL of it". An explicit
 * size (from a splitter drag, a `defaultSize`, or a persisted layout) turns a
 * member into `flex: 0 0 Npx`, and once EVERY open member is explicitly sized
 * nothing is left to absorb the remainder — the group paints a dead strip at its
 * trailing edge and the mode has quietly stopped meaning what it says.
 *
 * ── Who absorbs it: DECLARED first, trailing by default ─────────────────────
 * Which member *should* take the surplus is a question about the CONTENT, and only
 * the CONSUMER can answer it. Resist the temptation to infer it from a member's
 * role — "the list grows, the detail pane is bounded" is the obvious-sounding rule
 * and it is wrong. A detail pane is not reliably short: a symbol's strategies run
 * one card per expiration and every card carries its legs, so the pane is often
 * the TALLER of the two. Neither kind of member is dependably bounded, which is
 * exactly why this is a declaration (`grow`) and not a heuristic.
 *
 * The DEFAULT, when nobody declares, stays the trailing member. That was once
 * justified as the rule rather than a fallback, on the grounds that the trailing
 * member is the one whose size the user cannot drag directly — splitters sit on a
 * member's edge FACING THE NEXT one, so the last has no handle of its own and any
 * size it carries is a leftover of resizing its neighbours, never a size the user
 * asked for. That reasoning is still true, and it is still why trailing is a SAFE
 * default. It is not a reason to think trailing is the RIGHT recipient: it was
 * chosen for a horizontal dock where the trailing column was the surface — the
 * thing that wanted all the room — and the same rule rotated into a vertical
 * sidebar hands the surplus to the detail pane, which is precisely the member that
 * cannot use it.
 *
 * TWO OR MORE DECLARED GROWERS SHARE the remainder. Each keeps its own size as its
 * basis and they take equal `flex-grow`, so the SURPLUS is split evenly between
 * them while their starting sizes stay different — not a 50/50 split of the group.
 * This is a first-class configuration, not a tolerated mistake: when two sections
 * both hold content of unpredictable length, "share what is left and let each
 * scroll past its share" is the honest answer, and picking a winner would starve
 * whichever one the consumer did not name.
 *
 * The stored px stays as the flex BASIS rather than being discarded, so a growing
 * member still starts from its remembered size when the group is too small to
 * grant the remainder, and shrinks from there like any other.
 *
 * ── `shrinkToContent`: the stored size as a CEILING, not an extent ───────────
 * The two behaviours above both answer "how do we spend space the members do not
 * individually want". A member can instead declare that it never wants more room
 * than its content occupies — a list that is exactly as tall as its rows, and no
 * taller, with the sidebar's leftover space simply left empty.
 *
 * That reading needs no new sizing machinery, because CSS already has it: a
 * content basis (`flex: 0 1 auto`) with the stored size applied as a `max-*`. The
 * member is then its content when short, its stored size when long, and scrolls
 * internally past that — which is the whole rule in one declaration rather than a
 * mode with branches. `flex-shrink` stays 1 so several such members still divide a
 * group too small for all of them instead of overflowing it.
 *
 * The stored size becoming a CEILING has a consequence worth stating: dragging the
 * splitter to make such a member BIGGER than its content does nothing visible,
 * because the content is still where the box ends. The drag is not lost — it has
 * raised the ceiling, and the extra room appears the moment the content reaches
 * it. Dragging SMALLER is immediate, since that is the ceiling biting.
 *
 * It follows that seeding one of these from `defaultSize: 'content'` is
 * self-defeating: a ceiling measured from the content is a ceiling the content is
 * already touching, so the member could never grow again and would be frozen at
 * whatever it happened to hold when it first opened. Leave such a member unsized
 * and let the ceiling come from a deliberate drag.
 *
 * `shrinkToContent` and `grow` are contradictory — one never exceeds its content,
 * the other exists to exceed it — so `shrinkToContent` wins and the declaration is
 * ignored rather than producing a member that both does and does not absorb.
 */
```


## § src/resize.ts:185

*No explicit size. Normally the stylesheet's mode rules size this member and*

HEAD `src/resize.ts:185` — 75 words. Attached to: `if (opts.fill && opts.groupHasDeclaredGrower && !opts.declaresGrow) {`

```text
/* No explicit size. Normally the stylesheet's mode rules size this member and
       an inline `flex` here would out-specify them for no gain — but `fill`'s
       stylesheet rule is `flex: 1 1 0`, i.e. "grow", which would let an unsized
       NON-grower compete with the declared one for the surplus. So a group with a
       declared grower pins its other members to their content size; without one,
       nothing is emitted and behaviour is exactly what it always was. */
```


## § src/resize.ts:237

*Move the boundary on `id`'s trailing edge by `steps` — the KEYBOARD path.*

HEAD `src/resize.ts:237` — 111 words. Attached to: `nudge: (id: string, steps: number, coarse: boolean) => void;`

```text
/**
   * Move the boundary on `id`'s trailing edge by `steps` — the KEYBOARD path.
   *
   * Not an accessibility afterthought bolted beside the drag: it redistributes
   * through the same clamped arithmetic, so the floors, the mirrored axis and the
   * "the pair always sums to the same total" invariant hold identically. A second
   * implementation of that arithmetic is how the two paths come to disagree about
   * what a minimum means.
   *
   * `steps` is signed the way a pointer would move. Collapse is deliberately NOT
   * reachable this way: overdrag is a gesture with a distance, and a keypress has
   * none, so a key can clamp at the minimum but never close a panel out from under
   * the user.
   */
```


## § src/resize.ts:266

*Teardown for the drag currently in flight, or null.*

HEAD `src/resize.ts:266` — 63 words. Attached to: `let endActiveDrag: (() => void) | null = null;`

```text
/**
   * Teardown for the drag currently in flight, or null.
   *
   * Held at this level so the owning component's disposal can run it. Without that,
   * a group unmounted mid-drag (a route change while the pointer is down, an HMR
   * boundary) leaves `pointermove` and `pointerup` bound to `window` forever, each
   * closing over a dead reactive graph — and every subsequent move writes sizes
   * into a disposed signal.
   */
```


## § src/resize.ts:348

*Applied from the first pixel — there is deliberately no activation*

HEAD `src/resize.ts:348` — 127 words. Attached to: `const raw = (now - startPointer) * host.direction();`

```text
/*
       * Applied from the first pixel — there is deliberately no activation
       * threshold.
       *
       * There used to be a constant for one, set to 0, guarded by
       * `Math.abs(raw) < 0` (never true) and commented as matching the reorder
       * primitive's activation distance. It matched nothing and did nothing. A
       * dead constant claiming to encode a decision is worse than no constant:
       * the next reader either trusts a threshold that is not there, or "fixes"
       * the value and silently changes behaviour nothing tested.
       *
       * The threshold is genuinely not wanted here. It exists in a reorder drag
       * to tell a click from a drag on an element that does BOTH. A splitter is a
       * dedicated handle with no click action, so a press that moves 2px means
       * "move the boundary 2px" and nothing else.
       */
```
