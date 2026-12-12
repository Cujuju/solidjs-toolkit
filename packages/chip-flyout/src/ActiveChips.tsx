import { createEffect, createMemo, createSignal, For, onCleanup, Show, type JSX } from 'solid-js';
import { isServer } from 'solid-js/web';
import type { createChipOptions } from './createChipOptions.js';

type Options = ReturnType<typeof createChipOptions>;

export function ActiveChips(props: { options: Options; multi: boolean }): JSX.Element {
  const [query, setQuery] = createSignal('');
  let list: HTMLDivElement | undefined;

  // Prepend new selections. Changing polarity must leave the same button in place.
  const order = createMemo<{ values: string[]; added: boolean }>(previous => {
    const selected = props.options.selection();
    const known = new Set(previous.values);
    const added = [...selected.keys()].filter(value => !known.has(value));
    const retained = previous.values.filter(value => selected.has(value));
    return { values: [...added, ...retained], added: added.length > 0 };
  }, { values: [], added: false });

  createEffect(() => {
    const { values, added } = order();
    if (added || !values.length) {
      setQuery('');
      if (list) list.scrollTop = 0;
    }
  });

  const visible = createMemo(() => {
    const search = query().trim().toLocaleLowerCase();
    if (!search) return order().values;
    return order().values.filter(value => {
      const option = props.options.byValue().get(value);
      return [option?.label ?? value, option?.group].some(text => text?.toLocaleLowerCase().includes(search));
    });
  });

  // One tab stop for the toolbar, even with hundreds of selected values.
  const [focused, setFocused] = createSignal<string>();
  const tabStop = createMemo(() => {
    const value = focused();
    return value !== undefined && visible().includes(value) ? value : visible()[0];
  });

  function navigate(event: KeyboardEvent) {
    const target = event.target;
    if (!(target instanceof HTMLButtonElement) || !list) return;
    let next: Element | null;
    switch (event.key) {
      case 'Home': next = list.firstElementChild; break;
      case 'End': next = list.lastElementChild; break;
      case 'ArrowRight': next = target.nextElementSibling; break;
      case 'ArrowLeft': next = target.previousElementSibling; break;
      default: return;
    }
    event.preventDefault();
    if (next instanceof HTMLElement) next.focus();
  }

  function activeChip(value: string): JSX.Element {
    const chip = props.options.renderChip(value, true);
    if (isServer || !(chip instanceof HTMLButtonElement)) return chip;
    chip.onfocus = () => setFocused(value);
    createEffect(() => { chip.tabIndex = tabStop() === value ? 0 : -1; });
    onCleanup(() => {
      if (!list?.isConnected || !chip.matches(':focus')) return;
      const neighbor = chip.nextElementSibling ?? chip.previousElementSibling;
      (neighbor instanceof HTMLElement ? neighbor : list).focus();
    });
    return chip;
  }

  return (
    <div class="cujuju-cf-active" role="group" aria-label="Active">
      <div class="cujuju-cf-active-heading">
        <strong>Active</strong>
        <span class="cujuju-cf-badge cujuju-cf-badge--included">+{props.options.counts().included}</span>
        <Show when={!props.multi}>
          <span class="cujuju-cf-badge cujuju-cf-badge--excluded">−{props.options.counts().excluded}</span>
        </Show>
        <input
          type="search"
          class="cujuju-cf-find"
          aria-label="Find active options"
          placeholder="Find active…"
          value={query()}
          onInput={e => {
            setQuery(e.currentTarget.value);
            if (list) list.scrollTop = 0;
          }}
        />
      </div>
      <div
        ref={list}
        class="cujuju-cf-chips cujuju-cf-active-list"
        role="toolbar"
        aria-label="Active options"
        tabIndex={-1}
        onKeyDown={navigate}
      >
        <For each={visible()} fallback={
          <span class="cujuju-cf-status">
            {order().values.length ? 'No matching active options.' : 'Selected options appear here.'}
          </span>
        }>{activeChip}</For>
      </div>
    </div>
  );
}
