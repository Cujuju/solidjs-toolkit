# Group state and open membership

[Design notes index](../DESIGN_NOTES.md)

## § src/AccordionGroup.tsx:82

*The rail acts as the BOUNDARY between the pinned columns and everything*

HEAD `src/AccordionGroup.tsx:82` — 142 words. Attached to: `railDivider?: boolean;`

```text
/**
   * The rail acts as the BOUNDARY between the pinned columns and everything
   * still dynamic: pinned columns paint before it (in pin order), it slides to
   * sit after them, and flyouts overlay from there on. A pinned column shows no
   * rail button while it is open — the column is the panel's presence — and the
   * rail collapses to zero width once nothing is left dynamic.
   *
   * Defaults to whatever `autoHide` is, because this is the layout `autoHide`
   * already implies rather than a second feature layered on it: auto-hide's whole
   * proposition is that pinning FREEZES a panel into permanence, and a frozen
   * panel that still sits downstream of the rail, still carrying a button that
   * re-reveals something already on screen, is only half of that metaphor. Set it
   * to `false` for a group that wants the rail welded to one edge.
   *
   * `horizontal` only, like `autoHide` itself.
   */
```


## § src/AccordionGroup.tsx:103

*How long a hovered activator waits before its flyout opens, ms. Default*

HEAD `src/AccordionGroup.tsx:103` — 139 words. Attached to: `hoverOpenDelayMs?: number;`

```text
/**
   * How long a hovered activator waits before its flyout opens, ms. Default
   * `FLYOUT_HOVER_ENTER_DELAY_MS` (350).
   *
   * The default is sized for the horizontal RAIL, where the pointer must travel
   * ALONG a stack of buttons to reach any one of them and every button in
   * between is hovered in passing — the delay is what stops that traverse
   * leaving a wake of opening overlays. A dock whose activators are not on a
   * traverse path (a short vertical sidebar, a single button) is paying for a
   * hazard it does not have, and should set this far lower.
   *
   * Only the OPEN delay is exposed. The leave grace
   * (`FLYOUT_HOVER_LEAVE_GRACE_MS`) is not: it exists so the pointer crossing
   * the few-px gap between activator and flyout does not dismiss the thing it
   * is reaching for, which is a geometric fact of the popover offset rather
   * than a preference.
   */
```


## § src/AccordionGroup.tsx:148

*Hands the group's API to the consumer so `collapseAll()` / `expandAll()` and the*

HEAD `src/AccordionGroup.tsx:148` — 62 words. Attached to: `apiRef?: (api: AccordionGroupApi) => void;`

```text
/** Hands the group's API to the consumer so `collapseAll()` / `expandAll()` and the
   *  open set can be driven from OUTSIDE the group. `useAccordionGroup()` only works
   *  for descendants, and in `horizontal` orientation there is nowhere sensible to put
   *  a toolbar inside the group — it would land in the column strip. Named `apiRef`
   *  rather than `ref` so it cannot be mistaken for an element ref. */
```


## § src/AccordionGroup.tsx:191

*Read a persisted layout, or null.*

HEAD `src/AccordionGroup.tsx:191` — 173 words. Attached to: `function readPersisted(key: string | undefined): PersistedState | null {`

```text
/**
 * Read a persisted layout, or null.
 *
 * VERSION-GATED, exactly like `setLayout`. The two paths restore the same shape
 * into the same signals, and only one of them used to check that the shape was
 * the one it expected: `setLayout` refused a mismatched `version` outright — "a
 * half-restored dock is harder to diagnose than one that visibly fell back to
 * defaults" — while this function, which runs on EVERY page load, read whatever
 * was in storage field by field with no version check at all.
 *
 * So the guarded path was the rare one and the unguarded path was the constant
 * one. Bumping `ACCORDION_LAYOUT_VERSION` for a shape change would have protected
 * consumers who saved a workspace server-side and silently mis-restored everyone
 * who had simply used the dock before.
 *
 * A layout with no `version` at all is from before this gate existed, and is
 * rejected by the same comparison rather than by a special case — there is no
 * shape to migrate FROM on record, so "fall back to defaults" is the honest
 * answer and the one `setLayout` already gives.
 */
```


## § src/AccordionGroup.tsx:259

*Open MEMBERSHIP. Kept as an array rather than a Set only so persistence has a*

HEAD `src/AccordionGroup.tsx:259` — 102 words. Attached to: `const [openList, setOpenList] = createSignal<readonly string[]>(persisted?.open ?? []);`

```text
/**
   * Open MEMBERSHIP. Kept as an array rather than a Set only so persistence has a
   * stable serialisation; the on-screen sequence does NOT come from here.
   *
   * That sequence is `orderIds` — one order, rendered twice (rail + columns). It is
   * the reason dragging a rail button moves its column and dragging a column moves
   * its rail button: there is nothing to keep in sync, because there is only one
   * thing. An earlier draft made open-order the column order and left the rail on
   * declaration order, which meant the two representations disagreed the moment
   * anything was dragged — two orders is a bug surface, not a feature.
   */
```


## § src/AccordionGroup.tsx:281

*Activator elements, REACTIVELY.*

HEAD `src/AccordionGroup.tsx:281` — 67 words. Attached to: `const [headerEls, setHeaderEls] = createSignal<ReadonlyMap<string, HTMLElement>>(new Map());`

```text
/**
   * Activator elements, REACTIVELY.
   *
   * A plain Map was enough while these only served `moveFocus`, which reads them
   * inside an event handler long after mount. An anchored flyout reads one during
   * render — before the rail button's ref callback has fired — so a non-reactive
   * read returns undefined once and never corrects itself, leaving the popover
   * anchored to nothing. The signal is what lets the anchor re-resolve when the
   * ref lands.
   */
```


## § src/AccordionGroup.tsx:378

*Is this panel currently an auto-hide OVERLAY rather than a column?*

HEAD `src/AccordionGroup.tsx:378` — 115 words. Attached to: `let isFlyoutId: (id: string) => boolean = () => false;`

```text
/**
   * Is this panel currently an auto-hide OVERLAY rather than a column?
   *
   * Late-bound with a `false` default because `createAutoHide` needs the finished
   * `api` object, so it cannot exist yet at this point in the body — and
   * `visualOpenIds` below is an eagerly-evaluated memo, so a bare `let` read here
   * would hit the temporal dead zone on the group's very first render. The default
   * is the correct answer for every group that never turns auto-hide on, which is
   * also what this returns for the one frame before the assignment lands.
   *
   * It stays reactive through the wrapper: the assigned implementation reads
   * `enabled`/`orientation`/`isOpen`/`isPinned`, and this indirection does not
   * break that chain because the call happens inside the reader's tracking scope.
   */
```


## § src/AccordionGroup.tsx:394

*The group's leaf chain — `parentId` edges, published by each `<AccordionLeaf>`*

HEAD `src/AccordionGroup.tsx:394` — 82 words. Attached to: `const leafChain = createLeafChain();`

```text
/**
   * The group's leaf chain — `parentId` edges, published by each `<AccordionLeaf>`
   * and read back here to sort the open leaves.
   *
   * Created BEFORE `visualOpenIds` because that memo consumes it, and bound to the
   * api object further down (`bindLeafChain`) so the leaves can find it. Both
   * halves were missing until now: nothing called `bindLeafChain`, so every
   * chained leaf fell through to `leafChainFor`'s unshared fallback, warned once
   * on the console, and painted in open-list order — the exact ordering the chain
   * exists to stop being an accident.
   */
```


## § src/AccordionGroup.tsx:436

*The static/dynamic split and every flex `order` in the group.*

HEAD `src/AccordionGroup.tsx:436` — 69 words. Attached to: `const railPartition = createMemo(() =>`

```text
/**
   * The static/dynamic split and every flex `order` in the group.
   *
   * PIN ORDER comes from the pinned Set's own iteration order, which is insertion
   * order — and `togglePin` re-adds on repin, so a re-pinned panel moves to the
   * end of the static run exactly as the rule requires. That is also what the
   * persisted `pinned` array round-trips, so the static sequence survives a
   * reload rather than being rebuilt from panel order.
   */
```


## § src/AccordionGroup.tsx:455

*Open panels in the sequence they are painted — the order a splitter walks to*

HEAD `src/AccordionGroup.tsx:455` — 87 words. Attached to: `const visualOpenIds = createMemo<readonly string[]>(() => railPartition().sequence);`

```text
/**
   * Open panels in the sequence they are painted — the order a splitter walks to
   * find its neighbour, the breadcrumb reads, and the flex `order` follows.
   *
   * One sequence: splitters, `fill` trailing and resize pairing all read it.
   *
   * The RULE lives in `visualOrder.ts` and is documented there; naming the signals
   * its inputs come from is `userOrderOpenIds`' and `railPartition`'s job, and this
   * memo is only the read-through onto the partition they produce. Keeping the rule
   * out of here is what let the test stub stop carrying a copy of it.
   */
```


## § src/AccordionGroup.tsx:468

*THE writer for open membership. Every path that changes which panels are open*

HEAD `src/AccordionGroup.tsx:468` — 142 words. Attached to: `const commitOpen = (next: readonly string[], justOpened?: string): void => {`

```text
/**
   * THE writer for open membership. Every path that changes which panels are open
   * goes through here — `setOpen`, `expandAll`, `collapseAll`, `setLayout` — and
   * that is not a stylistic preference, it is where two invariants are enforced.
   *
   * The cap USED to be applied in `setOpen` only, so `expandAll` and `setLayout`
   * both sailed past it: a group with `maxOpen={2}` opened all six of its panels
   * if the consumer called `expandAll()`. A cap that three of four writers honour
   * is not a cap. Applying it here makes "more than `maxOpen` panels are open" a
   * state the group cannot represent, rather than one that four callsites have to
   * remember to avoid.
   *
   * `justOpened` names the panel that must survive eviction — the one the user
   * just asked for. Bulk paths pass nothing, and then the cap simply evicts the
   * least recently opened, which is the same rule with no exception.
   */
```


## § src/AccordionGroup.tsx:497

*THE writer for the pinned set, for the same reason `commitOpen` is the writer*

HEAD `src/AccordionGroup.tsx:497` — 79 words. Attached to: `const commitPinned = (next: ReadonlySet<string>): void => {`

```text
/**
   * THE writer for the pinned set, for the same reason `commitOpen` is the writer
   * for open membership.
   *
   * `setLayout` used to call `setPinnedSet` directly, so restoring a layout
   * changed which panels were pinned and told nobody: it fired `onChange` for
   * every panel it opened or closed, `onOrderChange`, and `onSizeChange` — and
   * silently skipped `onPinChange`. A consumer mirroring pin state went stale on
   * every restore, with the dock and the mirror disagreeing until the user
   * happened to toggle a pin by hand.
   */
```
