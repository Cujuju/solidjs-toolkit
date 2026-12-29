# @cujuju/solidjs-color-picker

A TradingView-style color picker for [SolidJS](https://www.solidjs.com/) with canvas-based HSV controls, a curated palette grid, alpha/opacity support, saved custom colors, and EyeDropper API integration.

Zero dependencies beyond `solid-js` (peer dependency).

---

## Visual Layout

The picker has two modes: **Compact** (default) and **Full** (advanced).

### Compact Mode (palette grid)

![Compact Mode — TV-style palette grid with saved colors and opacity slider](docs/screenshots/compact-mode.png)

The compact mode displays:
- **Top row**: 10 grayscale swatches (white to black)
- **Main grid**: 10x7 color palette (10 hue columns, 7 shade rows — light to dark)
- **Saved colors row**: user's custom colors with a **+** button to open the full HSV picker. Right-click any saved color to delete it.
- **Opacity slider**: 0-100% alpha control with numeric input
- **Action buttons**: Cancel / Ok

The currently selected color shows a white border on its palette swatch.

### Full Mode (advanced HSV picker, opened via "+")

![Full Mode — HSV saturation/brightness canvas with hue slider](docs/screenshots/full-mode.png)

The full mode provides precision color picking:
- **Saturation/Brightness canvas**: 2D square — drag horizontally for saturation, vertically for brightness
- **Shade slider**: vertical bar for quick brightness adjustment
- **Hue rainbow slider**: horizontal bar for hue selection (0-360)
- **Hex input**: type a hex color directly (e.g., `#FF6B35`)
- **RGB input**: type comma-separated RGB values (e.g., `255, 107, 53`)
- **Eyedropper button**: pick a color from anywhere on screen (Chrome/Edge only)
- **Preview swatches**: current color vs previous color side-by-side
- **Action buttons**: Cancel / Add (saves to custom colors row)

---

## Installation

```bash
npm install @cujuju/solidjs-color-picker
# or
pnpm add @cujuju/solidjs-color-picker
# or
yarn add @cujuju/solidjs-color-picker
```

**Peer dependency:** `solid-js >= 1.7.0`

For local development, clone this repo as a SIBLING of the consuming app and
link it. A `link:` (not `file:`) keeps it a live symlink, so an edit here shows
up in the app's dev server without a re-install or a re-publish:

```json
{
  "dependencies": {
    "@cujuju/solidjs-color-picker": "link:../../solidjs-toolkit/packages/color-picker"
  }
}
```

Two things a linking consumer needs to know:

- **Run `pnpm build` here after any API change.** The `exports` map has a
  `solid` condition pointing at `src/`, so a Solid-aware bundler RUNS the
  package from source — but `types` still points at `dist/`, so the consumer's
  `tsc` reads the last build. Skip the build and a brand-new export looks
  like it does not exist.
- **Vite consumers must allow the path.** A linked package resolves outside the
  app's root, and Vite's dev server refuses to serve that by default. Add the
  sibling directory to `server.fs.allow`.

---

## Quick Start

```tsx
import { createSignal } from 'solid-js';
import { ColorSwatch } from '@cujuju/solidjs-color-picker';

function App() {
  const [color, setColor] = createSignal('#6366f1');

  return (
    <div>
      <ColorSwatch value={color()} onChange={setColor} />
      <span>Selected: {color()}</span>
    </div>
  );
}
```

---

## API Reference

### Components

#### `ColorSwatch`

Click-to-open swatch button that renders the picker via Solid's `<Portal>` into `document.body`. This escapes ancestor `transform`/`overflow` issues (e.g., modal dialogs).

```tsx
import { ColorSwatch } from '@cujuju/solidjs-color-picker';
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `value` | `string` | **required** | Current color value. Accepts hex (`#rrggbb`), 8-digit hex (`#rrggbbaa`), or `rgba()` strings. |
| `onChange` | `(v: string) => void` | **required** | Called when the user picks a new color. Returns hex or 8-digit hex (when alpha < 100). |
| `size` | `number` | `26` | Swatch button size in pixels; only the height when `fill` is set. |
| `fill` | `boolean` | `false` | Stretch the swatch to its container's width. |
| `noBorder` | `boolean` | `false` | Hide the border around the swatch button. |
| `savedColors` | `string[]` | `[]` | Array of user-saved custom color hex strings. |
| `onSavedColorsChange` | `(colors: string[]) => void` | - | Called when the saved colors list changes (add or delete). |
| `paletteRow1` | `string[]` | TV grayscale (10 colors) | Override the top grayscale row. |
| `paletteMain` | `string[]` | TV palette (70 colors) | Override the main 10x7 color grid. |
| `tokens` | `Partial<PickerTokens>` | `DEFAULT_TOKENS` | Override design tokens for theming. |
| `alpha` | `boolean` | `true` | Show the opacity control. |
| `colors` | `boolean` | `true` | Show the palette, saved colors and opacity. `false` leaves only `children` and Cancel/Ok, for pickers that edit no color. |
| `trigger` | `JSX.Element` | - | Replaces the color fill: rendered inside an unstyled opener button sized by its content. `label` becomes its tip. |
| `triggerClass` | `string` | - | Class for the opener button; with `trigger`, it owns the button's whole look. |
| `children` | `JSX.Element` | - | Extra picker sections, rendered after the opacity row, above Cancel/Ok. |
| `onOpenChange` | `(open: boolean) => void` | - | Called on each open and close; on open, snapshot what `onCancel` restores. |
| `onCancel` | `() => void` | - | Called after Cancel (button or Escape) restores the opening color. |
| `tip` | `string \| null` | `label` with `trigger`, else `value` | The opener's tip. `null` for none, e.g. when you wrap the swatch in your own tooltip. |
| `tooltip` | `ColorTooltip` | - | Renders the opener's and the picker's tips. Without it they are native `title` attributes. See [Tooltips](#tooltips). |
| `layer` | `(layer: ColorSwatchLayer) => void` | - | Called once with the picker as a layer (`open`, `panel`, `close`, `escape`), so your app can stack it with its own popovers. See [Stacking](#stacking). |

#### `CompactColorPicker`

The picker panel itself (without the swatch button or portal). Use this if you want to embed the picker inline or manage your own open/close and positioning logic.

```tsx
import { CompactColorPicker } from '@cujuju/solidjs-color-picker';
```

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| `value` | `string` | **required** | Current color value. |
| `onChange` | `(hex: string) => void` | **required** | Called on every color change (live preview). |
| `onClose` | `() => void` | **required** | Called when the user clicks OK or the picker should close. |
| `anchor` | `Element` | - | Element that opened the picker; pressing it is not an outside click, so it can toggle the picker closed. |
| `savedColors` | `string[]` | `[]` | User-saved custom colors. |
| `onSavedColorsChange` | `(colors: string[]) => void` | - | Called when saved colors change. |
| `paletteRow1` | `string[]` | TV grayscale | Override grayscale row. |
| `paletteMain` | `string[]` | TV palette | Override main grid. |
| `tokens` | `Partial<PickerTokens>` | `DEFAULT_TOKENS` | Design token overrides. |
| `alpha` | `boolean` | `true` | Show the opacity control. |
| `colors` | `boolean` | `true` | Show the palette, saved colors and opacity. |
| `children` | `JSX.Element` | - | Extra sections, rendered after the opacity row, above Cancel/Ok. |
| `onCancel` | `() => void` | - | Called after Cancel restores the opening color, before `onClose`. |
| `escapeRef` | `(escape: () => void) => void` | - | Receives the picker's Escape action (leave the custom view, else Cancel), for a host that routes Escape raised outside the picker. |
| `tooltip` | `ColorTooltip` | - | Renders the palette, "+" and full-picker tips. Without it they are native `title` attributes. |

Example: a line picker that also edits width, restoring it on Cancel:

```tsx
let widthAtOpen = width();
<ColorSwatch value={color()} onChange={setColor} label="Line"
  trigger={<LineSample color={color()} width={width()} />} triggerClass="line-trigger"
  onOpenChange={(open) => { if (open) widthAtOpen = width(); }} onCancel={() => setWidth(widthAtOpen)}>
  <WidthPicker value={width()} onChange={setWidth} />
</ColorSwatch>
```

#### Tooltips

Every tip the picker shows (opener, palette cells, "+", eyedropper, current/previous) goes through one hook. Without `tooltip` each is a native `title`. With it, no `title` is set and each target is wrapped in your component, so your app's tooltip is the only one:

```tsx
import type { ColorTooltipProps } from '@cujuju/solidjs-color-picker';

// `inName`: the target's accessible name already says `text`, so don't describe it again.
const PickerTip = (p: ColorTooltipProps) => (
  <MyTooltip text={p.text} disabled={!p.text} describe={!p.inName}>{p.children}</MyTooltip>
);

<ColorSwatch value={color()} onChange={setColor} tooltip={PickerTip} />
```

`text` is empty when a target has no tip. Render `children` once.

#### Stacking

The picker portals to `body`, so a popover it opens from sees it as outside: Escape or a press in the picker can close that popover too. `layer` hands the open picker to your app's stack, with no dependency on it:

```tsx
import { createEscapeOwner } from '@cujuju/solidjs-hooks';

<ColorSwatch value={color()} onChange={setColor}
  layer={(l) => createEscapeOwner({ open: l.open, owns: () => [l.panel()], onDismiss: l.escape })} />
```

Escape raised inside the picker still reaches its own handler first. `escape` runs that same action for an Escape raised elsewhere: it leaves the custom view, else cancels. `close` keeps the colour, as an outside press does.

#### Canvas Sub-Components

These are the individual canvas-based controls. They can be used standalone for custom picker layouts.

##### `SaturationCanvas`

2D saturation (x-axis) / brightness (y-axis) square for a given hue.

| Prop | Type | Description |
|------|------|-------------|
| `hue` | `number` | Hue angle (0-360). |
| `saturation` | `number` | Current saturation (0-100). |
| `value` | `number` | Current brightness (0-100). |
| `width` | `number` | Canvas width in pixels. |
| `height` | `number` | Canvas height in pixels. |
| `onChange` | `(s: number, v: number) => void` | Called on click/drag with new saturation and value. |

##### `HueSlider`

Horizontal rainbow bar for picking hue (0-360).

| Prop | Type | Description |
|------|------|-------------|
| `hue` | `number` | Current hue (0-360). |
| `width` | `number` | Canvas width in pixels. |
| `height` | `number` | Canvas height in pixels (recommend 14-20). |
| `onChange` | `(hue: number) => void` | Called on click/drag with new hue. |

##### `ShadeSlider`

Vertical brightness slider (top = bright, bottom = dark).

| Prop | Type | Description |
|------|------|-------------|
| `hue` | `number` | Current hue (0-360). |
| `saturation` | `number` | Current saturation (0-100). |
| `value` | `number` | Current brightness (0-100). |
| `width` | `number` | Canvas width in pixels (recommend 14-20). |
| `height` | `number` | Canvas height in pixels. |
| `onChange` | `(v: number) => void` | Called on click/drag with new brightness value. |

---

### Utility Functions

All color conversion functions are pure, dependency-free, and exported for standalone use. Every string input is read by `parseColor`, so all helpers accept the same formats.

```tsx
import { parseColor, rgbToHex, rgbToHsv, hexToHsv, hsvToHex, hsvToRgb, extractAlpha, extractBaseHex, applyAlpha, parseRgbInput } from '@cujuju/solidjs-color-picker';
```

#### `parseColor(color: string): RgbaColor | null`

Read `#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`, `rgb()` or `rgba()` (comma or space syntax; alpha as a 0-1 number or a percentage). Channels are 0-255, alpha 0-1; out-of-range parts clamp as in CSS. Returns null for anything else (named colours, `hsl()`, malformed strings).

```ts
parseColor('#f638');                  // => { r: 255, g: 102, b: 51, a: 0.533 }
parseColor('rgb(255 102 51 / 50%)');  // => { r: 255, g: 102, b: 51, a: 0.5 }
parseColor('red');                    // => null
```

#### `rgbToHex(rgb: RgbColor): string` · `rgbToHsv(rgb: RgbColor): HsvColor`

Convert RGB (0-255) to 6-digit hex, or to HSV.

#### `hexToHsv(hex: string): HsvColor`

Convert a hex color string (3, 4, 6 or 8 digits, `#` optional; alpha ignored) to HSV. Throws `TypeError` on anything that is not hex.

```ts
hexToHsv('#ff6b35');
// => { h: 18.82, s: 79.22, v: 100 }
```

#### `hsvToHex(hsv: HsvColor): string`

Convert HSV to a 6-digit hex string.

```ts
hsvToHex({ h: 210, s: 80, v: 90 });
// => "#2e73e6"
```

#### `hsvToRgb(hsv: HsvColor): { r: number; g: number; b: number }`

Convert HSV to RGB (each channel 0-255).

```ts
hsvToRgb({ h: 120, s: 100, v: 100 });
// => { r: 0, g: 255, b: 0 }
```

#### `extractAlpha(color: string): number`

Extract the alpha channel (0-100) from any `parseColor` format. Returns 100 when the string has no alpha or does not parse.

```ts
extractAlpha('#ff6b3580');  // => 50
extractAlpha('rgba(255, 107, 53, 0.5)');  // => 50
extractAlpha('rgb(255 107 53 / 50%)');  // => 50
extractAlpha('#ff6b35');  // => 100
```

#### `extractBaseHex(color: string): string`

Return the base color as lowercase 7-character hex, alpha dropped. A string `parseColor` can't read is returned trimmed and unchanged.

```ts
extractBaseHex('#ff6b3580');  // => "#ff6b35"
extractBaseHex('rgba(255, 107, 53, 0.5)');  // => "#ff6b35"
extractBaseHex('#f63');  // => "#ff6633"
```

#### `applyAlpha(hex: string, alpha: number): string`

Apply an alpha value (0-100, clamped) to a hex color. Returns 8-digit hex when alpha < 100, standard hex otherwise.

```ts
applyAlpha('#ff6b35', 50);   // => "#ff6b3580"
applyAlpha('#ff6b35', 100);  // => "#ff6b35"
```

#### `parseRgbInput(input: string): { r, g, b } | null`

Parse a comma-or-space-separated RGB string. Returns null on invalid input.

```ts
parseRgbInput('255, 107, 53');   // => { r: 255, g: 107, b: 53 }
parseRgbInput('255 107 53');     // => { r: 255, g: 107, b: 53 }
parseRgbInput('invalid');        // => null
```

#### `supportsEyeDropper: boolean`

Runtime check for the EyeDropper API (Chromium 95+).

---

### Design Tokens

```tsx
import { DEFAULT_TOKENS, SWATCH_SIZE, mergeTokens } from '@cujuju/solidjs-color-picker';
import type { PickerTokens } from '@cujuju/solidjs-color-picker';
```

#### `DEFAULT_TOKENS: PickerTokens`

The built-in dark theme tokens:

| Token | Default | Description |
|-------|---------|-------------|
| `bg` | `#1a1f2e` | Panel background |
| `bgInput` | `#252d3f` | Input field background |
| `border` | `#334155` | Border color |
| `borderHover` | `#475569` | Border hover color |
| `radius` | `8` | Panel border radius (px) |
| `radiusSm` | `4` | Small element border radius (px) |
| `pad` | `10` | Panel padding (px) |
| `gap` | `8` | Default gap between elements (px) |
| `gapSm` | `4` | Small gap (px) |
| `text` | `#e2e8f0` | Primary text color |
| `textMuted` | `#94a3b8` | Muted text color |
| `textDim` | `#475569` | Dim text color (labels) |
| `fontSizeSm` | `12` | Small font size (px) |
| `accent` | `#6366f1` | Accent/primary button color (indigo) |

#### `SWATCH_SIZE: number`

Default swatch button size: `26` pixels.

#### `mergeTokens(overrides?: Partial<PickerTokens>): PickerTokens`

Merge partial token overrides with defaults. Returns a complete `PickerTokens` object.

---

### Palette Data

```tsx
import { TV_PALETTE_ROW1, TV_PALETTE_MAIN } from '@cujuju/solidjs-color-picker';
```

#### `TV_PALETTE_ROW1: string[]`

10 grayscale colors from white to black (displayed as the top row).

#### `TV_PALETTE_MAIN: string[]`

70 colors arranged in a 10-column x 7-row grid. Colors go from light (top) to dark (bottom) across 10 hue families: red, orange, yellow, green, teal, light blue, blue, navy, purple, pink.

---

## Usage Examples

### Basic Color Picker

```tsx
import { createSignal } from 'solid-js';
import { ColorSwatch } from '@cujuju/solidjs-color-picker';

function BasicExample() {
  const [color, setColor] = createSignal('#ef5350');
  return <ColorSwatch value={color()} onChange={setColor} />;
}
```

### With Saved Colors Persistence (localStorage)

```tsx
import { createSignal } from 'solid-js';
import { ColorSwatch } from '@cujuju/solidjs-color-picker';

function PersistentExample() {
  const [color, setColor] = createSignal('#03a9f4');

  // Load saved colors from localStorage
  const [savedColors, setSavedColors] = createSignal<string[]>(
    JSON.parse(localStorage.getItem('my-saved-colors') ?? '[]')
  );

  // Persist on change
  const handleSavedColorsChange = (colors: string[]) => {
    setSavedColors(colors);
    localStorage.setItem('my-saved-colors', JSON.stringify(colors));
  };

  return (
    <ColorSwatch
      value={color()}
      onChange={setColor}
      savedColors={savedColors()}
      onSavedColorsChange={handleSavedColorsChange}
    />
  );
}
```

### With Custom Palette

```tsx
import { ColorSwatch } from '@cujuju/solidjs-color-picker';

// Brand colors only
const brandGrays = ['#ffffff', '#f5f5f5', '#e0e0e0', '#9e9e9e', '#616161', '#212121'];
const brandColors = ['#1a73e8', '#34a853', '#fbbc04', '#ea4335', '#5f6368', '#202124'];

function BrandPicker() {
  const [color, setColor] = createSignal('#1a73e8');
  return (
    <ColorSwatch
      value={color()}
      onChange={setColor}
      paletteRow1={brandGrays}
      paletteMain={brandColors}
    />
  );
}
```

### Custom Theming (Light Mode)

```tsx
import { ColorSwatch } from '@cujuju/solidjs-color-picker';
import type { PickerTokens } from '@cujuju/solidjs-color-picker';

const lightTokens: Partial<PickerTokens> = {
  bg: '#ffffff',
  bgInput: '#f1f5f9',
  border: '#e2e8f0',
  borderHover: '#cbd5e1',
  text: '#1e293b',
  textMuted: '#64748b',
  textDim: '#94a3b8',
  accent: '#3b82f6',
};

function LightPicker() {
  const [color, setColor] = createSignal('#3b82f6');
  return <ColorSwatch value={color()} onChange={setColor} tokens={lightTokens} />;
}
```

### Alpha Channel Usage

The picker automatically detects and preserves alpha values from the input color. When the user adjusts the opacity slider, the `onChange` callback receives an 8-digit hex string.

```tsx
function AlphaExample() {
  // Start with 50% opacity
  const [color, setColor] = createSignal('#ff6b3580');

  return (
    <div>
      <ColorSwatch value={color()} onChange={setColor} />
      <div style={{ background: color(), width: '100px', height: '100px' }}>
        Semi-transparent
      </div>
    </div>
  );
}
```

### Controlled Component Pattern

```tsx
function ControlledExample() {
  const [color, setColor] = createSignal('#6366f1');

  const handleChange = (newColor: string) => {
    // Validate, transform, or restrict the color
    if (newColor !== '#000000') {
      setColor(newColor);
    }
  };

  return <ColorSwatch value={color()} onChange={handleChange} />;
}
```

### Inline Picker (without swatch button)

Use `CompactColorPicker` directly for embedding the picker panel inline:

```tsx
import { CompactColorPicker } from '@cujuju/solidjs-color-picker';

function InlinePicker() {
  const [color, setColor] = createSignal('#42a5f5');
  const [isOpen, setIsOpen] = createSignal(true);

  return (
    <Show when={isOpen()}>
      <CompactColorPicker
        value={color()}
        onChange={setColor}
        onClose={() => setIsOpen(false)}
      />
    </Show>
  );
}
```

### Inside a Form

```tsx
function FormExample() {
  const [formData, setFormData] = createSignal({
    name: '',
    color: '#ef5350',
  });

  const handleSubmit = (e: Event) => {
    e.preventDefault();
    console.log('Submitted:', formData());
  };

  return (
    <form onSubmit={handleSubmit}>
      <label>
        Name:
        <input
          value={formData().name}
          onInput={(e) => setFormData(d => ({ ...d, name: e.currentTarget.value }))}
        />
      </label>

      <label>
        Color:
        <ColorSwatch
          value={formData().color}
          onChange={(c) => setFormData(d => ({ ...d, color: c }))}
        />
      </label>

      <button type="submit">Save</button>
    </form>
  );
}
```

---

## How the Canvas Controls Work

All three canvas controls (SaturationCanvas, HueSlider, ShadeSlider) follow the same pattern:

1. **Render:** On mount (and when relevant props change), the component draws a gradient on an HTML `<canvas>` element using `CanvasRenderingContext2D`.

2. **Interaction:** a primary-button `pointerdown` on the control's container (canvas and indicator alike) captures the pointer. The handler calculates the pointer position relative to the canvas bounds, converts to the appropriate color-space value, and calls `onChange`; `pointermove` continues while captured, and release ends it. Mouse, pen and touch all work, and no global listeners are added.

3. **Pointer indicator:** A CSS-positioned `<div>` overlay shows the current position (crosshair circle for saturation, vertical/horizontal pill for sliders).

### SaturationCanvas internals

Three fills layered on the canvas:
- Solid fill with the pure hue color (`hsvToHex({ h, s: 100, v: 100 })`)
- Left-to-right linear gradient: white (opaque) to white (transparent) — adds saturation
- Top-to-bottom linear gradient: black (transparent) to black (opaque) — adds brightness

### HueSlider internals

A single horizontal linear gradient with 7 color stops mapping the full 0-360 hue range: red, yellow, green, cyan, blue, magenta, red.

### ShadeSlider internals

A vertical linear gradient from the fully bright version of the current hue+saturation (top) to black (bottom).

---

## Browser Compatibility

- **All modern browsers:** Full functionality (Chrome, Firefox, Safari, Edge).
- **EyeDropper API:** Available in Chromium 95+ only (Chrome, Edge, Opera). The eyedropper button automatically hides in unsupported browsers. Detected at runtime via `supportsEyeDropper`.
- **Canvas API:** Required. All modern browsers support this.

---

## Types

All TypeScript interfaces are exported for consumer use:

```tsx
import type {
  HsvColor,           // { h: number; s: number; v: number }
  PickerTokens,       // Design token interface (14 properties)
  CtxMenuState,       // Internal context menu state
  SaturationCanvasProps,
  HueSliderProps,
  ShadeSliderProps,
  FullPickerProps,
  CompactColorPickerProps,
  ColorSwatchProps,
} from '@cujuju/solidjs-color-picker';
```

---

## License

MIT
