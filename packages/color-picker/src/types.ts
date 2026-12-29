/**
 * Shared type definitions for cujuju-solidjs-color-picker.
 */

import type { Component, JSX } from 'solid-js';

// ── HSV color model ──────────────────────────────────────────────────────────

/** HSV color with h: 0-360, s: 0-100, v: 0-100 */
export interface HsvColor {
  h: number;
  s: number;
  v: number;
}

/** RGB color, each channel 0-255 */
export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/** RGB color plus alpha 0-1 */
export interface RgbaColor extends RgbColor {
  a: number;
}

// ── Design tokens ────────────────────────────────────────────────────────────

/** Overridable design tokens for the picker panel */
export interface PickerTokens {
  bg: string;
  bgInput: string;
  border: string;
  borderHover: string;
  radius: number;
  radiusSm: number;
  pad: number;
  gap: number;
  gapSm: number;
  text: string;
  textMuted: string;
  textDim: string;
  fontSizeSm: number;
  accent: string;
  /** Label colour on accent-filled buttons (Ok, Add). */
  textOnAccent: string;
}

// ── Tooltips ─────────────────────────────────────────────────────────────────

/** Props a consumer `tooltip` component receives for each tip the picker shows. */
export interface ColorTooltipProps {
  /** Tip text; empty when the target has none. */
  text: string;
  /** The target's accessible name already contains `text`; don't announce it again. */
  inName: boolean;
  /** The element the tip belongs to; render it once. */
  children: JSX.Element;
}

/** Renders the picker's tips in place of native `title` attributes. */
export type ColorTooltip = Component<ColorTooltipProps>;

// ── Context menu state ───────────────────────────────────────────────────────

/** Internal state for the right-click context menu on saved colors */
export interface CtxMenuState {
  x: number;
  y: number;
  color: string;
}

// ── Component props ──────────────────────────────────────────────────────────

/** Props for the SaturationCanvas sub-component */
export interface SaturationCanvasProps {
  hue: number;
  saturation: number;
  value: number;
  width: number;
  height: number;
  onChange: (s: number, v: number) => void;
}

/** Props for the HueSlider sub-component */
export interface HueSliderProps {
  hue: number;
  width: number;
  height: number;
  onChange: (hue: number) => void;
}

/** Props for the ShadeSlider sub-component */
export interface ShadeSliderProps {
  hue: number;
  saturation: number;
  value: number;
  width: number;
  height: number;
  onChange: (v: number) => void;
}

/** Props for the FullPicker (saturation/hue/shade based advanced picker) */
export interface FullPickerProps {
  /** Starting colour, 6-digit hex. */
  initial: string;
  onAdd: (hex: string) => void;
  onCancel: () => void;
  onPreview?: (hex: string) => void;
  tokens?: Partial<PickerTokens>;
  /** Renders tips; without it they are native `title` attributes. */
  tooltip?: ColorTooltip;
}

/** Props for the CompactColorPicker (main TV-palette picker panel) */
export interface CompactColorPickerProps {
  /** Current color, in any `parseColor` format */
  value: string;
  /** Callback when color changes */
  onChange: (hex: string) => void;
  /** Callback to close the picker */
  onClose: () => void;
  /** Element that opened the picker; presses on it are not outside clicks. */
  anchor?: Element;
  /** User-saved custom colors array */
  savedColors?: string[];
  /** Callback when saved colors change (add/delete) */
  onSavedColorsChange?: (colors: string[]) => void;
  /** Override the default TV palette rows (grayscale) */
  paletteRow1?: string[];
  /** Override the default TV palette (main grid) */
  paletteMain?: string[];
  /** Override design tokens */
  tokens?: Partial<PickerTokens>;
  /** Show the opacity control (default true). */
  alpha?: boolean;
  /** Show the palette, saved colours and opacity (default true). False leaves `children` and the action row. */
  colors?: boolean;
  /** Called after Cancel (button or Escape) restores the opening colour; restore the consumer's own fields here. */
  onCancel?: () => void;
  /** Receives the picker's Escape action, for a host that routes Escape raised outside the picker. */
  escapeRef?: (escape: () => void) => void;
  /** Renders tips (palette cells, "+", full-picker controls); without it they are native `title` attributes. */
  tooltip?: ColorTooltip;
  /** Extra sections, rendered after the opacity row, each above a divider. */
  children?: JSX.Element;
}

/** Props for the ColorSwatch click-to-open wrapper */
export interface ColorSwatchProps {
  /** Accessible name for the swatch button (default: "Colour <value>") */
  label?: string;
  /** Current color value */
  value: string;
  /** Callback when color changes */
  onChange: (v: string) => void;
  /** Swatch size in pixels (default: 26); the height only when `fill` is set */
  size?: number;
  /** Stretch the swatch to its container's width */
  fill?: boolean;
  /** Hide the border around the swatch */
  noBorder?: boolean;
  /** User-saved custom colors array */
  savedColors?: string[];
  /** Callback when saved colors change */
  onSavedColorsChange?: (colors: string[]) => void;
  /** Override the default TV palette rows (grayscale) */
  paletteRow1?: string[];
  /** Override the default TV palette (main grid) */
  paletteMain?: string[];
  /** Override design tokens */
  tokens?: Partial<PickerTokens>;
  /** Show the opacity control (default true). */
  alpha?: boolean;
  /** Show the palette, saved colours and opacity (default true). */
  colors?: boolean;
  /** Called on each open and close; on open, snapshot fields `onCancel` restores. */
  onOpenChange?: (open: boolean) => void;
  /** Called after Cancel restores the opening colour. */
  onCancel?: () => void;
  /** Replaces the colour fill: rendered inside an unstyled opener button sized by its content. */
  trigger?: JSX.Element;
  /** Class for the opener button; with `trigger`, it owns the button's look. */
  triggerClass?: string;
  /** Opener tip (default: `label` with `trigger`, else the value). Null for none, e.g. when the consumer tooltips the swatch itself. */
  tip?: string | null;
  /** Renders the opener's and the picker's tips; without it they are native `title` attributes. */
  tooltip?: ColorTooltip;
  /**
   * Called once at setup with the open picker as a layer, so a host can stack it with its own
   * surfaces (Escape order, outside-press dismissal) without this package depending on theirs.
   */
  layer?: (layer: ColorSwatchLayer) => void;
  /** Extra picker sections, rendered after the opacity row. */
  children?: JSX.Element;
}

/** The swatch's picker as a floating layer a host can stack. */
export interface ColorSwatchLayer {
  /** True while the picker is open. */
  open: () => boolean;
  /** The portalled picker; undefined while closed. */
  panel: () => HTMLElement | undefined;
  /** Closes it as an outside press would: the colour stays, focus returns to the swatch if it was inside. */
  close: () => void;
  /** Escape from outside the picker: does what Escape inside it does (leave the custom view, else Cancel). */
  escape: () => void;
}
