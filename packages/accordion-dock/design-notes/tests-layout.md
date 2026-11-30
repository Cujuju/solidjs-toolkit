# Layout and appearance tests

[Design notes index](../DESIGN_NOTES.md)

## § src/__tests__/appearance.test.tsx:7

*`appearance` — the CONTRACT, and honestly what of it can be tested here.*

HEAD `src/__tests__/appearance.test.tsx:7` — 137 words. Attached to: `function mount(options: {`

```text
/**
 * `appearance` — the CONTRACT, and honestly what of it can be tested here.
 *
 * WHAT THESE COVER: that the group publishes `data-appearance`, that it defaults
 * to `flush`, and — the part that actually matters — that switching to `cards`
 * changes NOTHING about behaviour. Appearance is chrome; if pin/close/collapse or
 * the flyout path differ between the two, the prop has exceeded its remit.
 *
 * WHAT THEY DO NOT COVER, deliberately and worth knowing: the card chrome itself.
 * Every cards rule lives in `styles.css`, and jsdom applies no stylesheet — a
 * `getComputedStyle` assertion here would read the initial value and pass whether
 * or not the rule exists, which is worse than no test because it would read as
 * coverage. The data attribute IS the contract the CSS keys off; that the CSS
 * keyed off it correctly is a visual check, and was done on screen.
 */
```


## § src/__tests__/columnFlex.test.ts:4

*WHO ABSORBS THE GROUP'S LEFTOVER EXTENT.*

HEAD `src/__tests__/columnFlex.test.ts:4` — 109 words. Attached to: `/** Sizes are arbitrary but distinct, so a wrong branch shows up as a wrong number`

```text
/**
 * WHO ABSORBS THE GROUP'S LEFTOVER EXTENT.
 *
 * `fill` mode divides the group's whole extent, but an explicitly-sized member is
 * fixed — so unless something is allowed to grow, the group paints a dead strip and
 * the mode has stopped meaning what it says. These pin the three answers:
 *
 *   1. Nobody declared → the TRAILING member grows. This is the historical default
 *      and every existing consumer's layout depends on it being byte-identical.
 *   2. Someone declared → that member grows and trailing does NOT. The recipient is
 *      a content question only the consumer can answer, so it is declared, never
 *      inferred from a member's role.
 *   3. Several declared → they SHARE, each from its own basis.
 */
```


## § src/__tests__/growDeclaration.test.tsx:7

*`grow` AT THE GROUP LEVEL — the part `columnFlex`'s unit tests cannot reach.*

HEAD `src/__tests__/growDeclaration.test.tsx:7` — 98 words. Attached to: `/** Explicit sizes, so every open panel is fixed and the surplus is real — the`

```text
/**
 * `grow` AT THE GROUP LEVEL — the part `columnFlex`'s unit tests cannot reach.
 *
 * `columnFlex` is a pure function and is pinned directly in `columnFlex.test.ts`.
 * What it cannot answer is where its two group-scoped inputs come from, and that
 * plumbing is where this feature can silently do nothing:
 *
 *   • `groupHasDeclaredGrower` must be derived over the OPEN members, so a CLOSED
 *     grower falls back to the trailing default instead of promising the surplus
 *     to a panel nobody can see.
 *   • The flex must actually reach the panel ELEMENT, since a declaration that
 *     never becomes a style is a no-op that reads as implemented.
 */
```


## § src/__tests__/railDivider.test.ts:10

*THE RAIL AS THE STATIC/DYNAMIC DIVIDER — contract tests.*

HEAD `src/__tests__/railDivider.test.ts:10` — 133 words. Attached to: `const NEVER = (): boolean => false;`

```text
/**
 * THE RAIL AS THE STATIC/DYNAMIC DIVIDER — contract tests.
 *
 * The rule under test is a STATE MODEL, not a layout detail: `pinned` means "opens
 * as a docked column rather than a flyout", open/closed is an independent axis,
 * and everything else — where a column paints, whether it has a rail button,
 * whether its splitter exists — is derived from that pair. So these tests assert
 * the derivation directly, over all four combinations of open × pinned, rather
 * than through a rendered group where each precondition would take a gesture to
 * arrange and could fail for reasons unrelated to the rule.
 *
 * The panel and the leaf inherit this behaviour by CALLING these functions (and
 * the test stub calls them too), which is what makes a contract test here worth
 * more than the same assertion repeated at three callsites.
 */
```


## § src/__tests__/railDivider.test.ts:294

*THE BUG: the drag committed into the panel order, `orderVisualOpen` honoured*

HEAD `src/__tests__/railDivider.test.ts:294` — 70 words. Attached to: `it('reorders the painted static sequence, not just the panel order', () => {`

```text
/**
   * THE BUG: the drag committed into the panel order, `orderVisualOpen` honoured
   * it, and `partitionAtRail` then re-sorted the static region by PIN order and
   * threw it away. Every column in an auto-hide dock is pinned, so drag-to-reorder
   * looked dead — no error, no clue, the columns simply did not move.
   *
   * These assert the COMPOSED path (reorder → repin → partition), because each
   * function was individually correct and the defect lived in how they combined.
   */
```


## § src/__tests__/railOverflow.test.ts:10

*The rail's fit algorithm.*

HEAD `src/__tests__/railOverflow.test.ts:10` — 121 words. Attached to: `/** Two macrotask turns: one for Solid to flush its effects, one for the`

```text
/**
 * The rail's fit algorithm.
 *
 * jsdom has no layout engine, so every box here is stated explicitly by the test
 * (see `mount`). That is not a limitation being worked around — it is the only
 * way to assert a fit BOUNDARY, which is exactly where this algorithm is subtle
 * and where a real browser would give numbers nobody wrote down.
 *
 * What is NOT tested here: the flicker loop the module exists to prevent. That
 * loop is a property of the measure→decide→re-measure cycle over real layout, and
 * a stubbed environment cannot reproduce it. What IS tested is the structural
 * reason it cannot happen — the decision is a pure function of three inputs
 * (button extents, rail extent, trigger extent) that hiding a button cannot
 * change.
 */
```


## § src/__tests__/resize.test.ts:5

*The splitter engine, driven through real pointer events.*

HEAD `src/__tests__/resize.test.ts:5` — 84 words. Attached to: `/** Overdrag distance past a floor that commits a collapse. Mirrors the module's`

```text
/**
 * The splitter engine, driven through real pointer events.
 *
 * The two properties worth protecting are both CONSERVATION properties, and both
 * are things the naive implementation gets wrong:
 *
 *   1. A drag moves a boundary — the pair's total never changes. The naive "just
 *      set this panel's width" version makes the dock overflow or leaves a gap.
 *   2. Clamping happens BEFORE the delta is applied, against both floors at once.
 *      Clamping after the fact is what produces the classic "the other panel keeps
 *      shrinking past its minimum" bug.
 */
```


## § src/__tests__/resize.test.ts:49

*The applied sizes, mirrored out of the signal so the fake rects can read them.*

HEAD `src/__tests__/resize.test.ts:49` — 98 words. Attached to: `let applied: Readonly<Record<string, number>> = {};`

```text
/*
   * The applied sizes, mirrored out of the signal so the fake rects can read them.
   *
   * jsdom has no layout — every real rect is zero — so the engine's DOM seeding
   * has to be faked. Faking it as a FROZEN number is the tempting version and it
   * is wrong: in a browser an element's rect reflects the size already applied to
   * it, so a second gesture starts where the first one finished. A frozen rect
   * makes every gesture start from the original extent, which silently turns any
   * test of repeated adjustment into a test of one adjustment done N times.
   */
```


## § src/__tests__/visualOrder.test.ts:4

*The two rules, tested directly.*

HEAD `src/__tests__/visualOrder.test.ts:4` — 108 words. Attached to: `/** Membership predicate from a list. Reads at the callsite like the state it`

```text
/**
 * The two rules, tested directly.
 *
 * These are CONTRACT tests, not callsite tests, and that distinction is the whole
 * point of the extraction. Before it, the painted order and the bulk-close
 * exemption existed as inline expressions in `AccordionGroup`, copied into
 * `panelMenu` and into the test stub — so the only way to assert either rule was
 * through one of its consumers, which asserts that the consumer wired the copy up
 * correctly and says nothing about whether the copies agree.
 *
 * Here there is one implementation and these are its tests. The group, the menu
 * and the stub inherit the behaviour by calling it, so their own tests can stop
 * re-checking it.
 */
```
