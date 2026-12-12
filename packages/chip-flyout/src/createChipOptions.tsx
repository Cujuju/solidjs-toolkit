import { EMPTY_TRI_STATE, TriStateChip, applyTriState, type TriState } from '@cujuju/solidjs-tri-state-chip';
import { createMemo, createUniqueId, on, type Accessor, type JSX } from 'solid-js';
import type { ChipFlyoutProps, ChipFlyoutTab, ChipOption } from './types.js';

/** Multi chips toggle between unselected and included, overriding the default three-state cycle so excluded is unreachable. */
function multiNextState(current: TriState): TriState {
  return current === 'unselected' ? 'included' : 'unselected';
}

export function createChipOptions(props: ChipFlyoutProps, panelShown: Accessor<boolean>) {
  // Both copies read one index. Repeated linear lookups get expensive with large selections.
  const selection = createMemo(() => {
    const states = new Map<string, TriState>();
    const included = props.mode === 'multi' ? props.value : props.value.included;
    for (const value of included) states.set(value, 'included');
    if (props.mode === 'tri-state') {
      for (const value of props.value.excluded) {
        if (!states.has(value)) states.set(value, 'excluded');
      }
    }
    return states;
  });

  function clearAll() {
    if (props.mode === 'tri-state') {
      props.onChange({ ...EMPTY_TRI_STATE });
    } else {
      props.onChange([]);
    }
  }

  function onChipCycle(value: string, next: TriState) {
    if (props.mode === 'tri-state') {
      props.onChange(applyTriState(props.value, value, next));
    } else {
      // Multi: chip only emits 'included' or 'unselected' because we
      // pass a 2-state `nextState`. Mirror that into the string[] shape.
      if (next === 'included') {
        if (!props.value.includes(value)) {
          props.onChange([...props.value, value]);
        }
      } else {
        props.onChange(props.value.filter((x) => x !== value));
      }
    }
  }

  const counts = createMemo(() => {
    if (props.mode === 'tri-state') {
      return {
        included: props.value.included.length,
        excluded: props.value.excluded.length,
      };
    }
    return { included: props.value.length, excluded: 0 };
  });

  // Only the original layout partitions options by their state at open.
  const nonNeutralAtOpen = createMemo(
    on(() => panelShown() && !props.showActive, snapshot => snapshot ? selection() : null),
  );

  const sortedOptions = createMemo(() =>
    props.sort
      ? [...props.options].sort((a, b) => a.label.localeCompare(b.label))
      : props.options,
  );

  // Key both levels by stable strings so a refreshed page doesn't replace focused buttons.
  const groups = createMemo(() => {
    const grouped = new Map<string, ChipOption[]>();
    for (const opt of sortedOptions()) {
      const key = opt.group ?? '';
      const group = grouped.get(key);
      if (group) group.push(opt);
      else grouped.set(key, [opt]);
    }
    const hoisted = nonNeutralAtOpen();
    if (hoisted?.size) {
      for (const [key, options] of grouped) {
        grouped.set(key, [
          ...options.filter(opt => hoisted.has(opt.value)),
          ...options.filter(opt => !hoisted.has(opt.value)),
        ]);
      }
    }
    return grouped;
  });

  const byValue = createMemo(() => {
    const options = new Map<string, ChipOption>();
    if (!props.showActive) return options;
    for (const opt of props.selectedOptions ?? []) options.set(opt.value, opt);
    for (const opt of props.options) options.set(opt.value, opt);
    return options;
  });

  // ── Tab strip ───────────────────────────────────────────────────
  // Fully controlled: renders `props.tabs`, highlighting `props.activeTab` and
  // falling back to the first tab.
  const tabs = createMemo<readonly ChipFlyoutTab[]>(() => props.tabs ?? []);
  // `activeTab` is VALIDATED, not trusted: an async-fed caller can pass an id that has
  // vanished, which would leave every button `aria-selected=false` and `tabindex=-1` —
  // unreachable by keyboard.
  const activeTabId = createMemo(() => {
    const list = tabs();
    const wanted = props.activeTab;
    return wanted !== undefined && list.some((t) => t.id === wanted)
      ? wanted
      : list[0]?.id;
  });
  // One tab stop; arrows move focus directly. Keyed by tab object, as `For` is — a
  // creation-time index goes stale when `tabs` changes.
  const tabEls = new WeakMap<ChipFlyoutTab, HTMLButtonElement>();
  // Stable id base for the tab <-> tabpanel `aria-controls` /
  // `aria-labelledby` pairing. Per instance, so two flyouts on one page
  // never collide.
  const uid = createUniqueId();
  const tabDomId = (i: number) => `${uid}-tab-${i}`;
  const panelDomId = `${uid}-tabpanel`;

  /** MANUAL activation (WAI-ARIA APG): arrows/Home/End move FOCUS only. Automatic activation
   *  would re-query per keypress for a catalog-backed caller. Enter/Space arrives as a native
   *  button click. */
  function onTabKeyDown(e: KeyboardEvent, index: number): void {
    const list = tabs();
    if (list.length === 0) return;
    let next: number;
    if (e.key === 'ArrowRight') next = (index + 1) % list.length;
    else if (e.key === 'ArrowLeft') next = (index - 1 + list.length) % list.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = list.length - 1;
    else return;
    e.preventDefault();
    tabEls.get(list[next]!)?.focus();
  }

  function renderChip(value: string, source?: Accessor<ChipOption | undefined>): JSX.Element {
    const state = () => selection().get(value) ?? 'unselected';
    const option = source ?? (() => byValue().get(value));
    const label = () => option()?.label ?? value;
    const context = () => option()?.group ? `${label()} · ${option()?.group}` : label();
    // PINNED, not inherited: tri-state needs `glyph` so include-vs-exclude reads at rest,
    // `multi` takes `tint`. Inheriting let a default change silently remove the cue.
    return (
      <TriStateChip
        label={source ? label() : context()}
        ariaLabel={props.showActive ? context() : undefined}
        value={state()}
        indicator={props.mode === 'multi' ? 'tint' : 'glyph'}
        nextState={props.mode === 'multi' ? multiNextState : undefined}
        onCycle={(next) => onChipCycle(value, next)}
      />
    );
  }

  return {
    clearAll, counts, selection, byValue, sortedOptions, groups, renderChip,
    tabs, activeTabId, tabEls, tabDomId, panelDomId, onTabKeyDown,
  };
}
