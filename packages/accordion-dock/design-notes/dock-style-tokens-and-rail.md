# Dock style tokens and rail layout

[Design notes index](../DESIGN_NOTES.md)

## § src/index.ts:1

*Every stylesheet the control needs, imported HERE and nowhere else — this*

HEAD `src/index.ts:1` — 123 words. Attached to: `import './styles.css';`

```text
/*
 * Every stylesheet the control needs, imported HERE and nowhere else — this
 * module is the only entry point, so a file missing from this list has simply
 * never been loaded by anything.
 *
 * `autoHide.css` and `rail.css` were absent until 2026-07-24: both were written,
 * both were correct, and neither had ever reached a browser. Auto-hide flyouts
 * therefore kept their docked column in the layout (the panel's `display: none`
 * lived in the unloaded file), and the rail's overflow strategies never applied,
 * so it fell back to a scrollbar in a 40px strip. Nothing failed loudly, because
 * a missing stylesheet has no error state — it just looks like a layout bug.
 *
 * Order is deliberate: `styles.css` first, so the opt-in modes that follow can
 * override it at equal specificity.
 */
```


## § src/styles.css:1

*accordion-dock (MOCK) — Visual Studio style collapsible panel dock.*

HEAD `src/styles.css:1` — 265 words. Attached to: `@layer cujuju-defaults {`

```text
/* accordion-dock (MOCK) — Visual Studio style collapsible panel dock.

   Two orientations share one state machine:
     vertical   — headers stack down, panels grow downward (classic accordion)
     horizontal — collapsed panels are buttons in a left RAIL, open panels grow
                  out to the right as columns, in the order they were opened

   CASCADE LAYERS — read this before adding a rule, and before "matching" it
   elsewhere.

   ONLY THE TOKEN BLOCK IS LAYERED. `:root` and the density overrides sit in
   `@layer cujuju-defaults`, so a consumer restating `--acc-accent` unlayered wins
   without specificity games. Every COMPONENT rule in this file — `.acc-panel`,
   `.acc-header`, the lot — is deliberately UNLAYERED.

   `--_`-prefixed names are PRIVATE — derived, group-scoped, never a host input —
   so they are declared where they are derived, outside the layered `:root` block.

   That asymmetry is load-bearing, and the comment that used to sit here did not
   say so: it claimed defaults lived in a layer, full stop. A reader took it at its
   word and wrapped `autoHide.css` in the same layer to match — at which point
   every rule in that file silently lost, because an unlayered declaration beats a
   layered one OUTRIGHT, ahead of specificity. The visible result was a flying-out
   panel whose docked column was never removed from the layout: it kept its slot
   and painted its title bar over the flyout in front of it.

   So the rule for the sibling stylesheets (`autoHide.css`, `rail.css`,
   `breadcrumb.css`) is: tokens layered, component rules unlayered, exactly as
   here. That keeps them competing with this file on specificity and source order,
   which is what "imported after styles.css so the opt-in modes can override it"
   in `index.ts` actually depends on. */
```


## § src/styles.css:36

*The panel's CONTENT box, separately from the panel itself. `transparent`*

HEAD `src/styles.css:36` — 96 words. Attached to: `--acc-content-bg: transparent;`

```text
/* The panel's CONTENT box, separately from the panel itself. `transparent`
       so the panel's own `--acc-bg` shows through and this token costs an
       existing consumer nothing — it exists for the host that wants its section
       bodies to read as a WELL the content sits in rather than as the same
       surface the chrome is drawn on. Elevation is directional: a body toned
       BELOW its contents is what makes those contents read as cards, and toning
       it ABOVE inverts that, so a host reaching for this almost always wants a
       darker value than `--acc-bg`, not a lighter one. */
```


## § src/styles.css:48

*A CLOSED panel's header, which under `appearance: cards` is the WHOLE*

HEAD `src/styles.css:48` — 92 words. Attached to: `--acc-header-bg-closed: var(--acc-header-bg);`

```text
/* A CLOSED panel's header, which under `appearance: cards` is the WHOLE
       card — there is no body behind it to carry a tone. Defaults to
       `--acc-header-bg` (the value a closed header had before this token
       existed) so the three-state header ramp is unchanged for anyone who does
       not set it. Split out because "chrome over a body" and "chrome that IS
       the card" are two different jobs for one colour, and a host toning
       `--acc-content-bg` generally wants its collapsed cards to match that
       body rather than to stay at the open header's tone. */
```


## § src/styles.css:170

*Chrome transitions — header and rail-button backgrounds, the chevron's*

HEAD `src/styles.css:170` — 163 words. Attached to: `--acc-duration: 0ms;`

```text
/* Chrome transitions — header and rail-button backgrounds, the chevron's
       rotation, badge opacity. ZERO BY DEFAULT: these fire on every hover and
       every open, so any duration at all is a tax paid continuously on the
       control's most common interactions, and a dock reads as SNAPPY or it does
       not. The transitions themselves are left declared throughout rather than
       deleted — a 0ms transition is inert, so this is a value a consumer raises
       to opt INTO motion rather than a feature that has to be rebuilt.

       Was 140ms, on the reasoning that a colour fade at that length reads as
       "instant but soft". It does; it is also 140ms of softness in front of a
       click the user has already committed to. Motion here decorates a state
       change that is already unambiguous.

       This is deliberately NOT the same decision as `--acc-open-duration`
       below, which stays non-zero because it is gated behind the `animated`
       prop — an explicit opt-in, and zeroing it would make that prop a no-op. */
```


## § src/styles.css:205

*── Density ────────────────────────────────────────────────────────────*

HEAD `src/styles.css:205` — 155 words. Attached to: `/* `.acc-flyout-host` is included because a flyout is Portal'd to <body> and so`

```text
/* ── Density ────────────────────────────────────────────────────────────
     `comfortable` IS the :root block above — there is no rule for it, because a
     second block restating the same values is the duplication this token layer
     exists to avoid.

     `compact` is a pure TOKEN OVERRIDE: not one rule below is density-aware, so
     the whole variant is this block. Roughly a 0.78 scale on the chrome, with
     two deliberate exceptions called out inline.

     Declared on the GROUP, so it beats the inherited :root value regardless of
     layers (a declaration on the element always wins over inheritance) — while
     a consumer targeting `.acc-group` unlayered still beats this, which is the
     same contract the :root defaults carry.

     KNOWN LIMIT: density INHERITS into nested groups. A nested group that
     declares `comfortable` inside a `compact` parent stays compact, because
     undoing it would mean also declaring the comfortable scale on the group —
     which would break the `:root`-override contract for every consumer. Density
     is a whole-dock choice here, not a per-level one. */
```


## § src/styles.css:300

*RTL — `railSide` is PHYSICAL and must not flip.*

HEAD `src/styles.css:300` — 175 words. Attached to: `.acc-group[data-orientation='horizontal'][data-rail-side='left']:dir(rtl) {`

```text
/* RTL — `railSide` is PHYSICAL and must not flip.
   "Dock it on the right of my screen" is a statement about the screen, not about
   reading order: the consumer picked that edge because of what else is on the
   page. `flex-direction: row` is NOT physical though — it follows `direction`,
   so under RTL a plain `row` would put the rail on the RIGHT and `row-reverse`
   on the left, silently mirroring the dock.
   Inverting the two keywords under :dir(rtl) pins the rail back to the physical
   edge the consumer asked for. Everything downstream (flex `order`, the resize
   sign in resize.ts, the physical borders below) then sees the same geometry it
   sees in LTR, so no other rule needs an RTL branch.

   `:dir()` rather than `[dir='rtl']`: it reads the element's resolved
   directionality, so it also covers `dir="auto"` and a `dir` set on any
   ancestor. It cannot see a `direction: rtl` applied from CSS alone with no
   `dir` attribute — that is the documented way to do RTL wrong (HTML requires
   the attribute), and no selector in CSS can match it. */
```


## § src/styles.css:352

*ARBITRARY CONSUMER CHILDREN (a toolbar, a status strip — anything that is not *

HEAD `src/styles.css:352` — 109 words. Attached to: `.acc-group > *:not(.acc-panel):not(.acc-rail):not(.acc-filler) {`

```text
/* ARBITRARY CONSUMER CHILDREN (a toolbar, a status strip — anything that is not a
   panel, the rail or the filler).

   Panels carry an explicit flex `order` of 1..N so the user can drag them into a
   new sequence. That silently promoted every other child to the FRONT of the
   group, because an element with no `order` sits at 0 and 0 sorts before 1 — so a
   toolbar declared last in the markup jumped above the first panel.

   The rule is: unordered content keeps its authored position relative to the
   panels, which means "after them". Just below the filler, so the filler still
   soaks up the slack at the very end. */
```


## § src/styles.css:399

*Before the columns regardless of DOM position — the columns carry positive*

HEAD `src/styles.css:399` — 69 words. Attached to: `order: -1;`

```text
/* Before the columns regardless of DOM position — the columns carry positive
     `order` values so they can sit in open-order.
     UNDER THE RAIL DIVIDER this is overridden inline by the group, which computes
     the slot after the static (pinned) columns. The declaration stays as the
     non-divider default rather than moving wholesale into JS: a dock that never
     turns the divider on should not need a script to place its rail. */
```


## § src/styles.css:453

*THE RAIL BUTTON IS SQUARE, ALWAYS — stated, never inherited. The buttons are a*

HEAD `src/styles.css:453` — 129 words. Attached to: `border-radius: 0;`

```text
/* THE RAIL BUTTON IS SQUARE, ALWAYS — stated, never inherited. The buttons are a
     flush stacked strip, and the open-panel marker below is an INSET BOX-SHADOW,
     which follows the border radius: any radius here turns the accent spine into a
     lozenge with curved ends, and abutting buttons then show a notch where two
     curves meet. A host page that rounds bare `button` elements (a very common
     reset — the StockApp shell has exactly that) would otherwise reach in and
     reshape a state indicator this control owns. Declaring 0 is the geometry the
     marker is drawn for. A host that out-specifies this still wins the cascade, so
     the consumer-side escape hatch is to exclude `.acc-rail-btn` from its own
     blanket rule — this declaration is what makes that a fix rather than a fudge. */
```


## § src/styles.css:481

*Active marker as an INSET SHADOW, not a border: it costs no layout box, so it*

HEAD `src/styles.css:481` — 65 words. Attached to: `/* STAYS PHYSICAL, and cannot be otherwise: the offsets of `box-shadow` are always`

```text
/* Active marker as an INSET SHADOW, not a border: it costs no layout box, so it
   cannot shift the label when a button activates, and flipping it to the other edge
   is a sign change rather than a second set of border/padding rules. It sits on the
   rail's OUTER edge — away from the columns — so it never reads as part of the
   column's own frame. */
```


## § src/styles.css:517

*The cap is on the LABEL'S OWN inline axis, which `writing-mode` above has*

HEAD `src/styles.css:517` — 94 words. Attached to: `max-inline-size: var(--acc-rail-label-max);`

```text
/* The cap is on the LABEL'S OWN inline axis, which `writing-mode` above has
     already turned vertical — so `max-inline-size` resolves to a height here and
     says what it means ("this much label, then ellipsis"), where `max-height`
     only said where it landed. Logical properties resolve against the ELEMENT'S
     writing mode, so this survives the element being re-rotated.
     Under RTL the inline axis of `vertical-rl` runs bottom-to-top, which is the
     correct reading direction for an RTL script rotated into the rail; that is a
     property of the writing mode, so it needs no rule of its own. */
```
