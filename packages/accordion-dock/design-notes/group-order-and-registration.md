# Group open limits, ordering and registration

[Design notes index](../DESIGN_NOTES.md)

## § src/AccordionGroup.tsx:517

*Enforce `maxOpen` by evicting least-recently-opened panels.*

HEAD `src/AccordionGroup.tsx:517` — 139 words. Attached to: `const evictForCap = (next: readonly string[], justOpened?: string): readonly string[] => {`

```text
/**
   * Enforce `maxOpen` by evicting least-recently-opened panels.
   *
   * `openList` is insertion-ordered, so its FRONT is the least recently opened —
   * that is the whole reason open membership is stored as an ordered array now that
   * the on-screen sequence comes from `order` instead. Eviction skips pinned panels
   * and leaves: the pin's entire job in this control is to survive bulk operations,
   * and a leaf is the result of a selection rather than a panel competing for space.
   *
   * If every open panel is exempt the cap simply does not bind — refusing to open the
   * new panel would be a worse failure than briefly exceeding a soft limit, because
   * the user's click would appear to do nothing.
   *
   * `justOpened` is optional because the bulk writers (`expandAll`, `setLayout`)
   * have no such panel: nothing there was "just asked for", so nothing is exempt
   * and eviction is plain least-recently-opened.
   */
```


## § src/AccordionGroup.tsx:553

*A LEAF is controlled — see `PanelMeta.requestClose`. Editing the open list*

HEAD `src/AccordionGroup.tsx:553` — 66 words. Attached to: `const requestClose = metaOf(id)?.requestClose;`

```text
/*
       * A LEAF is controlled — see `PanelMeta.requestClose`. Editing the open list
       * here would leave the leaf painting (its own `<Show>` still reads
       * `props.open`) while the group believed it closed: a pane on screen with a
       * broken flex `order` and a splitter that cannot find its neighbour.
       *
       * So the group asks, and the leaf's own effect reports back through
       * `setLeafOpen` once its owner has actually flipped the prop.
       */
```


## § src/AccordionGroup.tsx:664

*Reorder driven by dragging a COLUMN (its title bar) rather than a rail button.*

HEAD `src/AccordionGroup.tsx:664` — 98 words. Attached to: `const draggableColumnIds = (): string[] => visualOpenIds().filter((id) => !isLeaf(id));`

```text
/**
   * Reorder driven by dragging a COLUMN (its title bar) rather than a rail button.
   *
   * A second primitive instance rather than a second mode on the first, because the
   * two drags disagree on both inputs: the rail drags every registered panel along
   * the Y axis, while columns drag only the OPEN ones along X. Trying to serve both
   * from one instance would mean swapping its `ids` and `axis` mid-gesture.
   *
   * The result still lands in the one shared `order`, so dragging a column moves its
   * rail button — the coupling is not extra work here, it is the absence of work.
   */
```


## § src/AccordionGroup.tsx:677

*Apply a move made in the OPEN subsequence back onto the full order.*

HEAD `src/AccordionGroup.tsx:677` — 69 words. Attached to: `const moveOpenTo = (fromIndex: number, toIndex: number): void => {`

```text
/**
   * Apply a move made in the OPEN subsequence back onto the full order.
   *
   * Closed panels keep their absolute slots: they are not visible on screen, so a
   * drag between two columns carries no information about where a closed panel
   * should end up, and silently relocating one would surprise the user the next time
   * they opened it. Only the open ids are permuted, into the same positions they
   * already occupied.
   */
```


## § src/AccordionGroup.tsx:699

*The static region is ordered by PIN order, so a drag that only wrote the*

HEAD `src/AccordionGroup.tsx:699` — 71 words. Attached to: `if (railDivider()) {`

```text
/*
     * The static region is ordered by PIN order, so a drag that only wrote the
     * panel order above would commit and paint nothing — for a pinned column the
     * partition re-sorts over it. Pin order is the STORAGE for that sequence, so
     * the drag writes there too. Unconditional: a drag among unpinned columns
     * leaves the pinned ids' relative order untouched, so this is a no-op there
     * rather than a case to detect.
     */
```


## § src/AccordionGroup.tsx:735

*The panels the rail is actually serving.*

HEAD `src/AccordionGroup.tsx:735` — 74 words. Attached to: `const railServedIds = createMemo<readonly string[]>(() =>`

```text
/**
   * The panels the rail is actually serving.
   *
   * Under the divider an OPEN PINNED panel has no button — its column is its
   * presence — so it is filtered out here rather than hidden in the button's own
   * render. That distinction matters: the overflow measurement divides the rail's
   * extent among the buttons it is given, and a hidden-but-counted button would
   * reserve space for something that never paints, pushing a real button into the
   * `⋯` menu for no reason.
   */
```


## § src/AccordionGroup.tsx:817

*Collapse a column but REMEMBER that it docks — the column title bar's own*

HEAD `src/AccordionGroup.tsx:817` — 61 words. Attached to: `collapseKeepPin: (id) => setOpen(id, false),`

```text
/**
     * Collapse a column but REMEMBER that it docks — the column title bar's own
     * activator. Deliberately NOT the same path as the × beside it: that one is
     * close-and-FORGET (see `closeAndUnpin`), and the only difference between
     * them is whether `pinned` survives. Two names, because a future reader who
     * folds them into one handler silently destroys the distinction the whole
     * open×pinned model rests on.
     */
```


## § src/AccordionGroup.tsx:897

*FOUR COMMITS, no raw setters.*

HEAD `src/AccordionGroup.tsx:897` — 99 words. Attached to: `commitOrder([...layout.order]);`

```text
/*
       * FOUR COMMITS, no raw setters.
       *
       * This used to write `setPinnedSet` and `setSizesRaw` directly and then
       * hand-fire the callbacks it remembered — which was `onChange`,
       * `onOrderChange` and `onSizeChange`, but never `onPinChange`. A restore
       * silently changed which panels were pinned, so a consumer mirroring that
       * state went stale until the user happened to toggle a pin by hand.
       *
       * Going through the same writers every other path uses removes the
       * remembering. Each one persists and notifies, so a restore is reported
       * exactly like the equivalent sequence of user actions — including the cap,
       * which a stored layout can violate and which `commitOpen` now enforces.
       */
```


## § src/AccordionGroup.tsx:936

*Two panels sharing an id silently became ONE registration: the second*

HEAD `src/AccordionGroup.tsx:936` — 101 words. Attached to: `// eslint-disable-next-line no-console -- see above`

```text
/*
         * Two panels sharing an id silently became ONE registration: the second
         * lost its chrome (the rail renders the first one's title and count), both
         * toggled together because open state is keyed by id, and whichever
         * unmounted first unregistered the pair. Every symptom of that reads as a
         * bug in the dock rather than as a duplicated string in the caller's JSX.
         *
         * Reported rather than thrown: the group's other panels are unaffected and
         * still work, so taking the whole dock down would turn a chrome bug into an
         * outage. `id` is documented as unique among siblings; this is that
         * document made noisy.
         */
```


## § src/AccordionGroup.tsx:984

*No manual element purge here. Every element reference is filled through a*

HEAD `src/AccordionGroup.tsx:984` — 149 words. Attached to: `if (wasLeaf && openList().includes(id)) {`

```text
// No manual element purge here. Every element reference is filled through a
      // slot and emptied by that slot's own cleanup when the element unmounts, so
      // deleting them again on unregister would be a second, unguarded clear —
      // exactly the one `slotRef` documents as deleting a live replacement.
      // The ORDER entry deliberately survives: a panel that unmounts and remounts
      // (a route change, a `<Show>`) must come back where the user put it, not at
      // the end of the rail.
      //
      // A LEAF's open state does NOT survive, and the asymmetry is the point. A
      // panel's open state is the group's own — remembering it across a remount is
      // the same courtesy as remembering its position. A leaf's is a mirror of a
      // prop the consumer owns, so a stale entry is not a memory, it is a claim
      // about a component that no longer exists; it kept `isOpen` true forever and
      // was persisted.
```


## § src/AccordionGroup.tsx:1111

*Publish the chain against the finished api object, which is the only handle a*

HEAD `src/AccordionGroup.tsx:1111` — 70 words. Attached to: `bindLeafChain(api, leafChain);`

```text
/**
   * Publish the chain against the finished api object, which is the only handle a
   * leaf and its group both hold. Until this call every `<AccordionLeaf parentId>`
   * resolved to `leafChainFor`'s private fallback: the edges were recorded into a
   * chain nobody read, so the console warning fired and chained leaves painted in
   * open order. `visualOpenIds` already sorts through `leafChain.orderOpen`, so
   * this line is what makes that sort see any edges at all.
   */
```


## § src/AccordionGroup.tsx:1186

*NAME MUST MATCH `rail.css`, which selects `data-overflow-mode`.*

HEAD `src/AccordionGroup.tsx:1186` — 68 words. Attached to: `data-overflow-mode={overflowStrategy()}`

```text
/* NAME MUST MATCH `rail.css`, which selects `data-overflow-mode`.
               This emitted `data-overflow` — one character of disagreement between
               the two authors — so every overflow-strategy rule was inert: the
               `menu` strategy never got its `overflow-y: hidden`, and `pan` never
               got `scrollbar-width: none`, the webkit scrollbar suppression or the
               end fades. The rail's base `overflow-y: auto` therefore stood in both
               strategies, which is precisely the scrollbar-in-a-40px-strip that the
               overflow work existed to remove. */
```


## § src/AccordionGroup.tsx:1256

*The id is CAPTURED, not read through `props` on each call.*

HEAD `src/AccordionGroup.tsx:1256` — 71 words. Attached to: `const panelId = props.meta.id;`

```text
/**
   * The id is CAPTURED, not read through `props` on each call.
   *
   * `trackedRef`'s cleanup runs during disposal, and this component is rendered
   * inside a `<Show when={meta()}>` — so by then `props.meta` is `undefined` and
   * `props.meta.id` throws, taking every later cleanup in the owner tree with it.
   * The id is fixed for this button's lifetime (the `<For>` keys on it), so there
   * is nothing to gain by re-reading it and a teardown to lose.
   */
```
