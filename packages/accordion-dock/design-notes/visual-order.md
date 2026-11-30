# Visual order and rail partitioning

[Design notes index](../DESIGN_NOTES.md)

## § src/visualOrder.ts:1

*The two rules that decide WHICH panels are where, and which survive a bulk*

HEAD `src/visualOrder.ts:1` — 176 words. Attached to: `/** The predicates a rule needs about one panel. Passed in rather than read off a`

```text
/**
 * The two rules that decide WHICH panels are where, and which survive a bulk
 * close. Both were previously inline expressions inside `AccordionGroup`, which
 * meant every other consumer had to re-derive them:
 *
 *   - the visual order had 2 implementations (the group, and the test stub);
 *   - the bulk-close exemption had 3 (the group's `collapseAll`, `panelMenu`'s
 *     `bulkClosableIds` holding the inverse, and the stub).
 *
 * A duplicated rule is not a tidiness problem here, it is a correctness one, and
 * `panelMenu` said so out loud before this file existed: its copy "only PREDICTS"
 * what `collapseAll` will do, and it uses that prediction to grey out a menu row.
 * A prediction that drifts is a row that disables when the action would have
 * worked, or offers an action that does nothing.
 *
 * So the rules live here, as PURE FUNCTIONS over plain data. Nothing in this file
 * reads a signal, touches the DOM, or knows what Solid is — which is what lets the
 * group, the menu and a hand-built test stub all call the same code instead of
 * agreeing to behave the same way.
 */
```


## § src/visualOrder.ts:39

*Sort the open LEAF ids into chain order (`file → symbol → reference`).*

HEAD `src/visualOrder.ts:39` — 69 words. Attached to: `orderLeaves?: (openLeafIds: readonly string[]) => readonly string[];`

```text
/**
   * Sort the open LEAF ids into chain order (`file → symbol → reference`).
   *
   * Optional, and identity by default, because a dock with no chained leaves —
   * which is every dock that never sets `parentId` — needs no chain at all. When
   * a chain IS present this is `LeafChain.orderOpen`, and passing it here is the
   * whole reason chained leaves paint in declaration order rather than in
   * whatever order the user happened to open them.
   */
```


## § src/visualOrder.ts:51

*Open panels in the sequence they are PAINTED — the order a splitter walks to*

HEAD `src/visualOrder.ts:51` — 211 words. Attached to: `export function orderVisualOpen(input: VisualOrderInput): readonly string[] {`

```text
/**
 * Open panels in the sequence they are PAINTED — the order a splitter walks to
 * find its neighbour, the breadcrumb reads, and the flex `order` follows.
 *
 * The sequence is: non-leaf panels in user order, then leaves in chain order.
 *
 * Leaves last because a terminal detail pane is terminal; a leaf that sorted into
 * the middle would put a file's detail view between two folders. Non-leaves in
 * USER order rather than open order because there is exactly one order in this
 * control and both the rail and the columns render from it — that is what makes
 * dragging either representation move the other.
 *
 * FLYING-OUT PANELS ARE EXCLUDED, and that is the definition doing its job rather
 * than a special case bolted onto it: an auto-hide flyout is an overlay the
 * columns deliberately do not reflow around, so it is not IN the painted
 * sequence. Including it was a real defect with three symptoms, all of which
 * traced back to this one rule — a splitter got handed a neighbour with no box
 * (the drag seeded a start size of 0 and jumped by the min-size clamp), a flex
 * `order` slot was spent on something that is not a flex item, and the
 * first-column marker landed on the flyout instead of the column against the
 * rail.
 */
```


## § src/visualOrder.ts:84

*THE RAIL AS A DIVIDER between a static and a dynamic region.*

HEAD `src/visualOrder.ts:84` — 304 words. Attached to: `export interface RailPartitionInput {`

```text
/**
 * THE RAIL AS A DIVIDER between a static and a dynamic region.
 *
 * ── The state model this implements ─────────────────────────────────────────
 * `pinned` does NOT mean "is open". It means "opens as a docked COLUMN rather
 * than as a flyout". Open/closed is an independent axis, which gives four states
 * and a home for each:
 *
 *   open + pinned    → a docked column, sitting BEHIND the rail (static region).
 *                      No rail button: the column IS the panel's presence, and a
 *                      button that only ever re-reveals something already on
 *                      screen is a control with nothing to do.
 *   closed + pinned  → a rail button that reopens AS A COLUMN. This is the state
 *                      the column title bar's own activator produces, and the
 *                      reason `pinned` had to stop meaning "open": collapsing a
 *                      docked column must not throw away the fact that it docks.
 *   open + unpinned  → a flyout overlaying the dynamic region.
 *   closed + unpinned→ a rail button that reopens as a flyout.
 *
 * So: A RAIL BUTTON IS SHOWN WHENEVER THE PANEL IS CLOSED, and hidden only when
 * it is open AND pinned. Nothing can be stranded, in any combination.
 *
 * ── Why the static region comes first, and in PIN order ─────────────────────
 * Pinning is the user saying "this one stays put". The pinned columns therefore
 * take the group's leading edge, the rail slides to sit immediately after them,
 * and everything still dynamic — the flyouts, which overlay from the rail
 * onwards, and the leaf — lives past it. The rail stops being chrome bolted to
 * one edge and becomes the boundary between what is frozen and what moves.
 *
 * PIN order, not panel order: the sequence records the order the user froze
 * things in, so a newly pinned column appears at the end of the static run
 * instead of jumping into the middle of a layout the user just arranged. Re-
 * pinning an already-pinned panel moves it to the end for the same reason.
 */
```


## § src/visualOrder.ts:139

*Is this column hard against a boundary, so it must drop its own separator?*

HEAD `src/visualOrder.ts:139` — 101 words. Attached to: `isEdgeColumn: (id: string) => boolean;`

```text
/**
   * Is this column hard against a boundary, so it must drop its own separator?
   *
   * TWO columns qualify under the divider, not one: the leading STATIC column
   * (against the group's outer edge, where the rail used to be) and the first
   * DYNAMIC column (against the rail itself). Either would otherwise draw a
   * border a pixel away from an edge that already has one.
   *
   * With the divider off there is no static run, so this reduces to "the column
   * immediately after the rail" — exactly the single case the attribute meant
   * before, which is why the group needs no branch for the two layouts.
   */
```


## § src/visualOrder.ts:154

*Split the open panels either side of the rail and hand back every flex*

HEAD `src/visualOrder.ts:154` — 71 words. Attached to: `export function partitionAtRail(input: RailPartitionInput): RailPartition {`

```text
/**
 * Split the open panels either side of the rail and hand back every flex
 * `order` the layout needs.
 *
 * Orders start at 1, never 0: an element with no `order` sits at 0, and the
 * group deliberately lets consumers drop arbitrary children into it (a toolbar,
 * a status strip). Leaving slot 0 free is what keeps those children where they
 * were authored instead of silently promoting them ahead of the first column.
 */
```


## § src/visualOrder.ts:196

*Rewrite the pin order so it agrees with a sequence the user just dragged.*

HEAD `src/visualOrder.ts:196` — 225 words. Attached to: `export function repinToVisualOrder(input: {`

```text
/**
 * Rewrite the pin order so it agrees with a sequence the user just dragged.
 *
 * ── Why this function has to exist ──────────────────────────────────────────
 * Two systems were both claiming the painted sequence and one silently won. A
 * drag commits into the panel `order`, which `orderVisualOpen` honours — but
 * `partitionAtRail` then re-sorts the static region by PIN order, so for a pinned
 * column the drag committed and changed nothing on screen. In a dock where every
 * column is pinned (which is the point of pinning) that reads as drag-to-reorder
 * being dead, with no error and no clue.
 *
 * The resolution is not to drop pin order — the static sequence genuinely IS pin
 * order, that is what makes a newly frozen column land at the end of the frozen
 * run instead of jumping into the middle. It is that pin order is STORAGE for
 * that sequence, so the drag must write to it. The reorder decides the sequence;
 * the partition only decides where the rail splits it.
 *
 * Pinned-but-CLOSED panels keep their existing relative order at the end: they
 * are not on screen, so a drag between two visible columns carries no information
 * about where they belong — the same reasoning `moveOpenTo` already applies to
 * closed panels in the panel order.
 *
 * A drag that touches no pinned column returns an equivalent order, so callers
 * can apply this unconditionally rather than testing whether it was needed.
 */
```


## § src/visualOrder.ts:250

*Does this panel survive a BULK close (`collapseAll`, "Close All", "Close*

HEAD `src/visualOrder.ts:250` — 123 words. Attached to: `export function survivesBulkClose(id: string, p: PanelPredicates & {`

```text
/**
 * Does this panel survive a BULK close (`collapseAll`, "Close All", "Close
 * Others")?
 *
 * Two exemptions, and both are about the same distinction — a bulk close is
 * something that happens to a panel as a side effect of an action aimed
 * elsewhere, so it spares anything the user has said is not collateral:
 *
 *   - PINNED is the entire point of the pin in this control. The pin exempts a
 *     panel from AUTOMATIC collapse, which is what this is.
 *   - LEAVES are the RESULT of the selection the user just made. Sweeping them
 *     away would discard the thing their last click produced.
 *
 * Neither exemption applies to an EXPLICIT close — a panel's own ×, or a
 * breadcrumb truncation — which is why those paths call `setOpen` directly and
 * never consult this.
 */
```
