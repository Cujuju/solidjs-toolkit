# Panel menus and keyboard navigation

[Design notes index](../DESIGN_NOTES.md)

## § src/keys.ts:3

*Roving keyboard nav for a panel's activator — the stacked header in `vertical`*

HEAD `src/keys.ts:3` — 126 words. Attached to: `export function createActivatorKeyDown(`

```text
/**
 * Roving keyboard nav for a panel's activator — the stacked header in `vertical`,
 * the rail button in `horizontal`. ONE implementation for both, because the two
 * activators are the same control wearing different chrome, and letting them drift
 * is how you end up with a dock where Home works on one axis only.
 *
 * Arrow keys are what make a stack of headers feel like ONE control rather than N
 * buttons that happen to be adjacent: without them, traversing a 6-panel dock costs
 * 6 tabs and drops you into the content between each.
 *
 * The nav axis is ALWAYS the axis the activators are stacked along — which is
 * vertical in both orientations (headers stack down; rail buttons stack down). So
 * Up/Down always moves between panels, and Left/Right always means collapse/expand.
 */
```


## § src/keys.ts:21

*Open the panel's context menu, anchored to the activator.*

HEAD `src/keys.ts:21` — 68 words. Attached to: `onMenu?: (activator: HTMLElement) => void;`

```text
/**
     * Open the panel's context menu, anchored to the activator.
     *
     * Handled HERE rather than as a second `onKeyDown` from `createPanelMenu`
     * because an element has exactly one `onKeyDown` in JSX: a menu that supplied
     * its own would be silently overwritten by this one, or overwrite it,
     * depending on spread order. `createPanelMenu` already keeps `triggerProps`
     * down to `onContextMenu` for the same reason, and this is the other half of
     * that decision.
     */
```


## § src/keys.ts:35

*Shift+F10 and the dedicated ContextMenu key, handled EXPLICITLY.*

HEAD `src/keys.ts:35` — 116 words. Attached to: `if (options?.onMenu !== undefined && (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) {`

```text
/*
     * Shift+F10 and the dedicated ContextMenu key, handled EXPLICITLY.
     *
     * Not because the menu was unreachable — a review claim that turned out to be
     * wrong. Chromium and Firefox synthesise a `contextmenu` EVENT for both keys,
     * which the activator's existing `onContextMenu` already caught; verified by
     * disabling this branch and watching the browser tests still pass.
     *
     * It is kept because that synthesis is a platform courtesy rather than a
     * guarantee — macOS has no ContextMenu key at all and Shift+F10 is not a Safari
     * binding — and because a synthesised event carries whatever coordinates the
     * browser picks, while `openAtElement` anchors the menu to the activator. So
     * this makes a behaviour that happens to work everywhere we tested into one
     * that is specified.
     */
```


## § src/panelMenu.tsx:10

*The right-click menu for a*

HEAD `src/panelMenu.tsx:10` — 138 words. Attached to: `/**`

```text
/**
 * The right-click menu for a
 * panel's ACTIVATOR: the rail button in `horizontal`, the header bar in
 * `vertical`, and the column title bar in `horizontal`.
 *
 * Two deliberate non-goals, because they are the usual way a control like this
 * grows a second personality:
 *
 * 1. It renders NO menu chrome of its own. Positioning, top-layer promotion,
 *    outside-click and Escape dismissal, submenu flyouts and viewport clamping
 *    all belong to `@cujuju/solidjs-context-menu`, which already solves them and
 *    is already a dependency here. A hand-rolled menu inside the accordion would
 *    be a second implementation of dismissal semantics that drifts from the
 *    first one the moment either is touched.
 * 2. It holds NO state. Every row's label, enablement and action is derived from
 *    `AccordionGroupApi` at read time, so the menu cannot disagree with the dock
 *    it is describing. The only local state is the click point.
 */
```


## § src/panelMenu.tsx:85

*Open panels that a BULK close is allowed to touch: open, not pinned, not a*

HEAD `src/panelMenu.tsx:85` — 119 words. Attached to: `function bulkClosableIds(group: AccordionGroupApi): readonly string[] {`

```text
/**
 * Open panels that a BULK close is allowed to touch: open, not pinned, not a
 * leaf.
 *
 * Both exemptions are the group's own rules, not this menu's, and both are worth
 * stating out loud:
 *
 * - PINNED is the entire point of the pin in this control. `collapseAll` spares
 *   pinned panels, so "Close All" from the menu must spare exactly the same set
 *   or the pin would mean two different things depending on which affordance the
 *   user reached for.
 * - LEAVES have no activator and are the RESULT of a selection made in the
 *   columns (see `PanelMeta.isLeaf`). `setOpen` already exempts them from
 *   single-policy auto-collapse for that reason; a bulk close that swept them
 *   away would discard the thing the user's last click produced.
 */
```


## § src/panelMenu.tsx:102

*Through the shared rule rather than a hand-written inverse. This function*

HEAD `src/panelMenu.tsx:102` — 65 words. Attached to: `return sharedBulkClosableIds(group.openOrder(), {`

```text
  // Through the shared rule rather than a hand-written inverse. This function
  // used to spell out `!isPinned && !isLeaf` itself, and its own comment conceded
  // that it "only PREDICTS" what `collapseAll` would do — a prediction that could
  // drift from the thing it predicts, while being used to grey out a row. Both
  // now read the same predicate, so the row's enablement and the action's effect
  // cannot disagree.
```


## § src/panelMenu.tsx:114

*True when at least one panel or leaf carries an explicit size. Read through*

HEAD `src/panelMenu.tsx:114` — 64 words. Attached to: `function hasExplicitSizes(group: AccordionGroupApi): boolean {`

```text
/**
 * True when at least one panel or leaf carries an explicit size. Read through
 * `sizeOf` rather than a size map because that accessor is the API's only public
 * view of it — and it covers sizes seeded from `defaultSize`, not just ones the
 * user dragged, so "Reset Sizes" stays enabled when there IS something to reset
 * even in a group whose splitters are turned off.
 */
```


## § src/panelMenu.tsx:140

*Build the menu entries for one panel, from live group state.*

HEAD `src/panelMenu.tsx:140` — 149 words. Attached to: `export function buildPanelMenuItems(`

```text
/**
 * Build the menu entries for one panel, from live group state.
 *
 * Pure and DOM-free on purpose: it takes an `AccordionGroupApi` and an id and
 * returns plain data, so the enable/disable matrix — which is where the real
 * behaviour lives — is unit-testable against a hand-built stub API with no
 * renderer, no menu package and no jsdom.
 *
 * The hide-vs-disable rule used throughout, stated once: a row is HIDDEN only
 * when the capability does not exist for this panel at all (a non-pinnable panel
 * can never be pinned), and DISABLED when the capability exists but the current
 * state makes it a no-op (an already-closed panel). Hiding a state-blocked row
 * would make the menu change shape between openings and would hide the
 * capability itself, which is how a user concludes a feature is missing.
 *
 * Every enabled row does something observable. There are no rows here that run
 * an action the group will silently drop.
 */
```


## § src/panelMenu.tsx:298

*Open anchored to an ELEMENT rather than a pointer — the keyboard path.*

HEAD `src/panelMenu.tsx:298` — 70 words. Attached to: `openAtElement: (el: HTMLElement) => void;`

```text
/**
   * Open anchored to an ELEMENT rather than a pointer — the keyboard path.
   *
   * A context menu reachable only by right-click is a set of commands a keyboard
   * user cannot issue: on the rail button, "Pin", "Close Others" and both Move
   * commands exist nowhere else in the chrome. Shift+F10 and the ContextMenu key
   * are the platform bindings for exactly this, and they carry no coordinates —
   * hence an element instead of an event.
   */
```


## § src/panelMenu.tsx:312

*Attach the panel context menu to one activator.*

HEAD `src/panelMenu.tsx:312` — 66 words. Attached to: `export function createPanelMenu(`

```text
/**
 * Attach the panel context menu to one activator.
 *
 * Call in a component body; spread `triggerProps` on the activator and render
 * `element`. The id is an ACCESSOR rather than a value because the rail button
 * renders from a `<For>` over reactive metadata — a snapshot would bind the menu
 * to whichever panel occupied that slot at mount time and quietly act on the
 * wrong one after a reorder.
 */
```
