import { listenOutside } from './_internal/dom.js';
/** CompactColorPicker — palette grid, saved colors, opacity, consumer sections, Ok/Cancel. "+" opens FullPicker. The consumer persists saved colors. */

import { createSignal, createEffect, Show, For, children } from 'solid-js';
import type { JSX } from 'solid-js';
import type { CtxMenuState, CompactColorPickerProps } from './types.js';
import { parseColor, rgbToHex, extractBaseHex, applyAlpha } from './utils.js';
import { mergeTokens, PALETTE_SWATCH_SIZE, PALETTE_SWATCH_RADIUS } from './tokens.js';
import { TV_PALETTE_ROW1, TV_PALETTE_MAIN } from './palette.js';
import { createDraftField } from './draftField.js';
import { actionButtonStyle } from './actionButton.js';
import { FullPicker } from './FullPicker.js';
import { withTip } from './tip.js';

/** What the picker has selected: base colour (lowercase 6-digit hex) and opacity 0-100. */
interface Selection {
  hex: string;
  alpha: number;
}

/** A state Cancel restores: the selection and the value string emitted then. */
interface Checkpoint {
  selection: Selection;
  value: string;
}

/** Selection shown when `value` doesn't parse. */
const UNREADABLE_START: Selection = { hex: '#000000', alpha: 100 };
const OPAQUE = 100;
/** Palette grid columns; sets the panel width. */
const PALETTE_COLUMNS = 10;
/** Gap (px) between swatches. */
const SWATCH_GAP = 3;
const ADD_COLOR_LABEL = 'Add custom color';

function toSelection(value: string): Selection {
  const c = parseColor(value);
  if (c) return { hex: rgbToHex(c), alpha: Math.round(c.a * OPAQUE) };
  console.error(`[solidjs-color-picker] cannot read colour "${value}"; showing black until one is picked.`);
  return UNREADABLE_START;
}

export function CompactColorPicker(props: CompactColorPickerProps) {
  const row1 = () => props.paletteRow1 ?? TV_PALETTE_ROW1;
  const main = () => props.paletteMain ?? TV_PALETTE_MAIN;
  const customColors = () => props.savedColors ?? [];
  const setCustomColors = (colors: string[]) => props.onSavedColorsChange?.(colors);

  const showColors = () => props.colors !== false;
  const extraSections = children(() => props.children);
  const [showFull, setShowFull] = createSignal(false);
  // Without colour controls the value is never read, so an empty one is not an error.
  const [selection, setSelection] = createSignal(showColors() ? toSelection(props.value) : UNREADABLE_START);
  const [ctxMenu, setCtxMenu] = createSignal<CtxMenuState | null>(null);
  let containerEl: HTMLDivElement | undefined;

  // ── Selection: changes emit via `select`; Cancels restore via `restore` ──
  /** Last value emitted; initially the opening value. */
  let lastValue = props.value;
  const select = (next: Selection) => {
    setSelection(next);
    lastValue = applyAlpha(next.hex, next.alpha);
    props.onChange(lastValue);
  };
  const checkpoint = (): Checkpoint => ({ selection: selection(), value: lastValue });
  const restore = (cp: Checkpoint) => {
    setSelection(cp.selection);
    if (lastValue === cp.value) return;
    lastValue = cp.value;
    props.onChange(cp.value);
  };
  const opened = checkpoint();
  let beforeFull = opened;

  const openFull = () => { beforeFull = checkpoint(); setShowFull(true); };
  /** Restore the pre-"+" state; stay open. */
  const cancelFull = () => { restore(beforeFull); setShowFull(false); };
  /** Restore the opening state, then the consumer's; close. */
  const cancel = () => { restore(opened); props.onCancel?.(); props.onClose(); };
  const escape = () => { if (showFull()) cancelFull(); else cancel(); };
  props.escapeRef?.(escape);

  const selectHex = (color: string) => select({ ...selection(), hex: extractBaseHex(color) });
  const isSelected = (color: string) => extractBaseHex(color) === selection().hex;

  const handleAddColor = (hex: string) => {
    setCustomColors([hex, ...customColors().filter(c => c !== hex)]);
    setShowFull(false);
    selectHex(hex);
  };

  const handleDeleteColor = (color: string) => {
    setCustomColors(customColors().filter(c => c !== color));
    setCtxMenu(null);
  };

  const setAlpha = (alpha: number) => select({ ...selection(), alpha });
  const alphaField = createDraftField({
    format: () => String(selection().alpha),
    parse: (text) => {
      const n = Number(text.trim());
      return text.trim() !== '' && Number.isInteger(n) && n >= 0 && n <= OPAQUE ? n : null;
    },
    apply: setAlpha,
    live: true,
  });

  // Saved colors change only via FullPicker "Add" and the context-menu Delete.

  const handleOutsideClick = (e: MouseEvent) => {
    const target = e.target as Node;
    // Presses on the anchor are left to its own toggle.
    if (containerEl?.contains(target) || props.anchor?.contains(target)) return;
    props.onClose();
  };
  listenOutside(handleOutsideClick);

  // Focus the dialog on open and each view swap, a frame later: the popover is hidden at mount.
  createEffect(() => {
    showFull();
    requestAnimationFrame(() => containerEl?.focus({ preventScroll: true }));
  });

  const P = mergeTokens(props.tokens);
  // Shared with callers that size their own swatches (see tokens.ts).
  const SWATCH = PALETTE_SWATCH_SIZE;
  const PANEL_W = PALETTE_COLUMNS * SWATCH + (PALETTE_COLUMNS - 1) * SWATCH_GAP + P.pad * 2;
  const divider = () => <div style={{ "border-top": `1px solid ${P.border}`, "margin-bottom": `${P.gap}px` }} />;

  const Swatch = (p: { color: string; label: string; onContextMenu?: (e: MouseEvent) => void }) =>
    withTip(props.tooltip, { text: () => p.color, name: () => p.label }, (title) => (
      <button
        type="button"
        onClick={() => selectHex(p.color)}
        onContextMenu={p.onContextMenu}
        title={title()}
        aria-label={p.label}
        aria-pressed={isSelected(p.color)}
        style={{
          width: `${SWATCH}px`, height: `${SWATCH}px`, "border-radius": `${PALETTE_SWATCH_RADIUS}px`, background: p.color,
          cursor: 'pointer', "flex-shrink": '0', "box-sizing": 'border-box', padding: '0',
          border: isSelected(p.color) ? '2px solid #fff' : '1px solid rgba(255,255,255,0.15)',
        }}
      />
    ));

  return (
    <div
      ref={containerEl}
      role="dialog"
      aria-label={showFull() ? 'Custom colour' : 'Colour picker'}
      tabindex="-1"
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        escape();
      }}
    >
      <Show when={!showFull()} fallback={
        <FullPicker
          initial={beforeFull.selection.hex}
          onAdd={handleAddColor}
          onCancel={cancelFull}
          onPreview={selectHex}
          tokens={props.tokens}
          tooltip={props.tooltip}
        />
      }>
        <div style={{
          background: P.bg, border: `1px solid ${P.border}`, "border-radius": `${P.radius}px`,
          padding: `${P.pad}px`, "box-shadow": '0 8px 32px rgba(0,0,0,0.7)',
          "user-select": 'none', width: `${PANEL_W}px`, "box-sizing": 'border-box',
        }}>
          <Show when={showColors()}>
            {/* Grayscale row, then the main grid */}
            <div style={{ display: 'flex', gap: `${SWATCH_GAP}px`, "margin-bottom": '6px' }}>
              <For each={row1()}>{(c) => <Swatch color={c} label={c} />}</For>
            </div>
            <div style={{ display: 'grid', "grid-template-columns": `repeat(${PALETTE_COLUMNS}, ${SWATCH}px)`, gap: `${SWATCH_GAP}px`, "margin-bottom": '8px' }}>
              <For each={main()}>{(c) => <Swatch color={c} label={c} />}</For>
            </div>

            {divider()}

            {/* Saved colors + add button */}
            <div style={{ display: 'flex', "flex-wrap": 'wrap', gap: `${SWATCH_GAP}px`, "margin-bottom": `${P.gap}px`, "align-items": 'center' }}>
              <For each={customColors()}>{(c) => (
                <Swatch color={c} label={`Saved colour ${c}`}
                  onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setCtxMenu({ x: e.clientX, y: e.clientY, color: c }); }} />
              )}</For>
              {withTip(props.tooltip, { text: () => ADD_COLOR_LABEL, name: () => ADD_COLOR_LABEL }, (title) => (
                <button
                  type="button"
                  onClick={openFull}
                  title={title()}
                  aria-label={ADD_COLOR_LABEL}
                  style={{
                    padding: '0',
                    width: `${SWATCH}px`, height: `${SWATCH}px`, "border-radius": `${PALETTE_SWATCH_RADIUS}px`,
                    background: P.bgInput, border: `1px solid ${P.borderHover}`,
                    cursor: 'pointer', display: 'flex', "align-items": 'center', "justify-content": 'center',
                    color: P.textDim, "font-size": '16px', "line-height": '1', "flex-shrink": '0',
                  }}
                >+</button>
              ))}
            </div>

            {/* Saved-colour context menu; its backdrop is inside the dialog */}
            <Show when={ctxMenu()}>
              {(menu) => (
                <div>
                  <div style={{ position: 'fixed', inset: '0', "z-index": '9998' }} onClick={() => setCtxMenu(null)} />
                  <div style={{
                    position: 'fixed', top: `${menu().y}px`, left: `${menu().x}px`, "z-index": '9999',
                    background: P.bg, border: `1px solid ${P.border}`, "border-radius": `${P.radiusSm}px`,
                    padding: '4px 0', "box-shadow": '0 4px 16px rgba(0,0,0,0.5)', "min-width": '100px',
                  }}>
                    <div style={{ display: 'flex', "align-items": 'center', gap: '6px', padding: '4px 10px', "margin-bottom": '2px' }}>
                      <div style={{ width: '14px', height: '14px', "border-radius": '2px', background: menu().color, border: `1px solid ${P.border}`, "flex-shrink": '0' }} />
                      <span style={{ "font-size": '11px', color: P.textMuted, "font-family": 'monospace' }}>{menu().color.toUpperCase()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteColor(menu().color)}
                      style={{
                        display: 'block', width: '100%', "text-align": 'left',
                        background: 'none', border: 'none', color: '#ef4444',
                        "font-size": `${P.fontSizeSm}px`, padding: '6px 10px', cursor: 'pointer',
                      }}
                    >Delete</button>
                  </div>
                </div>
              )}
            </Show>

            {divider()}

            {/* Opacity row; hidden when `alpha` is false */}
            <Show when={props.alpha !== false}>
              <div style={{ display: 'flex', "align-items": 'center', gap: `${P.gapSm}px`, "margin-bottom": `${P.gap}px` }}>
                <span style={{ "font-size": `${P.fontSizeSm}px`, color: P.textDim, "flex-shrink": '0' }}>Opacity</span>
                <input
                  type="range"
                  min={0}
                  max={OPAQUE}
                  value={selection().alpha}
                  onInput={(e) => setAlpha(Number(e.currentTarget.value))}
                  style={{ flex: '1', "min-width": '0', "accent-color": P.accent, cursor: 'pointer' }}
                />
                <input
                  value={alphaField.text()}
                  onInput={(e) => alphaField.input(e.currentTarget.value)}
                  onBlur={alphaField.commit}
                  onKeyDown={(e) => e.key === 'Enter' && alphaField.commit()}
                  style={{
                    width: '36px', background: P.bgInput, border: `1px solid ${P.border}`,
                    "border-radius": `${P.radiusSm}px`, padding: '3px 4px', "font-size": `${P.fontSizeSm}px`,
                    color: P.text, "text-align": 'right', "font-family": 'monospace',
                    "flex-shrink": '0', "box-sizing": 'border-box',
                  }}
                />
                <span style={{ "font-size": `${P.fontSizeSm}px`, color: P.textDim, "flex-shrink": '0' }}>%</span>
              </div>
              {divider()}
            </Show>
          </Show>

          <Show when={extraSections()}>
            {extraSections()}
            {divider()}
          </Show>

          <div style={{ display: 'flex', gap: `${P.gap}px` }}>
            <button type="button" onClick={cancel} style={actionButtonStyle(P, false)}>Cancel</button>
            <button type="button" onClick={props.onClose} style={actionButtonStyle(P, true)}>Ok</button>
          </div>
        </div>
      </Show>
    </div>
  );
}
