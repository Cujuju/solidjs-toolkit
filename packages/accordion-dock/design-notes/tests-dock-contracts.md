# DOM contract and group invariant tests

[Design notes index](../DESIGN_NOTES.md)

## § src/__tests__/domContract.test.tsx:9

*The CSS and the components must agree about NAMES.*

HEAD `src/__tests__/domContract.test.tsx:9` — 322 words. Attached to: `/*`

```text
/**
 * The CSS and the components must agree about NAMES.
 *
 * This is the single most expensive defect class in this control's history, and
 * it has the same shape every time: a stylesheet selects something no component
 * emits, so a correct rule is simply never applied. Nothing errors. There is no
 * console message, no failed build, no type error — a missing style has no
 * failure state, it just looks like a layout bug and gets diagnosed as one.
 *
 * Three shipped instances, all found by eye, none catchable by tsc:
 *
 *   - `autoHide.css` styled `.acc-panel[data-flyout='true']` to take a flying-out
 *     panel's column out of the layout, and `AccordionPanel` never set the
 *     attribute. The column kept its slot and painted its title bar over the
 *     flyout floating above it.
 *   - `rail.css` selected `[data-overflow-mode]` and the group emitted
 *     `data-overflow` — one word apart. Every overflow-strategy rule was inert, so
 *     the rail fell back to a scrollbar in a 40px strip, which is precisely what
 *     the overflow work existed to remove.
 *   - `autoHide.css` and `rail.css` were never IMPORTED at all. Both were correct
 *     and neither had ever reached a browser.
 *
 * WHAT THIS ASSERTS, AND WHY ONLY THIS DIRECTION
 *
 * Every `.acc-*` class and every `[data-*]` attribute a stylesheet SELECTS must
 * appear somewhere in the components. The reverse is deliberately not asserted:
 * emitting a name no CSS styles is legitimate and common — `data-no-drag` is a
 * behavioural marker, `data-panel-id` is a measurement hook, `acc-flyout-shell` is
 * documented as a marker with no rule of its own. Flagging those would produce a
 * test that is noisy in the safe direction and therefore gets suppressed.
 *
 * It is a text scan, not a parse. That is a real limitation and it is the reason
 * the check is scoped to name EXISTENCE rather than to selector correctness: it
 * cannot tell whether `[data-open='true']` is ever actually set to `'true'`. What
 * it can tell — and what all three defects above were — is that a name on one side
 * has no counterpart on the other.
 */
```


## § src/__tests__/domContract.test.tsx:47

*Sources are read through Vite's own `import.meta.glob`, not through `node:fs`.*

HEAD `src/__tests__/domContract.test.tsx:47` — 91 words. Attached to: `const CSS_SOURCES = import.meta.glob('../*.css', {`

```text
/*
 * Sources are read through Vite's own `import.meta.glob`, not through `node:fs`.
 *
 * Two reasons, in order of weight. The playground's tsconfig carries no Node
 * types, so `readFileSync`/`__dirname` typecheck-fail even while the test passes —
 * and a test that only runs green in one of the two checks is a test someone will
 * eventually delete. Second, the glob is resolved by the same bundler that builds
 * the control, so "which files are in this directory" is answered by the tool that
 * actually decides it rather than by a directory walk that can drift from it.
 */
```


## § src/__tests__/domContract.test.tsx:75

*One dock exercising every element the derived pairs name.*

HEAD `src/__tests__/domContract.test.tsx:75` — 105 words. Attached to: `function renderFixture(): { querySelectorAll: (s: string) => NodeListOf<Element>; cleanup: () => void } {`

```text
/**
 * One dock exercising every element the derived pairs name.
 *
 * `horizontal` because that is the configuration with a rail and an overflow mode;
 * a badge because `.acc-badge` only exists when a panel declares one; a leaf and a
 * `<Breadcrumb>` because `.acc-breadcrumb-crumb[data-leaf]` is styled and neither
 * appears otherwise.
 *
 * `autoHide` is deliberately OFF. jsdom does not implement the `:popover-open`
 * pseudo-class, so rendering an open flyout throws inside the popover primitive.
 * That costs nothing here: `data-flyout` is emitted unconditionally as
 * `'true'`/`'false'`, so the pair under test is present in the docked state too,
 * and the flyout's own geometry is covered by the browser suite where a real
 * popover exists.
 */
```


## § src/__tests__/domContract.test.tsx:119

*Comments are stripped from BOTH sides before matching.*

HEAD `src/__tests__/domContract.test.tsx:119` — 64 words. Attached to: `function stripComments(source: string, kind: 'css' | 'ts'): string {`

```text
/** Comments are stripped from BOTH sides before matching.
 *
 *  Not a detail: this file's own module comment names `data-overflow`, the
 *  misspelling from the second defect above, and `AccordionGroup` documents it at
 *  the site of the fix. A scan that counted comments would find that name "emitted"
 *  and pass a stylesheet still selecting it — the check would be satisfied by the
 *  very prose describing the bug. */
```


## § src/__tests__/domContract.test.tsx:176

*The name scan above is necessary and not sufficient, and the gap is worth*

HEAD `src/__tests__/domContract.test.tsx:176` — 133 words. Attached to: `const CSS_COMPOUND_PAIRS: readonly (readonly [string, string])[] = (() => {`

```text
/**
 * The name scan above is necessary and not sufficient, and the gap is worth
 * stating exactly: it asks whether a name exists ANYWHERE in the components, not
 * whether it is on the element the CSS targets.
 *
 * That is precisely the shape of the `data-flyout` defect. The attribute was
 * emitted — by the rail BUTTON — while `autoHide.css` selected it on the
 * `.acc-panel`, so a text scan finds the name present and passes. Simulated
 * against this file: removing `data-flyout` from `AccordionPanel` leaves all four
 * name-scan assertions green.
 *
 * So this block closes it by rendering a dock and asking the question of the DOM.
 * The pairs are DERIVED from the stylesheets — every compound selector of the form
 * `.acc-thing[data-attr]` — rather than listed by hand, so a rule added tomorrow
 * is checked without anyone remembering to add it here.
 */
```


## § src/__tests__/domContract.test.tsx:331

*The cascade-layer split: TOKENS layered, COMPONENT RULES unlayered.*

HEAD `src/__tests__/domContract.test.tsx:331` — 139 words. Attached to: `describe('cascade layers', () => {`

```text
/**
 * The cascade-layer split: TOKENS layered, COMPONENT RULES unlayered.
 *
 * This is the one architectural rule in the stylesheets, and breaking it is
 * completely silent — an unlayered declaration beats a layered one OUTRIGHT, ahead
 * of specificity, so a component rule that moves into the layer does not become
 * weaker in some measurable way, it simply stops applying.
 *
 * It has already happened. `autoHide.css` was wrapped in `@layer cujuju-defaults`
 * to "match styles.css", on the strength of a header comment that said defaults
 * live in a layer without mentioning that only the TOKEN block does. Every rule in
 * the file lost, and the one that mattered —
 * `.acc-panel[data-flyout='true'] { display: none }` — meant a flying-out panel's
 * docked column was never removed from the layout, so it kept its slot and painted
 * its title bar over the flyout in front of it. Found by eye, in a screenshot.
 */
```


## § src/__tests__/domContract.test.tsx:370

*A rule counts as a COMPONENT rule by what it DECLARES, not by what it*

HEAD `src/__tests__/domContract.test.tsx:370` — 103 words. Attached to: `const offenders: string[] = [];`

```text
/*
     * A rule counts as a COMPONENT rule by what it DECLARES, not by what it
     * selects. That distinction is the whole test.
     *
     * The naive version — "any `.acc-*` selector inside a layer" — flags
     * `:is(.acc-group, .acc-flyout-host)[data-density='compact']`, which is a token
     * override: it selects a class because density is set as an attribute on the
     * group (and restated on the Portal'd flyout host, which escapes the group's
     * scope), and it declares nothing but `--acc-*`. That rule BELONGS in the layer
     * for the same reason `:root` does — a consumer overriding a density token
     * unlayered should win.
     *
     * So: a rule inside a layer may declare custom properties only.
     */
```


## § src/__tests__/groupInvariants.test.tsx:13

*The group's INVARIANTS, tested at the level they are enforced.*

HEAD `src/__tests__/groupInvariants.test.tsx:13` — 74 words. Attached to: `/**`

```text
/**
 * The group's INVARIANTS, tested at the level they are enforced.
 *
 * Each of these was violated by exactly one writer while three others honoured
 * it, which is the signature of a rule enforced at callsites instead of at the
 * one place the state is written. So these tests drive the API rather than the
 * UI: the question is not "does clicking work" but "can any entry point produce
 * a state the group says is impossible".
 */
```


## § src/__tests__/groupInvariants.test.tsx:272

*THE defect. Editing the list directly left the leaf painting — its own*

HEAD `src/__tests__/groupInvariants.test.tsx:272` — 69 words. Attached to: `const g = mountWithLeaf();`

```text
/*
     * THE defect. Editing the list directly left the leaf painting — its own
     * `<Show>` reads `props.open`, which nothing had changed — while the group
     * believed it closed: a pane on screen with a broken flex `order` and a
     * splitter that could not find its neighbour.
     *
     * It used to be prevented by the CALLER: `breadcrumbPath` skipped leaves and a
     * comment explained why. Every other caller was one `setOpen` away from the
     * desync.
     */
```


## § src/__tests__/groupInvariants.test.tsx:381

*THE regression test. This direction lost the activator ENTIRELY: the rail*

HEAD `src/__tests__/groupInvariants.test.tsx:381` — 69 words. Attached to: `const g = mountSwappable();`

```text
/*
     * THE regression test. This direction lost the activator ENTIRELY: the rail
     * button mounted and registered, then the outgoing vertical header's cleanup
     * ran an unconditional delete and removed it. `activatorElOf` returned
     * undefined, so the flyout had no anchor and the keyboard had no target.
     *
     * The other direction happened to interleave the other way and worked, which is
     * exactly why both are asserted — testing one would have passed against the bug.
     */
```
