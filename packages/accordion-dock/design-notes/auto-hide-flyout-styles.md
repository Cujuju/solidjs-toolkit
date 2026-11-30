# Auto-hide flyout styles

[Design notes index](../DESIGN_NOTES.md)

## § src/autoHide.css:1

*AUTO-HIDE / FLYOUT styling.*

HEAD `src/autoHide.css:1` — 229 words. Attached to: `/*`

```text
/*
 * AUTO-HIDE / FLYOUT styling.
 *
 * Separate file from `styles.css` on purpose: auto-hide is an opt-in mode
 * (`autoHide` prop), and its rules are worthless to a consumer who never turns
 * it on. Import next to `./styles.css` in `index.ts`.
 *
 * UNLAYERED, like `rail.css` and `breadcrumb.css`.
 *
 * This file used to wrap every rule in `@layer cujuju-defaults`, on the stated
 * premise that it was matching `styles.css`. That premise was FALSE: `styles.css`
 * layers only its token block (`:root` + the density overrides) and leaves every
 * component rule — including `.acc-panel { display: flex }` — unlayered.
 *
 * Unlayered declarations beat layered ones outright, ahead of specificity. So
 * every rule in here that competed with a component rule silently lost, no matter
 * how specific it was. `.acc-panel[data-flyout='true'] { display: none }` is the
 * one that mattered: a flying-out panel's docked column was never removed from the
 * layout, so it kept its slot and painted its title bar over the flyout floating
 * in front of it. Caught by a browser test; invisible to jsdom, which has no
 * cascade, and invisible to specificity arithmetic, which was not the deciding
 * factor.
 *
 * Token declarations stay layered below, which is the property the original
 * comment was reaching for and the one worth keeping: a consumer restating
 * `--acc-flyout-shadow` unlayered wins without having to out-specify us.
 *
 * Every value here is either an existing `--acc-*` token or a variable the
 * flyout's own JS sets on the popover shell (`--acc-flyout-width`,
 * `--acc-flyout-max-height` — see `autoHide.tsx`). No literals.
 */
```


## § src/autoHide.css:33

*The panel's docked shell, while its content is living in a flyout.*

HEAD `src/autoHide.css:33` — 238 words. Attached to: `.acc-group[data-orientation='horizontal'] > .acc-panel[data-flyout='true'] {`

```text
/*
 * The panel's docked shell, while its content is living in a flyout.
 *
 * The panel element stays MOUNTED (it owns the refs the group measures and
 * the identity the reorder list tracks) but must not take part in the column
 * layout — a flyout is an overlay, and the whole point is that the columns do
 * not reflow to make room for it.
 *
 * It competes with `.acc-panel { display: flex }` in styles.css and wins on
 * specificity — (0,2,0) against (0,1,0) — but ONLY because both rules now sit in
 * the same cascade layer. While this file was wrapped in `@layer
 * cujuju-defaults` and that rule was not, specificity never got a vote and the
 * column stayed in the layout. See the file header.
 *
 * HORIZONTAL ONLY, and this is the one structural difference between the two
 * orientations. In horizontal the panel's activator is a rail button the GROUP
 * renders, so removing the whole column takes nothing with it. In vertical the
 * activator is the panel's OWN header bar: hiding the panel would hide the
 * header, which is both the flyout's anchor and the only way to dismiss it —
 * the flyout would be left pointing at an element that no longer has a box.
 * A vertical flying-out panel therefore stays in flow showing just its header,
 * which is exactly what a collapsed panel looks like; its content is already
 * out of the layout because `AccordionPanel` marks the inline host `hidden`
 * while the subtree is portalled away.
 */
```


## § src/autoHide.css:71

*A flyout has no neighbour to resize against — it floats over the columns*

HEAD `src/autoHide.css:71` — 77 words. Attached to: `.acc-flyout .acc-splitter {`

```text
/*
 * A flyout has no neighbour to resize against — it floats over the columns
 * rather than sharing an edge with one — so its splitter would be a drag
 * handle that moves nothing.
 *
 * Belt to the suspenders above: with `<Splitter>` left OUTSIDE `PanelOutlet`
 * (the recommended wiring) it stays in the `display: none` docked shell and
 * this rule never fires. It exists so that moving the splitter inside the
 * outlet later cannot silently ship a dead control into the overlay.
 */
```


## § src/autoHide.css:125

*Ceiling for a CONTENT-SIZED flyout (the vertical case).*

HEAD `src/autoHide.css:125` — 91 words. Attached to: `--acc-flyout-max-width: 60vw;`

```text
/*
     * Ceiling for a CONTENT-SIZED flyout (the vertical case).
     *
     * A fraction of the viewport rather than a px, for two reasons: it scales
     * with the window instead of being right at one size, and being viewport-
     * relative it can never put the flyout past the screen edge no matter how
     * pathological a row is. Content wider than this scrolls horizontally INSIDE
     * the flyout — the honest last resort, chosen over clipping, which would hide
     * data silently. At 60% a flyout can be much wider than a narrow sidebar
     * without ever becoming the window.
     */
```


## § src/autoHide.css:140

*The element the panel's subtree portals into. It is the flyout's whole*

HEAD `src/autoHide.css:140` — 76 words. Attached to: `.acc-flyout-host {`

```text
/* The element the panel's subtree portals into. It is the flyout's whole
   content area, which is why `styles.css` lists it alongside `.acc-content`
   for padding and scrolling — the flyout must look like the column it will
   become when pinned.

   It also carries `data-density`, restating what the group element sets, since
   the flyout is Portal'd to <body> and escapes the group's token scope. The
   density block in `styles.css` matches `:is(.acc-group, .acc-flyout-host)`
   for that attribute to mean anything here. */
```


## § src/autoHide.css:198

*`PanelOutlet`'s two wrappers, while the panel is docked.*

HEAD `src/autoHide.css:198` — 77 words. Attached to: `[data-acc-outlet-host],`

```text
/*
 * `PanelOutlet`'s two wrappers, while the panel is docked.
 *
 * `display: contents` removes their boxes so the column layout is byte-for-
 * byte what it was before the outlet existed. They still appear in the
 * SELECTOR chain, which is why the nested-group rules in styles.css need
 * widening — the handoff lists them. The inline style set by the component
 * covers this too; the rule is here so the docked case is correct even if a
 * future refactor stops setting it inline.
 */
```


## § src/autoHide.css:235

*ZERO BY DEFAULT, matching `--acc-duration`: a flyout is an overlay the*

HEAD `src/autoHide.css:235` — 115 words. Attached to: `--acc-flyout-in-duration: 0ms;`

```text
/* ZERO BY DEFAULT, matching `--acc-duration`: a flyout is an overlay the
         user asked for and is already reaching toward, so time spent revealing
         it is time it cannot be clicked. The keyframes and the `animation`
         declaration stay — a 0ms animation is inert — so raising this token is
         all it takes to get the reveal back.

         Was 110ms, for "long enough that the direction of travel registers,
         which is what tells them where the panel came from". That reasoning
         holds for a RAIL, where the flyout emerges from a 40px strip and its
         origin is genuinely ambiguous. It is much weaker for a vertical dock,
         where the flyout drops directly under the header that was clicked. */
```
