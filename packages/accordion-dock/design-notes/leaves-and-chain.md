# Leaves and chain traversal

[Design notes index](../DESIGN_NOTES.md)

## § src/AccordionLeaf.tsx:25

*CONTROLLED visibility. A leaf has no activator of its own, so its open state is*

HEAD `src/AccordionLeaf.tsx:25` — 69 words. Attached to: `open: boolean;`

```text
/**
   * CONTROLLED visibility. A leaf has no activator of its own, so its open state is
   * always the consumer's: it is the answer to a selection made in the columns
   * before it ("a file is selected → show the detail pane"), never a thing the user
   * toggles directly.
   *
   * A chained leaf (see `parentId`) is open only when BOTH this prop and its
   * parent say so — the prop is necessary, not sufficient.
   */
```


## § src/AccordionLeaf.tsx:36

*The panel or leaf this one hangs off, making it a link in a CHAIN rather than*

HEAD `src/AccordionLeaf.tsx:36` — 94 words. Attached to: `parentId?: string;`

```text
/**
   * The panel or leaf this one hangs off, making it a link in a CHAIN rather than
   * a lone detail pane: `file → symbol → reference`.
   *
   * Naming a LEAF is the chained case and is what orders the columns. Naming a
   * PANEL is also legal and useful — "this detail pane belongs to the folder
   * column" — and gets the same cascade, because the only thing this prop asserts
   * is a dependency: when the parent is not open, neither is this.
   *
   * Omit it and the leaf behaves exactly as it always has: a terminal pane
   * depending on nothing.
   */
```


## § src/AccordionLeaf.tsx:74

*A terminal detail pane at the end of the dock.*

HEAD `src/AccordionLeaf.tsx:74` — 239 words. Attached to: `export function AccordionLeaf(props: AccordionLeafProps): JSX.Element {`

```text
/**
 * A terminal detail pane at the end of the dock.
 *
 * This is the piece that turns the accordion into a MILLER-COLUMN browser: each
 * panel is a folder whose selection opens the next column, and the leaf is the file
 * at the end of the chain — a detail view, not another folder. It differs from a
 * panel in exactly four ways, all of which follow from "it has no activator":
 *
 *   1. No rail button and no clickable header (nothing to activate).
 *   2. Not reorderable — it is terminal by definition, so it is kept out of the
 *      user order entirely rather than being draggable into the middle.
 *   3. Exempt from `single`-policy auto-collapse. The leaf is the RESULT of the
 *      selection the user just made; collapsing it on the next click would destroy
 *      the thing that click produced.
 *   4. Controlled `open` — see the prop.
 *
 * It IS a first-class member for sizing: it resizes with a splitter and persists its
 * width like any column.
 *
 * TERMINAL IS NOT THE SAME AS LAST. A leaf may name a `parentId` and so become a
 * WAYPOINT in a chain — `file → symbol → reference` — while keeping every one of
 * the four properties above. Nothing in that list says "there is only one of me";
 * it says "I have no activator", and a chained leaf has no activator either. What
 * chaining adds is a dependency, and the two consequences below both fall out of
 * it rather than being separate features.
 */
```


## § src/AccordionLeaf.tsx:126

*The leaf is open only when the consumer says so AND its parent is open.*

HEAD `src/AccordionLeaf.tsx:126` — 198 words. Attached to: `const effectiveOpen = (): boolean => props.open && parentOpen();`

```text
/**
   * The leaf is open only when the consumer says so AND its parent is open.
   *
   * This is the CASCADE, and putting it here — in one derived accessor that gates
   * the render, the size and the group's open list together — is the whole answer
   * to "who enforces it". The alternative was to leave it to the consumer, which
   * fails for a structural reason rather than a diligence one: the consumer would
   * have to remember, at every place that can close a parent (the parent's ×, a
   * breadcrumb truncation, a selection change three columns upstream, a
   * `collapseAll`), to also clear every descendant's state. Every one of those
   * sites is a chance to produce the exact artefact this must never show — a
   * "references" column describing a symbol whose file is no longer open. A pane
   * that reads as current while describing something closed is not a cosmetic bug;
   * it is the UI asserting something false.
   *
   * Deriving it instead means there is no site to forget. The child cannot outlive
   * the parent because "open" is defined as "my parent is open and I was asked to
   * be", and depth is free: B hides when A closes, which hides C, and so on down.
   */
```


## § src/AccordionLeaf.tsx:207

*Mirror the EFFECTIVE open state into the group's open list, which drives*

HEAD `src/AccordionLeaf.tsx:207` — 86 words. Attached to: `createEffect(() => {`

```text
/**
   * Mirror the EFFECTIVE open state into the group's open list, which drives
   * ordering, sizing and the splitter's neighbour lookup.
   *
   * `effectiveOpen()` and not `props.open`: the render gate below uses the same
   * accessor, and the two must not be able to disagree. A group that believes a
   * leaf is open while `<Show>` is not painting it leaves a column with a broken
   * flex `order` and a splitter that resizes against a pane nobody can see — the
   * same desync that stops the breadcrumb from closing a leaf through `setOpen`.
   */
```


## § src/AccordionLeaf.tsx:224

*Tell the consumer when the cascade fired, so the selection that opened this*

HEAD `src/AccordionLeaf.tsx:224` — 128 words. Attached to: `createEffect(`

```text
/**
   * Tell the consumer when the cascade fired, so the selection that opened this
   * leaf gets cleared.
   *
   * Reuses `onClose` rather than adding a second callback, because the two cases
   * ask for exactly the same thing: "the state behind this pane is no longer
   * valid, drop it." Without this the cascade would still LOOK right — the pane is
   * already hidden by `effectiveOpen` — but the consumer's signal would still hold
   * the old selection, and reopening the parent would resurrect a stale child.
   *
   * `defer` skips the mount pass: a leaf whose parent has not registered yet must
   * not read that as a close and fire on the consumer before anything happened.
   * `props.open` is read untracked so this fires on the PARENT's edge only, not
   * every time the consumer toggles the leaf itself.
   */
```


## § src/AccordionLeaf.tsx:264

*A closed leaf UNMOUNTS, unlike a panel, which stays mounted and hidden.*

HEAD `src/AccordionLeaf.tsx:264` — 148 words. Attached to: `return (`

```text
/*
   * A closed leaf UNMOUNTS, unlike a panel, which stays mounted and hidden.
   *
   * The asymmetry is deliberate and worth stating, because the panel's rule is
   * documented as a feature ("a scroll position, a text selection or an in-flight
   * edit inside a panel survives the user looking at a sibling") and a reader could
   * reasonably expect it here.
   *
   * A leaf is the RESULT of a selection made upstream — the references for a
   * symbol, the detail for a row. When it closes, the selection behind it is gone
   * (that is what `requestClose` and the cascade mean), so there is no state worth
   * preserving: restoring the scroll position of a pane describing a file the user
   * has navigated away from would be restoring a view of something that no longer
   * applies. Keeping it mounted would also keep whatever it renders alive —
   * subscriptions, timers, a fetch — for content nothing points at any more.
   */
```


## § src/leafChain.ts:4

*The parent→child structure of a LEAF CHAIN: file → symbol → reference.*

HEAD `src/leafChain.ts:4` — 319 words. Attached to: `/**`

```text
/**
 * The parent→child structure of a LEAF CHAIN: file → symbol → reference.
 *
 * A leaf is still terminal in every way that matters to the rail (no button, not
 * reorderable, exempt from auto-collapse). What it gains here is the ability to be
 * a WAYPOINT: selecting something inside leaf A opens leaf B to its side, and both
 * stay leaves. That needs exactly one fact the group does not already hold —
 * "whose child is this?" — and this file is where that fact lives.
 *
 * WHY A SEPARATE REGISTRY RATHER THAN A `PanelMeta.parentId` FIELD
 *
 * `PanelMeta` is the honest long-term home: `parentId` is registration metadata,
 * exactly like `isLeaf`. It is not here because of a design argument, it is here
 * because `context.ts` and `AccordionGroup.tsx` are being edited concurrently by
 * another author, and widening a shared interface across that boundary is how two
 * correct changes produce one broken merge. The migration is mechanical and is
 * written up in this phase's handoff — nothing below depends on the registry
 * being a WeakMap rather than a field.
 *
 * WHY THE ORDER CANNOT COME FROM THE OPEN LIST
 *
 * Today `visualOpenIds` appends leaves in open-list order, which happens to be
 * chain order in the common case — a child can only be opened by a selection made
 * in its parent, so the parent got there first. "Happens to be" is the problem.
 * That coincidence holds only while a set of invariants nobody enforces all hold
 * at once: every close cascades, JSX declaration order matches chain order, and a
 * persisted open list round-trips unmodified. Break any one — reopen a parent
 * while a child is still open and the list reads `[child, parent]` — and the
 * columns silently paint backwards. Worse, `visualOpenIds` also feeds
 * `neighborOpenId` (which column a splitter resizes against) and the breadcrumb
 * path, so a wrong order is not merely cosmetic.
 *
 * A declared parent cannot drift. It is derived from a prop the author wrote, so
 * the order is a fact rather than a consequence.
 */
```

Editor’s note: The referenced phase handoff about registry lifetime is not available in this repository.


## § src/leafChain.ts:69

*Walk `id`'s ancestors, nearest first, stopping at the first repeat.*

HEAD `src/leafChain.ts:69` — 69 words. Attached to: `function walkAncestors(`

```text
/**
 * Walk `id`'s ancestors, nearest first, stopping at the first repeat.
 *
 * The visited set is the ONLY termination guarantee this file needs, and it is
 * why there is no depth cap anywhere in the chain implementation: a malformed
 * `parentId` (a typo producing A→B→A) is bounded structurally rather than by a
 * number someone picked. See the handoff note on depth for why a numeric cap
 * would be strictly worse than none.
 */
```


## § src/leafChain.ts:118

*Depth-first preorder over the open leaves, roots first.*

HEAD `src/leafChain.ts:118` — 124 words. Attached to: `const orderOpen = (openLeafIds: readonly string[]): string[] => {`

```text
/**
   * Depth-first preorder over the open leaves, roots first.
   *
   * Preorder rather than a depth sort, because a depth sort interleaves
   * independent chains: two chains X0→X1 and Y0 would paint X0, Y0, X1, splitting
   * X's columns around Y's. Preorder keeps every chain CONTIGUOUS, which is what
   * "paints in chain order" has to mean once more than one chain can be open.
   *
   * A leaf is a ROOT here when its declared parent is not itself an open leaf.
   * That deliberately covers three cases with one test: no parent declared, a
   * parent that is a PANEL rather than a leaf (a legitimate and useful link — see
   * `AccordionLeafProps.parentId`), and a parent that is closed or unregistered.
   * All three mean the same thing for layout: nothing open precedes this leaf.
   */
```


## § src/leafChain.ts:190

*The group's chain, for a leaf to write its link into.*

HEAD `src/leafChain.ts:190` — 143 words. Attached to: `export function leafChainFor(group: AccordionGroupApi): LeafChain {`

```text
/**
 * The group's chain, for a leaf to write its link into.
 *
 * Falls back to a private, unshared chain when the group has not been wired yet,
 * rather than throwing. The reasoning is about failure SHAPE: cascade-close and
 * the render gate are computed from props and `isOpen`, so they are correct with
 * or without the registry. Only the leaf ORDER degrades — back to exactly the
 * open-list order the control shipped with. Throwing would take a working
 * single-leaf dock down over a feature it does not use; the old behaviour plus a
 * warning is the proportionate failure.
 *
 * The warning is deferred to the first actual `link()` rather than raised here,
 * because "unwired" only MATTERS once something is chained. Every existing dock
 * calls this function for leaves that declare no parent, and warning those would
 * train the reader to ignore the message that does mean something.
 */
```
