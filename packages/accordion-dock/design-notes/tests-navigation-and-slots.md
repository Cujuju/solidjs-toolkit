# Navigation, panel menu and slot tests

[Design notes index](../DESIGN_NOTES.md)

## § src/__tests__/breadcrumbPath.test.ts:150

*REPLACES a test that asserted `setOpen` was never called on a leaf.*

HEAD `src/__tests__/breadcrumbPath.test.ts:150` — 123 words. Attached to: `const { group, calls } = createStubGroup({`

```text
/*
     * REPLACES a test that asserted `setOpen` was never called on a leaf.
     *
     * That was the right assertion when a leaf's controlled-ness was enforced by
     * the CALLER: closing one through the group would have dropped it from the open
     * list while its own `<Show when={props.open}>` kept painting it — a visible
     * pane the group believed closed, with a broken flex order and an orphaned
     * splitter. So this file skipped leaves, and a comment explained why.
     *
     * `setOpen` on a leaf is now a REQUEST that routes to the leaf's own
     * `requestClose` (see `PanelMeta.requestClose`), so the desync is no longer
     * something a caller can cause and the skip is gone. What this test protects is
     * that removing it did not lose the `onTruncate` report the consumer needs.
     */
```


## § src/__tests__/panelMenu.test.ts:10

*The menu's real behaviour is its ENABLE/DISABLE MATRIX — which rows exist, and*

HEAD `src/__tests__/panelMenu.test.ts:10` — 74 words. Attached to: `interface Row {`

```text
/**
 * The menu's real behaviour is its ENABLE/DISABLE MATRIX — which rows exist, and
 * which are dead in a given state. That is data, so it is asserted as data.
 *
 * The hide-vs-disable rule under test throughout: a row is HIDDEN only when the
 * capability does not exist for this panel at all, DISABLED when the capability
 * exists but the current state makes it a no-op. A menu that changes SHAPE
 * between openings hides the capability itself.
 */
```


## § src/__tests__/slotRef.test.ts:5

*`slotRef` is the contract that element registrations are undone, and undone on*

HEAD `src/__tests__/slotRef.test.ts:5` — 126 words. Attached to: `describe('slotRef', () => {`

```text
/**
 * `slotRef` is the contract that element registrations are undone, and undone only
 * by whoever actually put them there.
 *
 * It exists because Solid calls a `ref` exactly once — on creation, never on
 * unmount — so the natural spelling registers an element and then holds it
 * forever, including after it has left the document. A detached node measures as a
 * zero-size rect at the origin and swallows `.focus()` without error, so the
 * symptoms surface far from the cause (a popover in the corner of the screen, a
 * keystroke that does nothing) with a clean console.
 *
 * These are unit tests rather than browser tests deliberately: the property under
 * test is "does the cleanup run, and does it stay contained", which needs an owner
 * and a disposal, not a layout engine.
 */
```


## § src/__tests__/slotRef.test.ts:53

*THE second defect, and the reason `clear` is handed the element.*

HEAD `src/__tests__/slotRef.test.ts:53` — 109 words. Attached to: `const map = new Map<string, HTMLElement>();`

```text
/*
     * THE second defect, and the reason `clear` is handed the element.
     *
     * When one element replaces another under the same key, the OUTGOING element's
     * cleanup can run AFTER the incoming one has registered — an unconditional
     * `delete(key)` then removes the live element and the key resolves to nothing.
     *
     * Observed, not imagined: a vertical→horizontal orientation swap did exactly
     * this. The rail button mounted and registered, the outgoing vertical header
     * unmounted and cleared, and the panel was left with no activator at all — so
     * `activatorElOf` returned undefined, the flyout had no anchor and the keyboard
     * had no target. The opposite direction interleaved the other way and worked,
     * which is how it stayed hidden.
     */
```


## § src/__tests__/slotRef.test.ts:84

*THE regression test, and the reason the helper has a try/catch at all.*

HEAD `src/__tests__/slotRef.test.ts:84` — 128 words. Attached to: `const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});`

```text
/*
     * THE regression test, and the reason the helper has a try/catch at all.
     *
     * Solid unwinds an owner by walking its cleanups; an exception in one
     * abandons the walk, so every cleanup registered after it is silently
     * skipped. The first version of this helper read an id off a `<Show>`-provided
     * prop during teardown and threw a TypeError — and the cleanups that never ran
     * as a result included the tear-off controller's, so navigating away from the
     * dock left its popped-out OS windows orphaned on screen. The failure was two
     * layers from the line that threw and reported itself as nothing at all.
     *
     * `laterCleanup` stands in for that controller: it is registered AFTER the
     * throwing ref, so it is exactly what a resumed walk reaches and an abandoned
     * one does not.
     */
```


## § src/__tests__/stubGroup.ts:10

*A hand-built `AccordionGroupApi` for tests.*

HEAD `src/__tests__/stubGroup.ts:10` — 232 words. Attached to: `export interface StubPanelSpec {`

```text
/**
 * A hand-built `AccordionGroupApi` for tests.
 *
 * WHY A STUB RATHER THAN A REAL `<AccordionGroup>`
 *
 * The modules under test — the breadcrumb path, the menu's enable/disable matrix,
 * the leaf chain — are pure functions of group STATE. Rendering a real group to
 * produce that state would mean driving it through the UI (click this, drag that)
 * to reach the case being tested, so a test for "Close Others is disabled when
 * every other open panel is pinned" would spend most of its length arranging
 * pins through a renderer and would fail for reasons that have nothing to do with
 * the assertion. Stating the state directly makes each test's precondition
 * readable in one line.
 *
 * WHAT STOPS IT DRIFTING
 *
 * Two different mechanisms, for two different kinds of drift:
 *
 *   - SHAPE. `group` below is annotated `AccordionGroupApi`, so a member added,
 *     removed, renamed or re-signatured on that interface fails the build here
 *     exactly as it does in `AccordionGroup`. No discipline required.
 *   - BEHAVIOUR. This is the kind a type checker cannot see, and the answer is
 *     not to test for it but to remove it: the rules that used to be copied here
 *     (the painted order, the bulk-close exemption) now live in `visualOrder.ts`
 *     and are CALLED, so there is no second implementation to go stale.
 *
 * What remains is deliberately inert — state held in local variables, and call
 * recording. Those cannot disagree with the real group because they make no claim
 * about it.
 */
```


## § src/__tests__/stubGroup.ts:139

*The REAL rule, called — not a copy of it.*

HEAD `src/__tests__/stubGroup.ts:139` — 76 words. Attached to: `const userOrderOpenIds = (): readonly string[] =>`

```text
/**
   * The REAL rule, called — not a copy of it.
   *
   * This used to reimplement `AccordionGroup.visualOpenIds`, with a comment
   * admitting it was the one place the stub could silently drift. It could, and
   * it did: the rule gained a flying-out-panel exclusion, and nothing about a
   * stub-side copy would have failed to notice. Sharing the function removes the
   * drift as a possibility rather than as a thing to remember, which is the only
   * version of that guarantee worth having.
   */
```
