# Tear-off windows and content lifecycle

[Design notes index](../DESIGN_NOTES.md)

## § src/tearOff.tsx:4

*TEAR-OFF — pop a docked panel into a real second browser window.*

HEAD `src/tearOff.tsx:4` — 694 words. Attached to: `/** Default popup size, px, when nothing has been persisted for this panel. Sized`

```text
/**
 * TEAR-OFF — pop a docked panel into a real second browser window.
 *
 * Fully wired: `index.ts` exports it,
 * `AccordionGroup` builds the controller, and `AccordionPanel` renders the ⤢
 * affordance behind its `tearOffable` prop. (This paragraph claimed the opposite
 * until 2026-07-25 — it was written before the wiring landed and nothing made it
 * false out loud. A stale "not implemented yet" is worse than no comment: it tells
 * a reader to go and build what is already there.)
 *
 * ─────────────────────────────────────────────────────────────────────────────
 * WHAT ACTUALLY WORKS IN A BROWSER TAB — verified against solid-js 1.9.12 in
 * this repo's node_modules, not assumed:
 *
 * 1. `<Portal mount={otherDocument.body}>` DOES render into a foreign document.
 *    `Portal` builds its container with the OPENER's `document.createElement`
 *    and then does `mount.appendChild(container)`; per the DOM spec `appendChild`
 *    runs the adopting steps, so the subtree's `ownerDocument` becomes the
 *    popup's. Nothing in Portal compares documents, so there is no throw.
 *    (solid-js/web/dist/web.js — `function Portal`, and `createElement`, which is
 *    hard-bound to the module-scope `document`.)
 *
 * 2. `mount` is READ INSIDE Portal's `createEffect`, and the children memo is
 *    created once and cached (`content || (content = ...)`). So changing `mount`
 *    from the docked host to the popup body MOVES the existing nodes and REUSES
 *    the existing reactive graph — no remount, no lost component state. That is
 *    why this module always renders through one Portal whose `mount` toggles,
 *    rather than swapping between an inline branch and a Portal branch: the
 *    latter re-evaluates the children and destroys everything the panel's
 *    "content stays mounted while collapsed" rule exists to protect.
 *
 * 3. Solid's event DELEGATION does not cross documents on its own. Compiled JSX
 *    emits `delegateEvents(["click", ...])`, which does
 *    `document.addEventListener` on the OPENER document only; a click in the
 *    popup bubbles to the POPUP's document, where nothing is listening, so every
 *    `onClick` inside a torn-off panel would be dead. The fix is first-class and
 *    not a hack: `delegateEvents(eventNames, d?: Document)` takes the target
 *    document (see `solid-js/web/types/client.d.ts:29`), so we register the same
 *    handler on the popup document. Solid's `eventHandler` then walks up from
 *    `e.target`, and when it reaches Portal's container it follows the
 *    container's `_$host` getter back into the OPENER's tree — so a handler on an
 *    ancestor *in the dock* still fires for a click *in the popup*. That
 *    cross-document walk is the whole reason delegation and Portal compose.
 *
 * WHAT DOES NOT WORK, and why (read this before extending):
 *
 * a. Anything that captured the OPENER's `window`/`document` at module scope
 *    keeps talking to the opener. In THIS control that is `resize.ts` (splitter
 *    drags add `pointermove`/`pointerup` to the opener `window`),
 *    `@cujuju/solid-reorder-list` (same, on the opener `document`) and
 *    `gesture.ts` (menu dismissal on the opener `document`/`window`). A
 *    pointer gesture that starts inside the popup dispatches into the POPUP's
 *    document, so those listeners never fire and a drag would start and never
 *    end. Consequence, deliberate: only the panel's CONTENT is portalled. Do not
 *    portal the panel's chrome (splitter, rail button, context-menu trigger)
 *    into the popup without first making those helpers take a document.
 *
 * b. `createPanelMenu` → `ContextMenu` portals itself to `document.body` — the
 *    OPENER's body. A right-click inside the popup would open its menu in the
 *    other window. Same root cause as (a): a hard-bound `document`.
 *
 * c. Focus cannot be moved across windows. `moveFocus` calling `el.focus()` on an
 *    element in the popup focuses it *within that document* but does not raise
 *    the window; `window.focus()` is a request browsers routinely ignore. So
 *    roving keyboard focus cannot walk from a docked panel into a torn-off one.
 *    This is a browser limitation, not a fixable bug — an Electron host would
 *    provide it via `BrowserWindow.focus()`.
 *
 * d. Window PLACEMENT is a hint. `left`/`top`/`width`/`height` are honoured only
 *    for a genuine popup, and only on the primary screen unless the page holds
 *    the Window Management permission; several browsers clamp or ignore them
 *    outright. Geometry persistence below is therefore best-effort by design.
 *
 * e. `window.open` requires TRANSIENT USER ACTIVATION. `tearOff()` must be called
 *    synchronously from the click/keydown handler — after an `await` or a
 *    `setTimeout` the activation is spent and the popup is blocked. That case is
 *    reported, never swallowed.
 *
 * f. Vite HMR replaces the opener's `<style>` tags but cannot reach a module
 *    graph that is rendering into another document. Style edits are re-synced
 *    (see `syncStyles`); a hot-replaced COMPONENT is not, and the popup keeps
 *    rendering the old one until the panel is docked and torn off again.
 * ─────────────────────────────────────────────────────────────────────────────
 */
```


## § src/tearOff.tsx:95

*How often the opener checks whether a popup has gone away, ms.*

HEAD `src/tearOff.tsx:95` — 92 words. Attached to: `export const TEAR_OFF_CLOSE_POLL_MS = 400;`

```text
/**
 * How often the opener checks whether a popup has gone away, ms.
 *
 * A popup's `pagehide` is the fast path and fires for the normal close, but it is
 * NOT guaranteed — a crashed renderer, or a close during the opener's own
 * teardown, can skip it entirely. Without this poll a panel could stay marked
 * torn-off with no window to render into, which is unrecoverable from the UI.
 * 400ms is below the threshold where a user reads the re-dock as laggy while
 * still being a rounding error against the event path that normally wins.
 */
```


## § src/tearOff.tsx:126

*Distinguishes one controller's windows from another's.*

HEAD `src/tearOff.tsx:126` — 182 words. Attached to: `let nextControllerId = 0;`

```text
/**
 * Distinguishes one controller's windows from another's.
 *
 * The name used to be `prefix + panelId`, with a comment claiming that stopped two
 * groups on a page colliding. It did not: two docks holding a panel with the same
 * id — `explorer`, say, which is exactly the kind of id that repeats — produced the
 * same window name, so the second dock's tear-off ADOPTED the first's window
 * instead of opening its own. `window.open` with an existing name returns that
 * window, and `prepareDocument` then appended a second panel's chrome into a
 * document already holding the first's.
 *
 * The same shape bites a single group across an HMR remount: the old controller's
 * window survives (the opener is still alive, so the orphan watchdog does not fire)
 * and the new controller adopts it, stale content and all.
 *
 * A per-instance counter rather than a random id: it is deterministic, needs no
 * crypto, and answers the question actually being asked — "is this the same
 * controller?" — which is scoped to one document. Across a reload the counter
 * restarts, and that is correct, because the reloading document's `beforeunload`
 * closes its windows on the way out.
 */
```


## § src/tearOff.tsx:167

*Runs INSIDE the popup, in the popup's own realm, so it survives the opener*

HEAD `src/tearOff.tsx:167` — 97 words. Attached to: `const ORPHAN_WATCHDOG_SOURCE = `(function () {`

```text
/**
 * Runs INSIDE the popup, in the popup's own realm, so it survives the opener
 * dying in a way the opener's `beforeunload` cannot cover (crash, force-quit,
 * `beforeunload` skipped by the browser). Belt to `beforeunload`'s suspenders:
 * an orphan window rendering from a dead reactive graph is a frozen ghost, and
 * the user has no way to tell it apart from a live one.
 *
 * A page with a strict CSP that forbids inline script will silently drop this;
 * the opener-side `beforeunload` is still the primary mechanism, so the failure
 * mode degrades to "orphan survives an opener CRASH", not "orphan always".
 */
```


## § src/tearOff.tsx:225

*The tear-off surface, as it should eventually appear on `AccordionGroupApi`.*

HEAD `src/tearOff.tsx:225` — 70 words. Attached to: `export interface AccordionTearOffApi {`

```text
/**
 * The tear-off surface, as it should eventually appear on `AccordionGroupApi`.
 *
 * Exported as its own interface because `context.ts` is owned elsewhere; the
 * handoff note lists the literal lines to paste. A torn-off panel is deliberately
 * NOT modelled as a third open-state enum: it is orthogonal — a panel can be torn
 * off while its rail slot stays in `order`, and forcing it into `open`/`closed`
 * would make every existing predicate lie about it.
 */
```


## § src/tearOff.tsx:575

*One last sample before persisting. The poll only refreshes `rec.geometry`*

HEAD `src/tearOff.tsx:575` — 91 words. Attached to: `if (!rec.win.closed) {`

```text
    // One last sample before persisting. The poll only refreshes `rec.geometry`
    // every TEAR_OFF_CLOSE_POLL_MS, so without this a window moved or resized
    // inside that window of time — then docked — would be remembered at its
    // PREVIOUS position, and the user's last adjustment would be the one change
    // that did not stick.
    //
    // Best-effort and guarded: on the user-closed path the window is already
    // gone, and reading geometry off a closed window yields zeros or throws.
    // `sampleGeometry` rejects degenerate values on its own, so a refusal here
    // simply leaves the last good poll sample in place.
```


## § src/tearOff.tsx:684

*An opener that unloads must take its popups with it. A popup outliving its*

HEAD `src/tearOff.tsx:684` — 149 words. Attached to: `const onOpenerGone = (): void => {`

```text
/**
   * An opener that unloads must take its popups with it. A popup outliving its
   * opener still PAINTS — the DOM is real — but its reactive graph is gone, so
   * it is a frozen screenshot that looks live and accepts clicks that do
   * nothing. `beforeunload` fires for navigation, reload and close, which is the
   * full set of ways the opener's graph can die while the browser is healthy;
   * `pagehide` covers the bfcache path that `beforeunload` can skip. The popup's
   * own watchdog covers the rest — see ORPHAN_WATCHDOG_SOURCE.
   *
   * This deliberately does NOT reuse `finish`: that path defers `win.close()` to
   * a microtask so the panel's nodes can move home first, and the microtask
   * queue is not guaranteed to be drained once the document is unloading — the
   * close would simply never happen, which is the exact leak this handler
   * exists to prevent. Moving nodes home is pointless here anyway; the opener is
   * dying with them.
   */
```


## § src/tearOff.tsx:733

*Wrap a panel's content so it can be rendered into the dock OR into that*

HEAD `src/tearOff.tsx:733` — 111 words. Attached to: `/**`

```text
/**
 * Wrap a panel's content so it can be rendered into the dock OR into that
 * panel's window, without ever being rebuilt.
 *
 * There is exactly ONE `<Portal>` and its `mount` toggles — see (2). The two
 * wrappers this introduces are `display: contents` while docked, so they add no
 * box and no layout; they DO however appear in the selector chain, which is why
 * the two `.acc-content > .acc-group` rules in styles.css need widening. That
 * cost is accepted deliberately: the alternative (an inline branch swapped for a
 * Portal branch) re-evaluates the children on every tear-off and dock, throwing
 * away scroll position, text selection and in-flight edits — precisely what the
 * panel's keep-mounted-while-collapsed rule exists to preserve.
 */
```


## § src/tearOff.tsx:746

*⚠ EXPORTED BUT UNUSED — zero callers, and superseded by the mount-precedence*

HEAD `src/tearOff.tsx:746` — 63 words. Attached to: `export function TearOffOutlet(props: {`

```text
/**
 * ⚠ EXPORTED BUT UNUSED — zero callers, and superseded by the mount-precedence
 * Portal in `AccordionPanel` (a popup outranks a flyout outranks the column, all
 * through one Portal). This one knows only about the popup, so a panel using it
 * could not also fly out.
 *
 * Kept as the narrow reference implementation for a consumer that wants tear-off
 * without auto-hide. Not on any path this control takes.
 */
```
