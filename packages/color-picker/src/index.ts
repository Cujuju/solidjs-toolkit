/** Public API of @cujuju/solidjs-color-picker. */

// ── Components ───────────────────────────────────────────────────────────────
export { ColorSwatch } from './ColorSwatch.js';
export { CompactColorPicker } from './ColorPicker.js';

// ── Canvas sub-components ────────────────────────────────────────────────────
export { SaturationCanvas } from './canvas/SaturationCanvas.js';
export { HueSlider } from './canvas/HueSlider.js';
export { ShadeSlider } from './canvas/ShadeSlider.js';

// ── Color conversion utilities ───────────────────────────────────────────────
export {
  parseColor,
  rgbToHex,
  rgbToHsv,
  hexToHsv,
  hsvToHex,
  hsvToRgb,
  extractAlpha,
  extractBaseHex,
  applyAlpha,
  parseRgbInput,
  supportsEyeDropper,
} from './utils.js';

// ── Design tokens ────────────────────────────────────────────────────────────
export {
  DEFAULT_TOKENS,
  SWATCH_SIZE,
  PALETTE_SWATCH_SIZE,
  PALETTE_SWATCH_RADIUS,
  mergeTokens,
} from './tokens.js';

// ── Palette data ─────────────────────────────────────────────────────────────
export { TV_PALETTE_ROW1, TV_PALETTE_MAIN } from './palette.js';

// ── Types ────────────────────────────────────────────────────────────────────
export type {
  HsvColor,
  RgbColor,
  RgbaColor,
  PickerTokens,
  CtxMenuState,
  SaturationCanvasProps,
  HueSliderProps,
  ShadeSliderProps,
  FullPickerProps,
  CompactColorPickerProps,
  ColorSwatchProps,
  ColorSwatchLayer,
  ColorTooltip,
  ColorTooltipProps,
} from './types.js';
