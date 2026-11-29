# @cujuju/solidjs-pill-toggle

iOS-style pill toggle for SolidJS. Icons, loading/readOnly/disabled states, press effects, `role="switch"` a11y, indeterminate ("mixed") state.

## Install

```
pnpm add @cujuju/solidjs-pill-toggle
```

Stylesheet is side-effect-imported via the entrypoint; or `import '@cujuju/solidjs-pill-toggle/styles.css'` manually.

## Usage

```tsx
import { PillToggle } from '@cujuju/solidjs-pill-toggle';
const [on, setOn] = createSignal(false);

<PillToggle
  enabled={on()}
  onToggle={() => setOn(!on())}
  size="md"
  ariaLabel="Notifications"
/>
```

## API

| Prop | Default | Description |
|---|---|---|
| `enabled` | (required) | Controlled on/off state. |
| `onToggle` | (required) | Fired on click / Space keypress. |
| `appearance` | `'pill'` | `'eye'` renders a bare eye, slashed when off (see below). |
| `indeterminate` | `false` | Renders a "mixed" visual state (centered, dimmed dot) and emits `aria-checked="mixed"` for partially-selected group toggles. `enabled` is still the prediction of what the next commit would set; consumer decides target state in `onToggle`. |
| `size` | `'md'` | `'xs'` (24×12), `'sm'` (28×14), `'md'` (32×18), `'lg'` (40×22). |
| `width`, `height`, `dotSize` | (preset) | Raw overrides. Numbers → px; strings are CSS lengths (`'2rem'`, `'50%'`, `'calc(…)'`). See the percentage note below. |
| `onColor`, `offColor`, `dotColor` | (CSS vars) | Direct color overrides. |
| `disabled` | `false` | Non-interactive, dimmed. |
| `readOnly` | `false` | Non-interactive but Tab-focusable and not dimmed to disabled level. |
| `loading` | `false` | Shows spinner inside dot. Sets `aria-busy`. |
| `onIcon`, `offIcon` | — | JSX inside the dot when `enabled` / `!enabled`. |
| `animation` | `'linear'` | `'linear'` / `'ease'` / `'bounce'` / `'none'`. |
| `transitionMs`, `easing` | (preset) | Raw animation overrides. |
| `pressEffect` | `'none'` | `'scale'` (dot briefly shrinks) or `'ripple'` (radial flash). |
| `ariaLabel`, `ariaLabelledBy`, `title` | — | a11y / tooltip. |
| `class`, `style`, `dataAttr` | — | Passthrough. |

**Percentage sizes.** A percentage `height` is fine: the dot sizes itself in CSS
(`height: calc(100% - var(--tp-dot-inset) * 2)`), so it tracks the pill's rendered
height whatever unit produced it. A percentage `width` is not: the dot slides via
`transform: translateX(…)`, where a percentage resolves against the *dot's* own
width, not the pill's — so use an absolute length for `width` (and for `height`
when you also pass an explicit `dotSize`, which is centred against it).

## Eye appearance

```tsx
<PillToggle appearance="eye" enabled={visible()} onToggle={() => setVisible(!visible())} size="xs" ariaLabel="Grid layer" />
```

A visibility switch: an eye while on, a slashed eye while off, cross-faded over the
animation's duration. Same `role="switch"`, keyboard and click-propagation behaviour
as the pill. Square box: `xs` 16 · `sm` 20 · `md` 24 · `lg` 32 px. The track, dot,
icon, colour, press-effect and `indeterminate` props do not apply. Theme it with:

```css
.my-row {
  --tp-eye-on-color: currentColor;  /* eye colour; defaults to the host text colour */
  --tp-eye-off-color: currentColor; /* slashed-eye colour */
  --tp-eye-on-opacity: 1;
  --tp-eye-off-opacity: 1;
  --tp-eye-focus-ring-offset: 1px;
  --tp-eye-focus-ring-radius: 4px;
}
```

## Animation preset defaults

| `animation` | `transitionMs` | `easing` |
|---|---|---|
| `linear` | 150 | `linear` |
| `ease` | 150 | `cubic-bezier(0.4, 0, 0.2, 1)` |
| `bounce` | 300 | `cubic-bezier(0.68, -0.55, 0.265, 1.55)` |
| `none` | 0 | — |

Explicit `transitionMs` / `easing` override the preset per-property. `prefers-reduced-motion` collapses to `none`.

## Theming

Pinned — mirrors `DOT_INSET_PX`, do not override (the stops and vertical offset
are computed from the same constant, so a CSS-only change misaligns the dot):

```css
:root { --tp-dot-inset: 2px; }
```

Declared defaults — copy and change freely:

```css
:root {
  --tp-on-bg: #10b981;
  --tp-off-bg: #334155;
  --tp-dot: #ffffff;
  --tp-disabled-opacity: 0.5;
  --tp-readonly-opacity: 0.85;
  --tp-focus-ring-offset: -1px; /* negative: the ring is inset, hugging the control */
}
```

Derived tokens — **leave these unset** unless you are overriding them. They have
no default declaration; each resolves at its use site, which is what lets the
`dotColor` / `offColor` props flow into them. Declaring one (even to its
documented value) opts that element out of the derivation permanently:

| Token | Unset resolves to |
|---|---|
| `--tp-dot-mixed` | `color-mix(in srgb, var(--tp-dot) 55%, transparent)` — tracks `dotColor`. |
| `--tp-focus-ring` | `1px solid var(--tp-focus-ring-color, …)`. |
| `--tp-focus-ring-color` | `color-mix(in srgb, var(--tp-off-bg) 45%, #fff)` — tracks `offColor`. |

## A11y

Emits `role="switch"` with `aria-checked` (`"true"` / `"false"`); while `indeterminate`, `role="checkbox"` with `aria-checked="mixed"`, since a switch has no mixed state. Space toggles; Enter is deliberately inert — the WAI-ARIA APG lists Enter as *optional* for `role="switch"`, and the native button activation is cancelled to keep the behaviour consistent. Full `:focus-visible` ring.

## License

MIT
