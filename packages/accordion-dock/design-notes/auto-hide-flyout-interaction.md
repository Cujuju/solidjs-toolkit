# Auto-hide flyout interaction and dismissal

[Design notes index](../DESIGN_NOTES.md)

## § src/autoHide.tsx:315

*Elements whose pointerdown must NOT dismiss a flyout.*

HEAD `src/autoHide.tsx:315` — 102 words. Attached to: `const DISMISS_SUPPRESS_SELECTOR = `${POPOVER_STACK_SELECTOR}, [popover]:not(.${FLYOUT_SHELL_CLASS})`;`

```text
/**
 * Elements whose pointerdown must NOT dismiss a flyout.
 *
 * A right-click inside a flyout opens the panel context menu, which
 * `ContextMenu` Portals to `<body>` and promotes into the top layer — so by DOM
 * ancestry it is OUTSIDE the flyout, and the naive dismiss would tear the
 * flyout down from under its own menu, taking the menu's reason for existing
 * with it. Any open popover counts, plus the submenu stack above.
 *
 * `:not(.acc-flyout-shell)` deliberately EXCLUDES our own kind: under `multi`
 * policy two flyouts can coexist, and clicking into one of them is a genuine
 * "you left the other one" signal that should dismiss the other.
 */
```


## § src/autoHide.tsx:330

*Why a flyout is currently open. Drives ONE thing: whether the pointer leaving*

HEAD `src/autoHide.tsx:330` — 70 words. Attached to: `type FlyoutOpenCause = 'hover' | 'click';`

```text
/**
 * Why a flyout is currently open. Drives ONE thing: whether the pointer leaving
 * it is allowed to dismiss it.
 *
 * A hover-opened flyout is a peek — the pointer leaving is the user withdrawing
 * the request, so it closes. A click-opened flyout is a decision, and closing it
 * because the pointer wandered to a scrollbar, a browser dialog or a second
 * monitor would be hostile. Dismissal mirrors the intent that opened it.
 */
```


## § src/autoHide.tsx:341

*The slice of `AccordionGroupApi` this module consumes.*

HEAD `src/autoHide.tsx:341` — 83 words. Attached to: `export interface AutoHideGroup {`

```text
/**
 * The slice of `AccordionGroupApi` this module consumes.
 *
 * Declared structurally rather than importing `AccordionGroupApi` wholesale so it
 * states the precise, checkable list of what this module needs from a group —
 * which is a small fraction of that interface, and is what makes the module
 * testable against a stub that implements nine members instead of forty.
 *
 * (It originally also let the file compile before the group had grown the members
 * it wanted. That is no longer why it is here; every member below now exists.)
 */
```


## § src/autoHide.tsx:360

*Promote a flyout to a docked column, or demote it back.*

HEAD `src/autoHide.tsx:360` — 75 words. Attached to: `togglePin: (id: string) => void;`

```text
/**
   * Promote a flyout to a docked column, or demote it back.
   *
   * Required, not optional: the pin is the entire subject of this mode, and a
   * flyout renders its own title bar because the panel's docked one is
   * `display: none` while it floats. Without this the flyout would have no pin
   * affordance at all and the mode would be a one-way trip — which is exactly
   * what shipped until a browser test went looking for the control.
   */
```


## § src/autoHide.tsx:372

*The element that represents the panel in the chrome, REACTIVELY — its rail*

HEAD `src/autoHide.tsx:372` — 73 words. Attached to: `activatorElOf: (id: string) => HTMLElement | undefined;`

```text
/**
   * The element that represents the panel in the chrome, REACTIVELY — its rail
   * button, or the `⋯` trigger when that button collapsed into the overflow menu.
   *
   * Reactive is load-bearing twice over: the flyout renders before the rail
   * button's ref has fired, so a plain `Map` read returns undefined once and never
   * corrects itself; and the overflow partition changes as the dock is resized, so
   * which element represents a panel is not fixed for its lifetime.
   */
```


## § src/autoHide.tsx:385

*OPTIONAL, and optional only so this file compiles before the group grows it.*

HEAD `src/autoHide.tsx:385` — 92 words. Attached to: `density?: Accessor<'comfortable' | 'compact'>;`

```text
/**
   * OPTIONAL, and optional only so this file compiles before the group grows it.
   *
   * A flyout is Portal'd to `<body>` by the popover primitive, so it sits
   * OUTSIDE `.acc-group` and stops inheriting the token overrides the group
   * carries — `data-density='compact'` rescales the whole dock by overriding
   * `--acc-*` on the group element, and a flyout that escapes that scope silently
   * renders at comfortable density inside a compact dock. Passing the value lets
   * the flyout host restate it. Recommended: add `density` to
   * `AccordionGroupApi` (it is already an `AccordionGroupProps` field, so this
   * is exposure, not new state).
   */
```


## § src/autoHide.tsx:430

*Spread on the panel's ACTIVATOR — the rail button in horizontal, the header*

HEAD `src/autoHide.tsx:430` — 67 words. Attached to: `activatorHoverProps: (id: string) => ActivatorHoverProps;`

```text
/**
   * Spread on the panel's ACTIVATOR — the rail button in horizontal, the header
   * bar in vertical. Named for the role rather than for one orientation's
   * furniture: the hover-intent behaviour is identical either way, and calling it
   * `railHoverProps` was what made the vertical case look like it needed its own.
   *
   * Empty object when hover-to-open is off, so the listeners are not attached at
   * all rather than attached and inert.
   */
```


## § src/autoHide.tsx:463

*Drop the open-cause for anything that is no longer open.*

HEAD `src/autoHide.tsx:463` — 116 words. Attached to: `createEffect(() => {`

```text
/**
   * Drop the open-cause for anything that is no longer open.
   *
   * `dismiss` deletes its own entry, but a flyout can stop being open without
   * going through it — the panel unregisters, `collapseAll` runs, a restore
   * replaces the open set. Those left an entry behind for an id that might never
   * come back, and if it DID come back (a remount, a reopened panel) it would
   * arrive still labelled 'hover' and dismiss itself the moment the pointer moved.
   *
   * An effect over the open set rather than a hook on unregister: this is derived
   * state, so it is cheaper and more honest to recompute it than to arrange for
   * every path that can close a panel to remember to notify.
   */
```


## § src/autoHide.tsx:483

*Read at FIRE time, not at listener-attach time, so a host that computes the*

HEAD `src/autoHide.tsx:483` — 68 words. Attached to: `const hoverOpenDelay = (): number => {`

```text
/* Read at FIRE time, not at listener-attach time, so a host that computes the
     delay reactively is honoured without re-attaching the listeners. A negative
     or non-finite override falls back to the default rather than being clamped
     silently: `setTimeout` treats a negative delay as 0, which would turn a
     typo'd prop into "no hover intent at all" — the exact failure the default
     exists to prevent — and do it invisibly. */
```


## § src/autoHide.tsx:585

*Focus must never be left on a node that is about to be removed — the*

HEAD `src/autoHide.tsx:585` — 97 words. Attached to: `const surface = surfaceOf(id);`

```text
    // Focus must never be left on a node that is about to be removed — the
    // browser would drop it to <body> and the next Tab would restart from the
    // top of the document. Returning it to the rail button also puts the user
    // exactly where the keyboard path expects to resume.
    // Against the whole surface, for the same reason `onFocusIn` is — focus
    // resting on the flyout's own pin or close button must still be returned to
    // the rail button, or the browser drops it to <body> and the next Tab
    // restarts from the top of the document.
```


## § src/autoHide.tsx:602

*Tab-away dismissal. The popover primitive covers outside POINTERDOWN and*

HEAD `src/autoHide.tsx:602` — 82 words. Attached to: `/**`

```text
/**
   * Tab-away dismissal. The popover primitive covers outside POINTERDOWN and
   * Escape; neither fires when focus leaves by keyboard, and a flyout the user
   * has tabbed out of is by definition no longer the thing they are working on.
   *
   * `focusin` (fires when focus ARRIVES somewhere) rather than `focusout`: a
   * `focusout` with a null `relatedTarget` also fires when the whole WINDOW
   * loses focus, and dismissing because the user alt-tabbed to another app —
   * losing their peek when they come back — is the exact opposite of helpful.
   */
```


## § src/autoHide.tsx:612

*The whole flyout SURFACE for a panel, not just its content mount.*

HEAD `src/autoHide.tsx:612` — 120 words. Attached to: `const surfaceOf = (id: string): Element | undefined => {`

```text
/**
   * The whole flyout SURFACE for a panel, not just its content mount.
   *
   * `hosts` registers `.acc-flyout-host`, which is only where the panel's subtree
   * portals in. The surface around it also holds chrome — the flyout's own title
   * bar, with the pin and the close — and those are as much "inside the flyout"
   * as the content is.
   *
   * Getting this wrong was not cosmetic: focusing the pin landed outside `host`,
   * so the tab-away handler read it as focus leaving and dismissed the panel
   * before the click could toggle anything. The pin appeared to close the panel.
   * Resolved by climbing from the host so that any chrome added later is covered
   * automatically, rather than by registering a second element that a future
   * addition could forget.
   */
```


## § src/autoHide.tsx:672

*A DELIBERATELY-opened flyout takes focus; a hover-opened one does not.*

HEAD `src/autoHide.tsx:672` — 124 words. Attached to: `autoFocus={causes.get(id) !== 'hover'}`

```text
/*
           * A DELIBERATELY-opened flyout takes focus; a hover-opened one does not.
           *
           * Without this the flyout's content had no keyboard path at all. Focus
           * stayed on the rail button, the popover is Portal'd to the end of
           * <body> so it is nowhere near the button in tab order, and the first
           * Tab moved focus to the next rail button — which `onFocusIn` reads as
           * "you left" and dismisses. Every route in was also a route out.
           *
           * Hover is excluded because a pointer user has not committed to
           * anything: yanking focus out from under them mid-traverse would move
           * the caret while they are still deciding. `causes` records 'hover' only
           * for a hover-open, so its ABSENCE is the deliberate case — click,
           * Enter/Space on the rail button, or a restore.
           */
```
