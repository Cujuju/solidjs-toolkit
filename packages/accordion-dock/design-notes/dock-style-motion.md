# Dock transition and reduced motion styles

[Design notes index](../DESIGN_NOTES.md)

## § src/styles.css:1086

*Everything below is gated on `data-animated="true"`, which defaults to false —*

HEAD `src/styles.css:1086` — 148 words. Attached to: `/* ── horizontal: a column grows out of the rail ──`

```text
/* Everything below is gated on `data-animated="true"`, which defaults to false —
   an un-opted-in group is byte-for-byte the layout it was before this section
   existed. Nothing here changes a resting geometry; each rule only supplies the
   OTHER end of a transition the control was already snapping between.

   The two orientations need two different mechanisms, and neither is a choice of
   taste — it follows from what the collapsed state IS in each:

     horizontal  a collapsed panel is `display: none` (its activator is the rail
                 button), so the open state can be given an interpolable
                 zero-width start via @starting-style and grown from the rail.
     vertical    a collapsed panel is still a visible header bar, so nothing may
                 start from zero; the CONTENT has to be wiped open instead, which
                 is the `grid-template-rows: 0fr -> 1fr` trick that
                 @cujuju/solidjs-collapsible already uses (see
                 packages/collapsible/src/styles.css — `max-height` cannot
                 interpolate to a content height, an `fr` track can). */
```


## § src/styles.css:1104

*── horizontal: a column grows out of the rail ──*

HEAD `src/styles.css:1104` — 66 words. Attached to: `.acc-group[data-animated='true'][data-orientation='horizontal'] > .acc-panel[data-open='true'] {`

```text
/* ── horizontal: a column grows out of the rail ──
   `flex-basis` carries it in `natural` (the column has a declared width) and
   `flex-grow` + `min-width` carry it in `fill` (the column has a share, not a
   width) — all three are numbers/lengths, so all three interpolate. One rule
   covers both modes because the property that is inert in a mode is identical at
   both ends there and so never animates. */
```


## § src/styles.css:1115

*Stops the content REFLOWING while the column is narrower than its content*

HEAD `src/styles.css:1115` — 102 words. Attached to: `overflow: clip;`

```text
/* Stops the content REFLOWING while the column is narrower than its content
     (the min-width floors below hold the inner layout still, which means the
     inner boxes are wider than the panel for the length of the animation and
     would otherwise spill over the neighbouring column).
     `clip` rather than `hidden` because `hidden` would make the panel a scroll
     container, and `overflow-clip-margin` is what keeps this from breaking the
     splitter: that handle is deliberately positioned half OUTSIDE the panel
     (`right: calc(-1 * var(--_acc-splitter-overhang))`), so the clip region is
     expanded by exactly that overhang. Without it, animating a column would silently halve its resize
     hit area. */
```


## § src/styles.css:1129

*The other end of the transition. A collapsed column is `display: none`, so it*

HEAD `src/styles.css:1129` — 75 words. Attached to: `@starting-style {`

```text
/* The other end of the transition. A collapsed column is `display: none`, so it
   has no before-change style to animate FROM — @starting-style is what supplies
   one for an element entering the box tree. It also fires on first paint, so a
   `defaultOpen` column animates in on mount, which is the same event from the
   user's point of view.
   Engines without @starting-style drop this at-rule and land on the final values
   immediately: no animation, no breakage. */
```


## § src/styles.css:1144

*The "do not reflow while growing" floor, applied to the panel's in-flow*

HEAD `src/styles.css:1144` — 168 words. Attached to: `.acc-group[data-animated='true'][data-orientation='horizontal'][data-mode='fill']`

```text
/* The "do not reflow while growing" floor, applied to the panel's in-flow
   children rather than to the panel (the panel must be free to be narrow — that
   IS the animation). Held still, the inner boxes keep one line-break layout for
   the whole travel and the clip above reveals it; unheld, they rewrap at every
   frame between zero and full width.

   `fill` ONLY. The floor has to be a value the column can never REST below, or a
   transient clip becomes a permanent one, and `fill` is the only mode that
   guarantees one: its panels carry `min-width: var(--acc-col-min-width)` in CSS,
   which a user-dragged inline `flex` cannot get under.
   `natural` has no such floor — its columns are draggable down to
   DEFAULT_MIN_SIZE_PX (60px in resize.ts), well below --acc-col-width — so a
   fixed inner min-width there would silently clip ~170px off every column the
   user narrowed, for as long as animation stayed enabled. It gets the clip and
   nothing else, which is the other mitigation and the cheap one to be right
   about. */
```


## § src/styles.css:1174

*CLOSING a column is deliberately NOT animated, and this is a correctness*

HEAD `src/styles.css:1174` — 94 words. Attached to: `/* ── vertical + natural: wipe the content open ──`

```text
/* CLOSING a column is deliberately NOT animated, and this is a correctness
   decision rather than an omission. A closed panel's `openIndex` is -1, so the
   inline style clamps its flex `order` to 1 — the head of the column strip. Keep
   a closing column in the box tree and it TELEPORTS to sit against the rail and
   then shrinks, which reads as a different panel closing. Letting it disappear
   under the existing `display: none` is the honest behaviour until the group can
   hold a last-known order (see the note at the end of this section). */
```


## § src/styles.css:1182

*── vertical + natural: wipe the content open ──*

HEAD `src/styles.css:1182` — 102 words. Attached to: `@supports (grid-template-rows: 0fr) {`

```text
/* ── vertical + natural: wipe the content open ──
   The panel becomes the grid container itself: row 1 is the header bar, row 2 is
   the content, and row 2 is what travels 0fr -> 1fr. The sibling package puts
   this on a dedicated wrapper element; there is no wrapper in this markup, and
   the panel is the only box that (a) survives the collapse and (b) has exactly
   these two children, the splitter being absolutely positioned and therefore not
   a grid item.
   @supports because the trick needs a 0fr track to be legal — the same gate, and
   the same rationale, as the collapsible package's block. */
```


## § src/styles.css:1204

*The collapsed content has to stay in the BOX TREE for the row to have*

HEAD `src/styles.css:1204` — 203 words. Attached to: `.acc-group[data-animated='true'][data-orientation='vertical'][data-mode='natural']`

```text
/* The collapsed content has to stay in the BOX TREE for the row to have
     anything to interpolate: an empty 1fr track in a content-sized panel
     resolves to zero, so without this the close would snap and only the open
     would animate.
     This is NOT a hole in the "collapsed means invisible" contract that the
     `.acc-content[hidden]` rule above states — `visibility: hidden` keeps the
     content out of the accessibility tree and out of tab order exactly as
     `display: none` did. What it does NOT do is remove the box, and unlike
     `display` it INTERPOLATES: a visibility transition holds `visible` for the
     whole duration and flips at the end, so a closing panel's content stays on
     screen while its row shrinks instead of vanishing a frame early.
     `block` matches what the visible state resolves to in a `natural` group. The
     one case it does not is a `natural` group nested INSIDE a `fill` one, because
     the fill content rule matches by descendant rather than by child and hands it
     `flex` — such a panel re-lays-out its content once as the close starts.
     Left alone deliberately: tightening that selector to a child combinator is a
     layout change to non-animated groups, which is not this phase's to make. */
```


## § src/styles.css:1232

*Overrides the `auto` this control gives content everywhere else, and only*

HEAD `src/styles.css:1232` — 60 words. Attached to: `overflow: hidden;`

```text
/* Overrides the `auto` this control gives content everywhere else, and only
       safely HERE: in `natural` mode the content box is sized to its own content,
       so it has nothing to scroll in a resting state — the only moment it is ever
       smaller than its content is mid-wipe, which is precisely the moment a
       scrollbar must not flash in and out. */
```


## § src/styles.css:1241

*── vertical + fill: not animated, and this is the reason ──*

HEAD `src/styles.css:1241` — 204 words. Attached to: `/* ── What this section could NOT do from CSS alone ──`

```text
/* ── vertical + fill: not animated, and this is the reason ──
   A `fill` panel's height is its flex share: `flex: 0 0 auto` collapsed,
   `flex: 1 1 0` open. `auto` is a keyword, so `flex-basis` steps rather than
   interpolates and a transition would POP at the halfway point — worse than the
   snap it replaced. Rejected alternatives:
     - Pin the collapsed basis to `var(--acc-header-height)` so both ends are
       lengths. Rejected: the header row is min-height, not height, so a consumer
       whose `actions` are taller than the token would get a clipped header the
       moment they turned animation on.
     - `min-height: min-content` on the panel instead of the token. Rejected: the
       min-content contribution of the content item is its own min-content height
       (`min-height: 0` removes the automatic minimum, it does not remove the
       contribution), so a collapsed panel would refuse to collapse.
     - Wipe the content row as `natural` does, leaving the panel's box to snap.
       Rejected: the box reaches full height on frame 1 while the row is still
       partway, so the panel paints a growing empty gap under its own content.
   The honest fix is a measured collapsed height, which needs script — see the
   note below. `interpolate-size: allow-keywords` will make the flex-basis
   version legal once it is not Chromium-only. */
```

Editor’s note: “The note below” proposed a content wrapper and retaining closing order; it is preserved at § src/styles.css:1261.


## § src/styles.css:1261

*── What this section could NOT do from CSS alone ──*

HEAD `src/styles.css:1261` — 134 words. Attached to: `@media (prefers-reduced-motion: reduce) {`

```text
/* ── What this section could NOT do from CSS alone ──
   Both gaps above want the same one-line change in
   playground/src/mock/accordion-dock/AccordionPanel.tsx,
   and neither is made here because that file is owned elsewhere:
     1. Wrap `.acc-content` in a `<div class="acc-content-wrapper">` (exactly the
        element @cujuju/solidjs-collapsible has) and move `hidden` onto the
        wrapper. That gives the vertical wipe a dedicated clipping box, which
        removes the `display: block !important` override here AND lets `fill`
        mode animate its own height.
     2. Keep the panel's `order` at its LAST open index while it is closing
        (`data-closing`, or clamping `openIndex` to its previous value) so a
        horizontal column can be animated shut without teleporting to the rail.
   The column title bar also unmounts on close (`<Show when={horizontal() &&
   open()}>`), so even with (2) a closing column would shrink empty unless that
   Show is widened. */
```


## § src/styles.css:1286

*The open/close motion above is geometry — a whole column travelling its own*

HEAD `src/styles.css:1286` — 60 words. Attached to: `.acc-group[data-animated='true'] > .acc-panel,`

```text
/* The open/close motion above is geometry — a whole column travelling its own
     width, a panel's content wiping open. That is the exact class of movement
     this query exists to suppress, so the opt-in is overruled here and the
     control lands on its resting layout immediately. The @starting-style block
     becomes inert on its own once there is no transition to start. */
```
