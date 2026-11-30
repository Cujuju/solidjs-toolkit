# @cujuju/solidjs-glass-menu

A glass-surfaced **menu shell** for SolidJS: an optional header (title +
optional action slot + optional close button) above a scrollable body,
painted with the `.glass-menu` surface from
[`@cujuju/solidjs-glass`](../glass).

`GlassMenu` is **purely presentational**. It paints chrome and nothing
else — it owns no positioning, no `Portal`, no open/close state, and no
dismiss lifecycle. Whatever renders a `GlassMenu` is responsible for
placing it, showing/hiding it, and dismissing it. This is deliberate:
the same shell backs titled dialogs, dropdown option lists, context
menus, and bare information panels, and each of those wants different
positioning and dismiss behaviour.

Because the root element itself carries the `.glass-menu` surface
class, **the caller can make `GlassMenu` the positioned element
directly** — no extra wrapper box between the popover and the glass.

## Install

```sh
pnpm add @cujuju/solidjs-glass-menu @cujuju/solidjs-glass
```

`@cujuju/solidjs-glass` is a peer dependency — `GlassMenu` pulls the
`.glass-menu` surface and glass tokens from it. `solid-js >=1.7.0` is
also a peer dependency.

## Quick start

```tsx
import { GlassMenu } from '@cujuju/solidjs-glass-menu';

<GlassMenu
  title="Filters"
  headerAction={<button onClick={clearAll}>Clear</button>}
  onClose={() => setOpen(false)}
>
  <FilterChips />
</GlassMenu>;
```

Stylesheets register themselves on import — there is nothing to import
manually (see [Styling](#styling)).

## Anatomy

`GlassMenu` renders this DOM. The class names are stable and global
(plain prefixed classes, not CSS-Module-hashed) so a host can target
them from its own stylesheet:

```
<div class="glass-menu|cujuju-glass-menu--plain cujuju-glass-menu [cujuju-glass-menu--overflow-visible] [caller class]">
  ├─ <div class="cujuju-glass-menu-header [cujuju-glass-menu-header--flush]">   ← only when the header is shown
  │    ├─ <div class="cujuju-glass-menu-title"> {title} </div>
  │    └─ <div class="cujuju-glass-menu-header-actions">
  │         ├─ {headerAction}
  │         └─ <button class="cujuju-glass-menu-close" aria-label="Close">×</button>   ← only when onClose is set
  │
  └─ <div class="cujuju-glass-menu-body"> {children} </div>
</div>
```

| Class | Element | Notes |
|-------|---------|-------|
| `glass-menu` | root | The surface treatment (tint / blur / border / shadow / menu-scoped token rebinds) — from `@cujuju/solidjs-glass`. Absent when `surface="plain"`. |
| `cujuju-glass-menu--plain` | root | Replaces `glass-menu` when `surface="plain"`: solid host-token background, border and text; glass's outer drop shadow. |
| `cujuju-glass-menu` | root | Layout: `display: flex; flex-direction: column; border-radius; overflow: hidden`. |
| `cujuju-glass-menu--overflow-visible` | root | Added when `overflow="visible"` — flips the root to `overflow: visible`. |
| `cujuju-glass-menu-header` | header row | `display: flex`, space-between, padded `10px 14px`, hairline `border-bottom`. Rendered **only** when a header is shown. |
| `cujuju-glass-menu-header--flush` | header row | Added when `headerDivider={false}` — removes the `border-bottom`. |
| `cujuju-glass-menu-title` | header left | `flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`: a long title truncates with an ellipsis instead of running under the actions. Always a `<div>`; block content is allowed but clipped, not wrapped. |
| `cujuju-glass-menu-header-actions` | header right | Holds `headerAction` then the close button. Always rendered (keeps the cluster right-aligned even with no title). |
| `cujuju-glass-menu-close` | close button | 22×22 button, `aria-label="Close"`. Rendered **only** when `onClose` is set. |
| `cujuju-glass-menu-body` | body | `flex: 1; min-height: 0; display: flex; flex-direction: column; overflow-y: auto`. **No padding** — see [The body is unpadded](#the-body-is-unpadded). |

### When is the header rendered?

The header row renders when **at least one** of `title`, `headerAction`,
or `onClose` is supplied. `null`, `undefined`, a boolean and the empty string
count as omitted for `title`/`headerAction`, so a `label() ?? ''` caller gets
no header. If all three are omitted, no header element is
emitted at all and `GlassMenu` is a bare glass surface wrapping
`children` — see the [headerless recipe](RECIPES.md#headerless-surface-option-list--context-menu--info-panel).

## Props

`GlassMenuProps` extends `JSX.HTMLAttributes<HTMLDivElement>` **minus
`title`** (the HTML `title` string attribute is repurposed as header
content). Every attribute not in the table below — `ref`, `style`,
`class`, `id`, `role`, `aria-*`, `data-*`, event handlers, and the
`popover` attribute via `ref` — is spread onto the root element.

| Prop | Type | Default | Notes |
|------|------|---------|-------|
| `title` | `JSX.Element?` | — | Header content, left side. A string or any node; `null`/`false`/`''` count as omitted. Omit `title` + `headerAction` + `onClose` together to drop the header row entirely. |
| `headerAction` | `JSX.Element?` | — | Node rendered in the header between the title and the close button — e.g. a "Clear" action. |
| `onClose` | `() => void`? | — | Close-button handler. The close button renders **only** when this is provided. `GlassMenu` does not close itself — this is a callback into caller-owned state. |
| `headerDivider` | `boolean?` | `true` | Hairline `border-bottom` under the header. Pass `false` for a flush header (e.g. an option list where a header-to-body rule reads as clutter). |
| `surface` | `'glass' \| 'plain'`? | `'glass'` | Panel treatment. `'plain'` is a solid panel in the host's own colours — no blur, tint or white-on-smoke palette. See [Plain surface](RECIPES.md#plain-surface--surfaceplain). |
| `overflow` | `'hidden' \| 'visible'`? | `'hidden'` | Root `overflow`. `'hidden'` clips edge-to-edge body content (full-width row hovers, etc.) to the rounded corners. `'visible'` unclips the root only: header content may paint past the surface edge. The body stays a scroll container (`overflow-y: auto` forces `overflow-x: auto`), so body descendants that must escape — submenus, popovers — need a Portal. |
| `children` | `JSX.Element?` | — | Body content. Rendered inside `.cujuju-glass-menu-body`. |
| `ref` | `HTMLDivElement \| (el) => void` | — | Forwarded to the root. Use it to measure the surface, or to set the `popover` attribute (see [recipe](RECIPES.md#as-the-positioned-popover-element)). |
| ...rest | `JSX.HTMLAttributes<HTMLDivElement>` | — | `style`, `class`, `role`, `aria-*`, `data-*`, handlers — all forwarded to the root. A caller `class` / `classList` is merged into the root's class string. Class order does not affect the cascade: at equal specificity the later stylesheet wins, so raise specificity or override the custom properties the stylesheet reads (e.g. `--radius-md`). |

## Recipes

[GlassMenu recipes](RECIPES.md)

### [Titled panel](RECIPES.md#titled-panel)

### [Headerless surface (option list / context menu / info panel)](RECIPES.md#headerless-surface-option-list--context-menu--info-panel)

### [As the positioned popover element](RECIPES.md#as-the-positioned-popover-element)

### [Scrollable body with a constrained height](RECIPES.md#scrollable-body-with-a-constrained-height)

### [Block-content title](RECIPES.md#block-content-title)

### [Internal scroll region with a pinned footer](RECIPES.md#internal-scroll-region-with-a-pinned-footer)

### [Edge-escaping children — `overflow="visible"`](RECIPES.md#edge-escaping-children--overflowvisible)

### [Plain surface — `surface="plain"`](RECIPES.md#plain-surface--surfaceplain)

## The body is unpadded

`.cujuju-glass-menu-body` has **no padding** and **no `gap`** — a padded
titled panel and an edge-to-edge option list (whose row hovers must
reach the corners) want opposite insets, so the caller owns spacing.
Two ways to supply it:

**1. A body wrapper (preferred — no coupling to internal class names):**

```tsx
<GlassMenu title="Downloads" onClose={close}>
  <div class={styles.body}>{/* sections */}</div>
</GlassMenu>
```

```css
.body { display: flex; flex-direction: column; gap: 12px; padding: 12px; }
```

**2. Target the body class** from a stylesheet scoped to the root. The
body class is stable and prefixed, but this couples your CSS to
`GlassMenu`'s internal structure:

```css
.panel :global(.cujuju-glass-menu-body) { padding: 8px; gap: 4px; }
```

## What GlassMenu does NOT do

It is presentational only. Each of these is the **caller's**
responsibility:

- **Positioning** — `GlassMenu` does not place itself. Set `position` /
  `top` / `left` (or compose `@cujuju/solidjs-anchored-popover`).
- **Portal** — it renders inline. Wrap it in a `<Portal>` if it must
  escape an `overflow`/`transform`/`backdrop-filter` ancestor.
- **Open / close state** — there is no `open` prop. `Show`-gate it, or
  toggle the `popover` attribute / `showPopover()` yourself.
- **Dismiss** — outside-click, Escape, scroll/resize dismiss all belong
  to the caller. `onClose` is only the close-button's click handler.
- **ARIA role** — the root has no implicit `role`. Pass `role` +
  `aria-*` appropriate to the use (`dialog`, `listbox`, `menu`,
  `region`, …).
- **Focus management** — focus trap, restore-on-close, roving focus are
  all caller-owned.

## Accessibility

- The close button is a real `<button type="button">` with
  `aria-label="Close"`.
- The root has **no** `role` — supply one. A purely visual panel should
  use `role="region"`/`note`, not a menu/listbox role.
- When used as a modal surface, the caller owns `aria-modal`, the focus
  trap, and focus restoration.

## Styling

`GlassMenu` registers its stylesheets as import side effects — both its
own chrome (`glass-menu.css`) and, transitively, `glass.css` from
`@cujuju/solidjs-glass`. There is nothing to import manually. (The raw
chrome stylesheet is also exported at `@cujuju/solidjs-glass-menu/styles.css`
if a build needs to order it explicitly.)

Host theme tokens are referenced with inline fallbacks, so the shell
renders standalone and themes when a host provides them:

| Token | Used for | Fallback |
|-------|----------|----------|
| `--radius-md` | root border-radius | `8px` |
| `--radius-sm` | close-button radius | `4px` |
| `--spacing-sm` | header gap | `8px` |
| `--spacing-xs` | header-actions gap | `6px` |
| `--color-border` | header divider, close-button hover bg | `rgba(255,255,255,0.18)` |
| `--color-text` | title color, close-button hover color | `rgba(255,255,255,0.95)` |
| `--color-text-secondary` | close-button color | `rgba(255,255,255,0.78)` |
| `--font-size-base` | title font size | `0.9375rem` |
| `--transition-speed` | close-button hover transition | `0.15s` |
| `--color-surface` | plain surface background | `#16213e` |
| `--glass-menu-scrollbar-thumb`, `-hover` | body scrollbar thumb | `rgba(255,255,255,0.22)` / `0.34`; plain: text colour at 22% / 34% |

On the plain surface, `--color-border` (fallback `rgba(255,255,255,0.1)`)
also draws the root border, and `--color-text` sets the root text colour.

The `.glass-menu` surface itself (the default `surface="glass"`) (tint, blur, border, shadow) is themed
through `@cujuju/solidjs-glass` — see that package's README, including
its menu-tint engine.

## TypeScript

```ts
import { GlassMenu, type GlassMenuProps, type GlassMenuSurface } from '@cujuju/solidjs-glass-menu';
```

`GlassMenuProps` is exported for callers that wrap `GlassMenu` in their
own component and want to re-expose or extend its props.

## License

MIT
