import { children, type JSX, Show } from 'solid-js';
import { centerOffset, DOT_INSET_PX, dotTranslate } from './_internal/dotPosition.js';
import { EyeGlyphs } from './_internal/eyeGlyphs.js';

/** Larger than any pill: corners clamp to half the rendered height, whatever unit set it.
 *  `calc(height / 2)` fails for `%`, which resolves against the box's own size. */
const PILL_RADIUS = '9999px';

export interface PillToggleProps {
  enabled: boolean;
  onToggle: () => void;

  /**
   * `'pill'`: track and sliding dot. `'eye'`: an eye, slashed when off, with the same switch
   * behaviour; it ignores track, dot, icon, colour, press and indeterminate props.
   */
  appearance?: 'pill' | 'eye';

  /**
   * Renders a "mixed" state — centered dot, dimmed fill — and emits `role="checkbox"` with
   * `aria-checked="mixed"` (a switch cannot be mixed).
   * For bulk toggles over a mixed group. Loading takes precedence.
   */
  indeterminate?: boolean;

  // Sizing preset + raw overrides:
  size?: 'xs' | 'sm' | 'md' | 'lg';
  width?: number | string;
  height?: number | string;
  dotSize?: number | string;

  // Colors (inline overrides of CSS vars):
  onColor?: string;
  offColor?: string;
  dotColor?: string;

  disabled?: boolean;
  readOnly?: boolean;
  loading?: boolean;

  // Icons (rendered inside the dot):
  onIcon?: JSX.Element;
  offIcon?: JSX.Element;

  // Animation (preset + raw overrides):
  animation?: 'linear' | 'ease' | 'bounce' | 'none';
  transitionMs?: number;
  easing?: string;
  pressEffect?: 'none' | 'scale' | 'ripple';

  ariaLabel?: string;
  ariaLabelledBy?: string;
  title?: string;

  class?: string;
  style?: JSX.CSSProperties;
  dataAttr?: Record<string, string>;
}

// Size presets: [width, height]. Dot defaults to height - 4.
const SIZE_PRESETS: Record<'xs' | 'sm' | 'md' | 'lg', { w: number; h: number }> = {
  xs: { w: 24, h: 12 },
  sm: { w: 28, h: 14 },
  md: { w: 32, h: 18 },
  lg: { w: 40, h: 22 },
};

// Eye appearance: square box and glyph edge per size preset.
const EYE_SIZE_PX: Record<'xs' | 'sm' | 'md' | 'lg', number> = { xs: 16, sm: 20, md: 24, lg: 32 };

// Animation preset defaults: [transitionMs, easing]
const ANIMATION_PRESETS: Record<'linear' | 'ease' | 'bounce' | 'none', { ms: number; easing: string }> = {
  linear: { ms: 150, easing: 'linear' },
  ease:   { ms: 150, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' },
  bounce: { ms: 300, easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)' },
  none:   { ms: 0,   easing: 'linear' },
};

function toCssSize(v: number | string | undefined): string | undefined {
  if (v === undefined) return undefined;
  return typeof v === 'number' ? `${v}px` : v;
}

export function PillToggle(props: PillToggleProps): JSX.Element {
  // Read once: each read of a JSX prop builds a new tree.
  const stateIcon = children(() => (props.loading ? undefined : props.enabled ? props.onIcon : props.offIcon));
  const preset = (): { w: number; h: number } => SIZE_PRESETS[props.size ?? 'md'];
  const isEye = (): boolean => props.appearance === 'eye';
  const eyePx = (): number => EYE_SIZE_PX[props.size ?? 'md'];
  // A switch cannot be mixed, and the eye has no mixed glyph.
  const mixed = (): boolean => (props.indeterminate ?? false) && !isEye();

  const width = (): string => toCssSize(props.width) ?? `${preset().w}px`;
  const height = (): string => toCssSize(props.height) ?? `${preset().h}px`;

  // Default dot size lives in the stylesheet (height minus twice the inset, aspect-ratio 1)
  // so a percentage `height` resolves against the pill. Only an explicit dotSize is inline.
  const dotSizeValue = (): number | string | undefined => props.dotSize;
  const dotSize = (): string | undefined => toCssSize(dotSizeValue());

  const anim = (): { ms: number; easing: string } => {
    const base = ANIMATION_PRESETS[props.animation ?? 'linear'];
    return {
      ms: props.transitionMs ?? base.ms,
      easing: props.easing ?? base.easing,
    };
  };

  const inactive = (): boolean => (props.disabled ?? false) || (props.readOnly ?? false) || (props.loading ?? false);

  const handleClick = (e: MouseEvent): void => {
    e.stopPropagation();
    if (inactive()) return;
    props.onToggle();
  };

  const handleKey = (e: KeyboardEvent): void => {
    // Space toggles; Enter is deliberately inert (APG lists Enter as optional
    // for role="switch").
    // A native <button> clicks on Enter, so cancel it to keep Enter inert.
    if (e.key === 'Enter') {
      e.preventDefault();
      return;
    }
    if (e.key === ' ') {
      e.preventDefault();
      // A held key auto-repeats keydown; toggle once per press, like a native button.
      if (e.repeat || inactive()) return;
      props.onToggle();
    }
  };

  // Inputs for the pure position helpers. Percentage bases differ per axis:
  // `top` against the pill, `translateX()` against the dot's own width.

  // Dot size as `translateX()` reads it: '100%' is the dot's own width, which is
  // exactly the stylesheet-sized default dot whatever unit sized the pill.
  const dotTrackSize = (): number | string => {
    if (props.dotSize !== undefined) return props.dotSize;
    if (typeof props.height === 'string') return '100%';
    return (props.height ?? preset().h) - DOT_INSET_PX * 2;
  };

  // Tangent inset on the stadium track — identical on both axes. The
  // stylesheet-sized default dot is inset by DOT_INSET_PX by construction.
  const dotInset = (): number | string =>
    props.dotSize === undefined ? DOT_INSET_PX : centerOffset(props.height ?? preset().h, props.dotSize);

  const dotTranslateValue = (): string => dotTranslate(
    props.enabled,
    props.indeterminate ?? false,
    props.width ?? preset().w,
    dotTrackSize(),
    dotInset(),
  );

  // `top` percentages refer to the pill's rendered box, so a CSS-string height
  // (e.g. '40%', '2rem') resolves as '100%' there.
  const dotTopValue = (): string => {
    if (props.dotSize === undefined) return `${DOT_INSET_PX}px`;
    const h = typeof props.height === 'string' ? '100%' : (props.height ?? preset().h);
    return centerOffset(h, props.dotSize);
  };

  const rootStyle = (): JSX.CSSProperties => {
    if (isEye()) {
      return {
        width: `${eyePx()}px`,
        height: `${eyePx()}px`,
        '--tp-transition': `${anim().ms}ms ${anim().easing}`,
        ...(props.style ?? {}),
      };
    }
    const s: JSX.CSSProperties = {
      width: width(),
      height: height(),
      'border-radius': PILL_RADIUS,
      '--tp-transition': `${anim().ms}ms ${anim().easing}`,
      ...(props.onColor ? { '--tp-on-bg': props.onColor } : {}),
      ...(props.offColor ? { '--tp-off-bg': props.offColor } : {}),
      ...(props.dotColor ? { '--tp-dot': props.dotColor } : {}),
      ...(props.style ?? {}),
    };
    return s;
  };

  const dotStyle = (): JSX.CSSProperties => {
    const explicit = dotSize();
    return {
      ...(explicit !== undefined ? { width: explicit, height: explicit } : {}),
      // Slide via a custom property so the stylesheet owns `transform` and can
      // compose the press effect onto it — `transform` stays compositor-only,
      // where animating `left` would force layout every frame.
      top: dotTopValue(),
      '--tp-dot-x': dotTranslateValue(),
    };
  };

  return (
    <button
      type="button"
      // `switch` is binary (WAI-ARIA 1.2); only `checkbox` can expose `aria-checked="mixed"`.
      role={mixed() ? 'checkbox' : 'switch'}
      class={`ctp-root ${props.class ?? ''}`.trim()}
      style={rootStyle()}
      data-appearance={isEye() ? 'eye' : 'pill'}
      aria-checked={mixed() ? 'mixed' : props.enabled}
      aria-disabled={props.disabled ? true : undefined}
      aria-readonly={props.readOnly ? true : undefined}
      aria-busy={props.loading ? true : undefined}
      aria-label={props.ariaLabel}
      aria-labelledby={props.ariaLabelledBy}
      title={props.title}
      disabled={props.disabled}
      data-press-effect={props.pressEffect ?? 'none'}
      onClick={handleClick}
      onKeyDown={handleKey}
      {...(props.dataAttr ?? {})}
    >
      <Show when={!isEye()} fallback={<EyeGlyphs size={eyePx()} enabled={props.enabled} />}>
        <span class="ctp-dot" style={dotStyle()}>
          <Show when={props.loading}>
            <span class="ctp-spinner" aria-hidden="true" />
          </Show>
          <Show when={stateIcon()}>{stateIcon()}</Show>
        </span>
      </Show>
    </button>
  );
}
