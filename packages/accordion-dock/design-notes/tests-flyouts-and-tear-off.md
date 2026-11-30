# Flyout and tear-off tests and setup

[Design notes index](../DESIGN_NOTES.md)

## § src/__tests__/flyoutCrossAxis.test.ts:4

*A FLYOUT MUST NEVER BE THE REASON ITS OWN CONTENT CLIPS.*

HEAD `src/__tests__/flyoutCrossAxis.test.ts:4` — 132 words. Attached to: `/** A deliberately narrow group — the sidebar case that produced the bug. */`

```text
/**
 * A FLYOUT MUST NEVER BE THE REASON ITS OWN CONTENT CLIPS.
 *
 * A docked section is as wide as the user's layout allows and may scroll; a
 * flyout is an overlay with the whole window to spend. The bug these pin: a
 * vertical flyout took the GROUP's width, so a 10-row symbol list opening out of
 * a narrow sidebar was rendered at the sidebar's width and every P/L value in it
 * was cut off behind a horizontal scrollbar.
 *
 * WHAT IS NOT COVERED HERE: the ceiling itself. It lives in `autoHide.css` as
 * `--acc-flyout-max-width`, and jsdom applies no stylesheet, so asserting it here
 * would test nothing. What IS covered is the half that decides whether the token
 * gets a chance to apply at all — vertical must NOT write an inline max-width,
 * horizontal must write `none`.
 */
```


## § src/__tests__/hoverOpenDelay.test.tsx:8

*THE HOVER-OPEN DELAY IS A HOST DECISION, and these assert the boundary between*

HEAD `src/__tests__/hoverOpenDelay.test.tsx:8` — 156 words. Attached to: `const OVERRIDE_MS = 50;`

```text
/**
 * THE HOVER-OPEN DELAY IS A HOST DECISION, and these assert the boundary between
 * the part that is and the part that is not.
 *
 * The 350ms default is sized for the horizontal RAIL, where reaching one button
 * means hovering every button above it in passing; the delay is the only thing
 * stopping that traverse from leaving a wake of overlays. A dock whose
 * activators are not on a traverse path — a two-section vertical sidebar — is
 * paying for a hazard it does not have, so the number is a prop.
 *
 * What is asserted is that the prop REPLACES the default rather than being
 * clamped, added to, or ignored, and that a nonsense value falls back to the
 * default instead of silently becoming zero. `setTimeout` treats a negative
 * delay as "next tick", so an unguarded override would turn a typo into "no
 * hover intent at all" — the exact failure the default exists to prevent, and
 * invisible when it happens.
 */
```


## § src/__tests__/tearOff.test.ts:9

*Tear-off, smoke-tested against a stubbed `window.open`.*

HEAD `src/__tests__/tearOff.test.ts:9` — 172 words. Attached to: `/** Minimum window extent the geometry sampler will accept. Anything smaller is`

```text
/**
 * Tear-off, smoke-tested against a stubbed `window.open`.
 *
 * WHAT THIS DOES AND DOES NOT PROVE
 *
 * It proves the WIRING: that a tear-off opens a window and flips the signal, that
 * a blocked popup leaves the panel docked, that every route home funnels through
 * one close path, that geometry round-trips through storage, and that an opener
 * unloading takes its popups with it. Those are the parts that can be wrong in a
 * way no typechecker sees, and until now the whole module had never been executed
 * at all — not by a test and not by a user, because no demo card set
 * `tearOffable`, so the button that calls it did not render anywhere.
 *
 * It does NOT prove the cross-document rendering works. Whether a Portal's nodes
 * survive being re-parented into a real popup document, whether cloned stylesheets
 * paint there, and whether delegated events fire in a foreign document are all
 * properties of a real browser engine. jsdom has no rendering, so a green run here
 * is necessary and not sufficient — the browser check is still owed.
 */
```


## § src/__tests__/tearOff.test.ts:150

*Regression: `syncStyles` mirrors the opener's root attributes onto the*

HEAD `src/__tests__/tearOff.test.ts:150` — 64 words. Attached to: `const { api, dispose } = mountController();`

```text
    // Regression: `syncStyles` mirrors the opener's root attributes onto the
    // popup, and its reconciliation loop removed any attribute the opener lacked
    // — including `style`. Since a normal page's <body> has no inline style, the
    // frame set moments earlier in `prepareDocument` was wiped, leaving a panel
    // that did not fill its window inside a document that scrolled.
    //
    // `0px` not `0`: the CSSOM normalises the shorthand on read.
```


## § src/__tests__/verticalAutoHide.test.tsx:7

*AUTO-HIDE IN `vertical` — the parity contract.*

HEAD `src/__tests__/verticalAutoHide.test.tsx:7` — 130 words. Attached to: `function mountGroup(options: {`

```text
/**
 * AUTO-HIDE IN `vertical` — the parity contract.
 *
 * Auto-hide was horizontal-only, on the stated reasoning that a flyout anchored
 * to a full-width header "would cover its own siblings". Covering siblings is
 * what an overlay is; the claim that would have justified the exclusion is that
 * it covers its own ACTIVATOR, and a bottom-anchored flyout does not.
 *
 * These assert the behaviour that makes the two orientations the same feature,
 * plus the ONE structural difference between them (whether the docked shell is
 * removed from the layout). They are DOM-level rather than pixel-level: jsdom has
 * no layout, so "overlays rather than reflows" is asserted as "the panel does not
 * take a docked slot and its content is not in flow" — the mechanism that
 * produces the overlay — rather than by measuring boxes that jsdom would invent.
 */
```


## § vitest.setup.ts:1

*jsdom fills for the two browser APIs this control measures with.*

HEAD `vitest.setup.ts:1` — 87 words. Attached to: `/** Minimal ResizeObserver. Records observed elements so a test can assert wiring,`

```text
/**
 * jsdom fills for the two browser APIs this control measures with.
 *
 * Both are STUBS, not polyfills, and that distinction is the point: jsdom has no
 * layout engine, so a faithful ResizeObserver is impossible — nothing would ever
 * resize. What the tests need is for the observing code to run without throwing,
 * while the SIZES come from explicit `getBoundingClientRect` stubs the test
 * controls. That keeps every fit assertion driven by numbers the test states out
 * loud, instead of by whatever jsdom happens to report (which is zero for
 * everything).
 */
```


## § vitest.setup.ts:34

*A real in-memory `Storage`.*

HEAD `vitest.setup.ts:34` — 103 words. Attached to: `class MemoryStorage implements Storage {`

```text
/**
 * A real in-memory `Storage`.
 *
 * `localStorage` arrives in this environment as a bare object with none of the
 * Storage methods on it — `localStorage.clear` is not a function — so anything
 * that persists (the group's layout, tear-off window geometry) would either throw
 * or silently no-op behind the modules' own try/catch. Silently is the dangerous
 * one: a persistence test would pass by never persisting.
 *
 * Implemented rather than mocked, because the behaviour under test IS the
 * round-trip. A `vi.fn()` pair would assert that the module called setItem, not
 * that what it wrote can be read back — and the geometry round-trip is exactly a
 * write-then-read across two controller lifetimes.
 */
```


## § vitest.setup.ts:89

*jsdom implements `MouseEvent` but not `PointerEvent` — a long-standing gap, not*

HEAD `vitest.setup.ts:89` — 91 words. Attached to: `class StubPointerEvent extends MouseEvent implements Partial<PointerEvent> {`

```text
/**
 * jsdom implements `MouseEvent` but not `PointerEvent` — a long-standing gap, not
 * a version issue. Every drag gesture in this control (splitter resize, reorder,
 * rail pan) is built on pointer events precisely because they unify mouse, touch
 * and pen, so without this nothing draggable is testable at all.
 *
 * Subclassing `MouseEvent` rather than hand-rolling an object: the coordinate
 * plumbing the resize engine actually reads (`clientX`/`clientY`, `bubbles`,
 * `currentTarget` during dispatch) is MouseEvent's, already correct, and
 * re-implementing it would be re-implementing the part most likely to be wrong.
 * Only the pointer-specific fields are added on top.
 */
```


## § vitest.setup.ts:133

*The POPOVER API, stubbed.*

HEAD `vitest.setup.ts:133` — 154 words. Attached to: `type PopoverElement = HTMLElement & { __popoverOpen?: boolean };`

```text
/**
 * The POPOVER API, stubbed.
 *
 * jsdom 24 implements neither `showPopover`/`hidePopover` nor the `[popover]`
 * top-layer behaviour, so any test that actually OPENS a flyout threw before
 * reaching its assertion — which is why auto-hide had no rendered-group coverage
 * at all until vertical needed some. The tell was that the only passing flyout
 * tests were the ones where no flyout opened.
 *
 * A STUB in the same sense as the ResizeObserver above: it makes the calls
 * succeed and keeps `:popover-open` answerable, without pretending to implement a
 * top layer jsdom has no way to paint. Tests here assert DOM STRUCTURE and group
 * STATE — that the panel is marked as flying out, that its header survives, that
 * its inline content host is hidden — none of which depend on the popover
 * actually being raised. Anything that genuinely needs the top layer belongs in a
 * browser test, which is where the horizontal flyout's own layering bug was
 * caught (see the header of `autoHide.css`).
 */
```
