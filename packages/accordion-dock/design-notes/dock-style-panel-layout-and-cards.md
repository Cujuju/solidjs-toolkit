# Dock panel layout and card appearance

[Design notes index](../DESIGN_NOTES.md)

## § src/styles.css:609

*STAYS PHYSICAL. The handle belongs on the edge that faces the NEXT column, and*

HEAD `src/styles.css:609` — 67 words. Attached to: `.acc-group[data-orientation='horizontal'][data-rail-side='left'] .acc-splitter {`

```text
/* STAYS PHYSICAL. The handle belongs on the edge that faces the NEXT column, and
   which edge that is comes from `data-rail-side` — a physical dock choice that
   RTL does not flip. `inset-inline-end` would move the handle to the left edge in
   RTL while the column it resizes stayed put, so the user would be dragging the
   boundary they can see with the handle for the boundary they cannot. */
```


## § src/styles.css:671

*Column separators sit on each column's RAIL-FACING side, and the column hard*

HEAD `src/styles.css:671` — 62 words. Attached to: `/* STAYS PHYSICAL, for the same reason as the rail's own border: "rail-facing" is`

```text
/* Column separators sit on each column's RAIL-FACING side, and the column hard
   against the rail drops its own — otherwise it doubles up with the rail's edge.
   `:first-of-type` cannot express "first column": the rail is also a div and comes
   first in the DOM, and visual order comes from flex `order` anyway, which no
   selector can read. Hence `data-col-first`, set by the panel. */
```


## § src/styles.css:738

*...and the hover this rule would otherwise EAT. `.acc-header-row:hover` is*

HEAD `src/styles.css:738` — 63 words. Attached to: `.acc-panel[data-open='false'] > .acc-header-row:hover {`

```text
/* ...and the hover this rule would otherwise EAT. `.acc-header-row:hover` is
   (0,2,0); the closed rule above is (0,3,0) and outranks it, which would leave
   the dock's primary click target — a collapsed header — with no hover feedback
   at all. Restated at (0,4,0) rather than by loosening the closed selector,
   because the specificity is load-bearing: it is what makes the closed tone
   beat the base one. */
```


## § src/styles.css:795

*RTL: a COLLAPSED disclosure chevron points at the edge the content will unfold*

HEAD `src/styles.css:795` — 105 words. Attached to: `.acc-chevron:dir(rtl) {`

```text
/* RTL: a COLLAPSED disclosure chevron points at the edge the content will unfold
   from, which is the reading start — right in RTL, so the glyph must mirror. No
   logical property can express this (SVG geometry has no direction awareness) and
   a second glyph would be two things to keep in sync, so it is a mirror of the one
   glyph — the same "one glyph, rotated" reasoning the icon itself is built on.
   Deliberately lower specificity than the open rule above, which replaces the
   transform outright: a chevron rotated to point DOWN is symmetric about the
   vertical axis, so mirroring it would be a no-op anyway. */
```


## § src/styles.css:884

*EVERYTHING PINNED: the rail is serving no panels, so it takes no space. A*

HEAD `src/styles.css:884` — 75 words. Attached to: `.acc-rail[data-rail-empty='true'] {`

```text
/* EVERYTHING PINNED: the rail is serving no panels, so it takes no space. A
   40px strip between the last static column and the leaf, with nothing in it and
   nothing that can be put in it, is a dead strip — and the divider's whole claim
   is that the rail marks a boundary that MEANS something. Width, padding and
   border all go; `overflow: hidden` keeps the collapse from being undone by a
   stray child's intrinsic width. */
```


## § src/styles.css:913

*The column title bar's activator — the control that collapses a docked column*

HEAD `src/styles.css:913` — 83 words. Attached to: `.acc-col-activator {`

```text
/* The column title bar's activator — the control that collapses a docked column
   back to a rail button while it stays pinned.

   Transparent and unpadded so the bar looks exactly as it did when it was a label:
   the affordance is the pointer and the focus ring, not a second button face
   inside a bar that is already chrome. It takes the free space so the whole span
   left of the pin is the hit area, which is what makes it findable at all. */
```


## § src/styles.css:1024

*`.acc-flyout-host` is listed here because it IS a panel's content box — just o*

HEAD `src/styles.css:1024` — 136 words. Attached to: `.acc-content,`

```text
/* `.acc-flyout-host` is listed here because it IS a panel's content box — just one
   that lives in a Portal'd overlay instead of in a column. When auto-hide moves a
   panel's subtree into a flyout, the `.acc-content` div stays behind in the docked
   shell, so a rule scoped to that class alone leaves the flyout with no padding and
   no scroll: text flush against the border, and any content taller than the dock
   clipped by `.acc-flyout`'s `overflow: hidden` with no way to reach it.

   Widened here rather than restated in `autoHide.css` on purpose. Two copies of
   "what a content box looks like" is exactly the duplication that lets the docked
   and flying-out renderings drift apart, and they must be indistinguishable — the
   whole promise of pinning a flyout is that the content does not change, only where
   it lives. */
```


## § src/styles.css:1050

*Fill mode: the content box must be a flex parent so a nested group (or any*

HEAD `src/styles.css:1050` — 91 words. Attached to: `.acc-group[data-mode='fill'] .acc-content:not([hidden]) {`

```text
/* Fill mode: the content box must be a flex parent so a nested group (or any
   flex:1 child) can claim the panel's remaining space.

   The `:not([hidden])` is LOAD-BEARING, not decoration. A collapsed panel carries
   the `hidden` attribute, whose UA `display: none` is the weakest rule in the
   cascade — any author `display` beats it. This selector is (0,3,0) and a bare
   `.acc-content[hidden]` is (0,2,0), so without the guard a fill-mode panel went on
   painting its content after being collapsed. Every rule below that sets `display`
   on `.acc-content` must carry the same guard. */
```


## § src/styles.css:1297

*── Appearance: cards ────────────────────────────────────────────────────────*

HEAD `src/styles.css:1297` — 110 words. Attached to: `.acc-group[data-appearance='cards'] {`

```text
/* ── Appearance: cards ────────────────────────────────────────────────────────
   PURELY CHROME. Nothing below changes what the dock DOES — open, pin, reorder,
   size and flyout all behave identically; only what is drawn changes. Every rule
   is keyed on `[data-appearance='cards']`, so the default `flush` rendering is
   untouched by construction rather than by care.

   The flush look is ONE frame with panels divided by hairlines inside it. Cards
   inverts that: the frame moves onto each panel and the group stops drawing one,
   with a gap doing the dividing that separators did. Both orientations get it —
   vertical stacks the cards, horizontal sets them side by side — because the gap
   is applied along the group's main axis and needs no per-axis rule. */
```


## § src/styles.css:1335

*── Separator suppression ───────────────────────────────────────────────────*

HEAD `src/styles.css:1335` — 64 words. Attached to: `.acc-group[data-appearance='cards'][data-orientation='vertical'] > .acc-panel + .acc-panel {`

```text
/* ── Separator suppression ───────────────────────────────────────────────────
   The flush rules below divide panels INSIDE a shared frame; in cards the gap
   already does that, and these would either double a card's own border or, in
   the `data-col-first` case, strip the borders off the card hard against the
   rail. Restated at matching-or-higher specificity rather than by reordering,
   so this does not silently depend on where in the file it sits. */
```


## § src/styles.css:1368

*── The rail stays FLUSH, and is not a card ─────────────────────────────────*

HEAD `src/styles.css:1368` — 158 words. Attached to: `.acc-group[data-appearance='cards'][data-rail-side='left'] > .acc-rail,`

```text
/* ── The rail stays FLUSH, and is not a card ─────────────────────────────────
   Deliberate, and the one part of this with no obvious answer.

   A card frame says "I am a peer of the other cards". The rail is not: it never
   opens or closes, holds no content, cannot be pinned or reordered, and under the
   divider model it is the BOUNDARY between the static and dynamic regions — a
   boundary drawn as one of the things it separates is a category error. It is
   also ~32px wide, so a frame around it would be very nearly all border.

   So it keeps its flush strip against the group's edge. It still gets the gap
   (the group's `gap` applies to every child), which reads correctly: an edge
   fixture with the cards floating beside it at the same rhythm they float from
   each other. Its inner border goes, because that border's whole job was to
   divide it from columns it now has a gap from. */
```


## § src/styles.css:1388

*── Splitters land in the GAP ───────────────────────────────────────────────*

HEAD `src/styles.css:1388` — 69 words. Attached to: `.acc-group[data-appearance='cards'][data-orientation='horizontal'][data-rail-side='left']`

```text
/* ── Splitters land in the GAP ───────────────────────────────────────────────
   Flush centres the handle on the panel's trailing EDGE, which is where the
   divide visibly is when panels touch. With cards the divide the user sees is the
   middle of the gap, half a gap further out — so the handle moves with it. Miss
   this and the grab target sits on the card's border while the user aims at the
   space between the cards. */
```


## § src/styles.css:1408

*FLYOUTS ARE UNCHANGED, and that is the point: `.acc-flyout` already draws a*

HEAD `src/styles.css:1408` — 63 words. Attached to: ``

```text
/* FLYOUTS ARE UNCHANGED, and that is the point: `.acc-flyout` already draws a
   bordered, shadowed surface, and under cards its ELEVATION is what says it is
   floating above the docked cards rather than being one of them. Matching a
   flyout's border to the cards' would take the only cue that distinguishes
   transient from docked and hand it to the thing it distinguishes them from. */
```
