# Auto-hide flyout rendering and focus

[Design notes index](../DESIGN_NOTES.md)

## § src/autoHide.tsx:734

*Move focus in, once the popover is actually focusable.*

HEAD `src/autoHide.tsx:734` — 130 words. Attached to: `const focusSurface = (): void => {`

```text
/**
   * Move focus in, once the popover is actually focusable.
   *
   * Driven by the primitive's `onShown` rather than by a frame of our own. A
   * popover is `display: none` until it enters the top layer and unpositioned for a
   * frame after that, and both states swallow `.focus()` silently — an element the
   * browser will not paint is an element it will not focus. Every schedule this
   * file could choose is a guess: the ref fires before the show, an effect created
   * here runs before the primitive's (this component's body runs first), and a
   * single `requestAnimationFrame` happened to land too early in Chromium.
   *
   * That was not theory — it was the first attempt, and it failed exactly that way:
   * the flyout was visible and `:popover-open` by the time anything checked, and
   * focus had never moved.
   */
```


## § src/autoHide.tsx:765

*The flyout emerges the way the panels themselves grow, so a panel appears in*

HEAD `src/autoHide.tsx:765` — 87 words. Attached to: `const placement = (): AnchoredPlacement => {`

```text
/**
   * The flyout emerges the way the panels themselves grow, so a panel appears in
   * the same place whether it is a flyout or docked — which is what makes pinning
   * read as "this stays" rather than as "this moved".
   *
   * horizontal — out of the rail's OUTER edge, the direction the columns grow.
   *              Rail left → columns grow right → `right-start`.
   * vertical   — DOWNWARD from the header bar, the direction the stack grows.
   *              `below-start` also guarantees the bar is never covered by its
   *              own flyout, which is what keeps the way back visible.
   */
```


## § src/autoHide.tsx:803

*Reads `anchor()`, so this re-runs when the rail button's ref lands or is*

HEAD `src/autoHide.tsx:803` — 96 words. Attached to: `const source =`

```text
    // Reads `anchor()`, so this re-runs when the rail button's ref lands or is
    // replaced — no second signal, and no side-effecting accessor.
    //
    // The MEASURED ELEMENT differs by orientation, for the same reason in both:
    // measure whatever already spans exactly the dock's growth axis. Horizontal
    // has the rail, which is that strip by construction. Vertical has no rail, so
    // the group itself is the only thing with that extent — and a vertical flyout
    // dropping from a header bar should not be taller than the dock it belongs
    // to, or it reads as a menu that escaped its container.
```


## § src/autoHide.tsx:857

*Pointer intent is asked of the WHOLE surface, not of the content host.*

HEAD `src/autoHide.tsx:857` — 143 words. Attached to: `contentRef={(el) => {`

```text
/*
        Pointer intent is asked of the WHOLE surface, not of the content host.
        These three listeners lived on `.acc-flyout-host` — the element the
        panel's subtree portals into — which is only PART of the flyout: the
        title bar is its sibling, not its descendant. `pointerleave` does not
        bubble and fires per element, so moving the pointer from the content up
        into the title bar left the host and entered nothing that was listening.
        The grace timer then ran to completion and dismissed the flyout out from
        under a pointer that had never left it — making the pin button, which
        lives IN that title bar, unreachable by hover. The one control the whole
        mode exists for could only be hit before the grace period expired.

        addEventListener rather than JSX props because the element belongs to
        the popover primitive. No removal: it is discarded with the popover.
      */
```


## § src/autoHide.tsx:886

*The flyout's OWN title bar.*

HEAD `src/autoHide.tsx:886` — 100 words. Attached to: `}`

```text
/*
        The flyout's OWN title bar.

        It carries the same classes as a docked column's, deliberately: pinning
        changes where the panel lives, not what it looks like, and a flyout that
        restyled itself on promotion would read as a different panel appearing.

        It has to exist here because the panel's real `.acc-col-bar` lives in the
        docked shell, which `autoHide.css` takes out of the layout while the panel
        floats. Before this, a flyout had no pin — the one control the entire mode
        is about — and no close either; the only route to pinning was the rail
        button's context menu, which nothing advertises.
      */
```


## § src/autoHide.tsx:965

*Render a panel's subtree into WHICHEVER surface currently owns it — its*

HEAD `src/autoHide.tsx:965` — 210 words. Attached to: `/**`

```text
/**
 * Render a panel's subtree into WHICHEVER surface currently owns it — its
 * flyout, its tear-off window, or its column — without ever rebuilding it.
 *
 * ONE `<Portal>`, whose `mount` is resolved from `mounts` in priority order and
 * falls back to a host element sitting where the panel declares it. Verified in
 * solid-js 1.9.12 (see the header of `tearOff.tsx` for the source walk): Portal
 * reads `mount` inside its effect and CACHES its children memo, so changing the
 * mount MOVES the existing nodes and reuses the existing reactive graph. Scroll
 * position, text selection, an in-flight edit and all component state survive
 * promote, demote, tear-off and dock.
 *
 * The alternative — a `<Show>` swapping an inline branch for a portalled one —
 * re-evaluates the children and throws all of that away on every transition.
 * That is the same reasoning that governs the panel's keep-mounted-while-
 * collapsed rule, applied one level up.
 *
 * SUPERSEDES `TearOffOutlet` in `tearOff.tsx`: this is the same mechanism
 * generalised from one alternate surface to N. Pass tear-off's `mountFor` as
 * one entry in `mounts`.
 *
 * COST, stated plainly: two wrapper elements appear in the panel's DOM. Both are
 * `display: contents` while docked so they add no box and no layout, but they DO
 * sit in the selector chain — the two `.acc-content > .acc-group` rules in
 * styles.css need widening. See the handoff.
 */
```

Editor’s note: The referenced handoff about widening stylesheet selectors is not available in this repository.


## § src/autoHide.tsx:991

*⚠ EXPORTED BUT UNUSED — zero callers. `AccordionPanel` renders the same single*

HEAD `src/autoHide.tsx:991` — 89 words. Attached to: `export function PanelOutlet(props: {`

```text
/**
 * ⚠ EXPORTED BUT UNUSED — zero callers. `AccordionPanel` renders the same single
 * re-targeting Portal inline, because it also owns the inline host that Portal
 * falls back to, and threading that host out to a wrapper bought nothing.
 *
 * Kept rather than deleted because the mechanism it documents is the one the panel
 * uses, and a consumer building its own panel shell would want exactly this. But it
 * is not on the path any dock takes today: do not "fix" a mount bug here and expect
 * it to change what the control does.
 */
```
