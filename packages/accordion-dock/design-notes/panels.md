# Panel rendering and activators

[Design notes index](../DESIGN_NOTES.md)

## § src/AccordionPanel.tsx:62

*This panel absorbs the group's leftover extent in `fill` mode.*

HEAD `src/AccordionPanel.tsx:62` — 143 words. Attached to: `grow?: boolean;`

```text
/**
   * This panel absorbs the group's leftover extent in `fill` mode.
   *
   * `fill` divides the group's whole extent, but every explicitly-sized member is
   * fixed, so something has to take what is left or the group paints a dead strip.
   * With no declaration anywhere that job falls to the TRAILING member, which is
   * safe (it has no splitter handle of its own, so growing it overrides nothing the
   * user dragged) but is not necessarily right — only you know which of your
   * panels can actually use the room.
   *
   * Declare it on the panel whose content is unbounded. Declare it on SEVERAL and
   * they share the surplus equally, each starting from its own size and scrolling
   * past its share — the right shape when two sections both hold content of
   * unpredictable length. The declared size (`defaultSize`, a drag, a persisted
   * layout) becomes the flex BASIS rather than being discarded.
   */
```


## § src/AccordionPanel.tsx:79

*This panel is never taller (or wider) than its own content.*

HEAD `src/AccordionPanel.tsx:79` — 143 words. Attached to: `shrinkToContent?: boolean;`

```text
/**
   * This panel is never taller (or wider) than its own content.
   *
   * Its size becomes a CEILING rather than an extent: shorter content means a
   * shorter panel, and content past the ceiling scrolls inside it. Whatever the
   * group has left over stays empty — which is the point, for a nav sidebar whose
   * sections should look like the lists they hold rather than being stretched to
   * fill a column.
   *
   * Pair it with NO `defaultSize`. A ceiling measured from the content is one the
   * content is already touching, so a `'content'` seed would freeze the panel at
   * whatever it held when it first opened; leave it unsized and let a splitter drag
   * set the ceiling deliberately. Note that dragging one of these LARGER than its
   * content shows nothing until the content grows into the new ceiling — see
   * `columnFlex`.
   *
   * Overrides `grow`, which asks for the opposite thing.
   */
```


## § src/AccordionPanel.tsx:169

*The drag ITEM is the whole panel; the header (or column title bar) is only the*

HEAD `src/AccordionPanel.tsx:169` — 103 words. Attached to: `const dragItem = (): Record<string, unknown> =>`

```text
/**
   * The drag ITEM is the whole panel; the header (or column title bar) is only the
   * HANDLE.
   *
   * These were the same element at first — the primitive's `itemProps` bundles the
   * ref and the pointerdown together, so spreading it on the header registered the
   * HEADER as the thing being dragged. The reorder engine then measured header
   * rects and translated a lone 26px bar over a layout that never moved, which in
   * `fill` mode (where a panel's height is flex-derived, not content-derived) looked
   * like nothing was happening at all. Splitting them means the engine measures and
   * moves the panels — the things the user is actually rearranging.
   */
```


## § src/AccordionPanel.tsx:201

*Mount precedence: a popup WINDOW outranks a flyout overlay outranks the panel's*

HEAD `src/AccordionPanel.tsx:201` — 61 words. Attached to: `const contentMount = (): HTMLElement | undefined =>`

```text
/**
   * Mount precedence: a popup WINDOW outranks a flyout overlay outranks the panel's
   * own column.
   *
   * The order is not arbitrary. Torn-off is the most explicit state the user can
   * put a panel in — they moved it to another window — so nothing in this document
   * may claim the content back while that holds. A flyout is transient by
   * definition and yields to it.
   */
```


## § src/AccordionPanel.tsx:305

*The docked shell of a flying-out panel. It stays MOUNTED — it owns the*

HEAD `src/AccordionPanel.tsx:305` — 97 words. Attached to: `data-flyout={flyoutDataAttr(group.isFlyout(props.id))}`

```text
/* The docked shell of a flying-out panel. It stays MOUNTED — it owns the
         refs the group measures and the identity the reorder list tracks — but
         `autoHide.css` takes it out of the column layout, because a flyout is an
         overlay and the columns must not reflow to make room for it.

         Writing this was missed when auto-hide was wired, and the CSS silently
         never fired: the column kept its slot, kept painting its title bar, and
         the flyout floated over it — so the bar covered the flyout's first row
         and pinning appeared to change nothing about the layout. */
```


## § src/AccordionPanel.tsx:392

*THE TITLE BAR IS AN ACTIVATOR, not a label.*

HEAD `src/AccordionPanel.tsx:392` — 182 words. Attached to: `}`

```text
/*
            THE TITLE BAR IS AN ACTIVATOR, not a label.
            Clicking it COLLAPSES the column back to a rail button while the panel
            stays pinned — "put this away, it still docks" — which is the third
            control on a pinned column and the one that makes `pinned` mean "opens
            as a column" rather than "is open". The × beside it is the other half:
            same close, but it drops the pin too. Two paths, two names
            (`collapseKeepPin` / `closeAndUnpin`), deliberately NOT folded into one
            handler — the difference between them is the whole state model.

            A real <button> with `aria-expanded` / `aria-controls` and the SAME
            `createActivatorKeyDown` the vertical header and the rail button use.
            The third activator in this control, and now the third to share that
            helper rather than hand-rolling keyboard support.

            The DRAG HANDLE moves onto this button too, exactly as the vertical
            header does it: the panel is the drag ITEM and its activator is the
            HANDLE. `createReorderList` fires its own pointerdown gesture and the
            click only lands if the pointer never crossed the drag threshold, so a
            reorder cannot end in an accidental collapse.
          */
```


## § src/AccordionPanel.tsx:415

*Claims the activator slot ONLY when no rail button exists for this*

HEAD `src/AccordionPanel.tsx:415` — 93 words. Attached to: `ref={(el) => {`

```text
/* Claims the activator slot ONLY when no rail button exists for this
               panel. The slot is what a flyout anchors to, and the docked shell of
               a flying-out panel is `display:none` — so a column bar that
               registered unconditionally would hand the flyout a zero-rect anchor
               and place it in the corner. Under the divider the two are mutually
               exclusive by construction (a button appears exactly when the column
               does not), and this keeps that true rather than assuming it.

               The claim is made by the `colBarEl` effect; this ref only reports the element. */
```


## § src/AccordionPanel.tsx:483

*ONE Portal whose mount toggles — never a <Show> swapping an inline branch*

HEAD `src/AccordionPanel.tsx:483` — 126 words. Attached to: `}`

```text
/*
        ONE Portal whose mount toggles — never a <Show> swapping an inline branch
        for a portalled one.

        Portal caches its children memo and reads `mount` inside an effect, so
        changing the mount MOVES the existing nodes and keeps the reactive graph
        intact. Swapping branches would re-evaluate the children and destroy
        exactly the scroll position and in-flight edits that this panel's
        stay-mounted-while-collapsed rule exists to protect — the same mechanism
        the tear-off module documents for popup windows.

        That is why the docked case portals too, into an empty host div right here
        rather than rendering directly: it makes docked and flying-out the SAME
        code path with a different mount, so promoting a flyout to a column cannot
        remount anything. A plain `mount={undefined}` would not do — Portal
        defaults to document.body.
      */
```


## § src/AccordionPanel.tsx:503

*The role follows the ACTIVATOR, because the two orientations are two*

HEAD `src/AccordionPanel.tsx:503` — 68 words. Attached to: `role={horizontal() ? 'tabpanel' : 'region'}`

```text
/*
         * The role follows the ACTIVATOR, because the two orientations are two
         * different ARIA patterns wearing the same component.
         *
         * Horizontal puts every activator in one `role="tablist"` rail, so the
         * content each one reveals is a `tabpanel` — and the rail button now names
         * it with `aria-controls`. Vertical is a disclosure: a header button with
         * `aria-expanded` revealing a `region`. Calling both a `region` left the
         * rail's tabs controlling nothing at all.
         */
```


## § src/AccordionPanel.tsx:514

*Referenced only when the labelling element EXISTS.*

HEAD `src/AccordionPanel.tsx:514` — 63 words. Attached to: `aria-labelledby={!horizontal() || open() ? headerId : undefined}`

```text
/*
         * Referenced only when the labelling element EXISTS.
         *
         * In horizontal, `headerId` sits on the column title bar, which renders
         * only while the panel is open — so a closed panel pointed
         * `aria-labelledby` at an id that was not in the document. A dangling
         * reference is not a harmless one: it leaves the region with no accessible
         * name at all, which is worse than the fallback.
         */
```


## § src/icons.tsx:12

*── The pin, and why it is TWO glyphs rather than one rotated ───────────────*

HEAD `src/icons.tsx:12` — 206 words. Attached to: `/** Lucide `pin` — the PINNED state. */`

```text
/*
 * ── The pin, and why it is TWO glyphs rather than one rotated ───────────────
 *
 * Path data is Lucide's `pin` and `pin-off` (lucide-solid v1.24.0, ISC —
 * https://lucide.dev), inlined verbatim rather than imported: this package ships
 * dependency-free chrome, and pulling an icon set in for two glyphs would put a
 * dependency in every consumer's tree for 6 path strings.
 *
 * The previous glyph was hand-plotted and did not read as a pushpin at 13px. It
 * expressed "unpinned" by CSS-rotating itself 45°, which was a reasonable trick
 * for a shape with no unpinned variant, and is the wrong one here for two
 * reasons: Lucide's pin has a straight vertical shaft (`M12 17v5`) whose whole
 * legibility comes from being vertical, so rotating it reads as an icon knocked
 * askew rather than as a state; and Lucide already ships the negated glyph, where
 * the slash is its established idiom for "not this". Two glyphs also make the
 * state legible while the control is at rest, which a rotation only manages if
 * you know what the un-rotated one looks like.
 *
 * Kept at Lucide's own geometry — 24 viewBox, `stroke-width: 2`, round caps and
 * joins — because that is what makes it look like the rest of the icon set at
 * any size; the dock scales it with `--acc-pin-size`.
 */
```
