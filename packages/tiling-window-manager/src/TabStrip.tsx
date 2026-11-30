import { createEffect, createMemo, createSignal, For, on, onCleanup, Show, untrack, type Accessor, type JSX } from 'solid-js';
import { createTabDrag, type TabStripDragOptions } from './_internal/createTabDrag.js';
import { planTabFold, tabShowsName, type TabFold, type TabWidths } from './tabStripFold.js';
import type { TileContext } from './tileContext.js';

/** Space between a tab's icon and its name; it folds away with the name. */
const ICON_NAME_GAP_PX = 6;
/** Width the More tabs button takes before it has been measured; matches `.twm-tab-more` in styles.css. */
const MORE_BUTTON_PX = 24;

export interface TabStripMoreControls {
  ids: Accessor<readonly string[]>;
  activeId: Accessor<string | undefined>;
  open: Accessor<boolean>;
  toggle: () => void;
  close: () => void;
  select: (id: string) => void;
  /** The tablist's visual bounds, for positioning the menu. */
  anchor: () => DOMRect | undefined;
}

export interface TabStripProps {
  tile: TileContext;
  label: (id: string) => JSX.Element;
  /** With icons, names fold away (inactive first) when the strip runs out of room. */
  icon?: (id: string) => JSX.Element;
  class?: string;
  /** Width available from the host. Null keeps all names visible. */
  room?: Accessor<number | null>;
  /** Controls after the tablist. Their layout width counts toward folding. */
  trailing?: () => JSX.Element;
  listProps?: Pick<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'aria-label'>;
  tabProps?: (id: string) => Pick<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'id' | 'class' | 'aria-controls'>;
  /** Wraps the icon and label inside the tab button. */
  wrapTab?: (id: string, showName: Accessor<boolean>, content: JSX.Element) => JSX.Element;
  more?: {
    /** Trigger width in pixels, including while the trigger is absent. */
    width: (strip: HTMLElement) => number;
    /** Renders the More control and owns dismissal of its menu. */
    render: (controls: TabStripMoreControls) => JSX.Element;
  };
  drag?: TabStripDragOptions;
  scrollActiveTab?: boolean;
}

/** The tabs of a tile's group, for its header: click or arrow keys select, drag along reorders, drag off docks. */
export function TabStrip(props: TabStripProps) {
  let strip: HTMLDivElement | undefined;
  let list: HTMLDivElement | undefined;
  let trailing: HTMLDivElement | undefined;
  const buttons = new Map<string, { button: HTMLElement; name: HTMLElement }>();
  const [widths, setWidths] = createSignal<{ room: number | null; tabs: TabWidths[]; trailing: number; more: number } | null>(null);
  const [fold, setFold] = createSignal<TabFold>('full');
  const [scrolls, setScrolls] = createSignal(false);
  const [menu, setMenu] = createSignal(false);
  let moreButton: HTMLButtonElement | undefined;
  let menuEl: HTMLDivElement | undefined;

  const group = () => props.tile.tabs();
  const { ids, draggedId, press, consumeClick } = createTabDrag({
    group,
    list: () => list,
    button: (id) => buttons.get(id)?.button,
    options: () => props.drag,
  });
  const activeId = createMemo(() => { const g = group(); return g ? g.ids[g.active] : undefined; });

  const measure = () => {
    if (!strip || !list || !props.icon) return;
    const showing = untrack(fold);
    const tabs = ids().flatMap((id) => {
      const el = buttons.get(id);
      if (!el) return [];
      const active = id === untrack(activeId);
      const compact = el.button.offsetWidth - el.name.offsetWidth - (tabShowsName(showing, active) ? ICON_NAME_GAP_PX : 0);
      return [{ compact, full: compact + ICON_NAME_GAP_PX + el.name.scrollWidth, active }];
    });
    const corner = parseFloat(getComputedStyle(list).paddingInlineEnd) || 0;
    setWidths({
      room: strip.clientWidth || null,
      tabs,
      trailing: corner + (trailing?.offsetWidth ?? 0),
      more: props.more ? props.more.width(strip) : moreButton?.offsetWidth || MORE_BUTTON_PX,
    });
    setScrolls(list.scrollWidth > list.clientWidth);
  };
  const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : undefined;
  onCleanup(() => {
    observer?.disconnect();
    strip = list = trailing = undefined;
  });
  let measureQueued = false;
  const scheduleMeasure = () => {
    if (measureQueued) return;
    measureQueued = true;
    queueMicrotask(() => {
      measureQueued = false;
      measure();
    });
  };
  createEffect(() => {
    const measured = widths();
    const room = props.room ? props.room() : measured?.room ?? null;
    setFold(measured ? planTabFold({ room, tabs: measured.tabs, trailing: measured.trailing, foldControl: measured.more, previous: untrack(fold) }) : 'full');
  });
  createEffect(on(group, scheduleMeasure));
  createEffect(() => {
    const id = activeId();
    if (id !== undefined && props.scrollActiveTab) {
      queueMicrotask(() => buttons.get(id)?.button.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }));
    }
  });
  // A press outside the open menu closes it.
  createEffect(() => {
    if (props.more || !menu()) return;
    const close = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!menuEl?.contains(target) && !moreButton?.contains(target)) setMenu(false);
    };
    window.addEventListener('pointerdown', close, true);
    onCleanup(() => window.removeEventListener('pointerdown', close, true));
  });
  // The group that saw the menu open hears it close, even after this tile leaves the group.
  let reportMenu: ((open: boolean) => void) | undefined;
  createEffect(on(menu, (open) => {
    if (open) reportMenu = group()?.menuChanged;
    reportMenu?.(open);
    if (!open) reportMenu = undefined;
  }, { defer: true }));
  onCleanup(() => reportMenu?.(false));

  const select = (id: string) => {
    const g = group();
    const index = g?.ids.indexOf(id) ?? -1;
    if (!g || index < 0) return;
    const workspace = strip?.closest('.twm');
    g.select(index);
    // Selection can unmount this strip, so locate the workspace before selecting.
    const shown = [...(workspace?.querySelectorAll<HTMLElement>('.twm-tile') ?? [])]
      .find((tile) => tile.dataset.tileId === id && !tile.hidden);
    (shown?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]') ?? buttons.get(id)?.button)?.focus();
  };
  const showMore = () => fold() !== 'full' || scrolls();
  const moreControls: TabStripMoreControls = {
    ids: () => group()?.ids ?? [],
    activeId,
    open: menu,
    toggle: () => setMenu(!menu()),
    close: () => setMenu(false),
    select: (id) => {
      setMenu(false);
      select(id);
    },
    anchor: () => list?.getBoundingClientRect(),
  };
  const navigate = (event: KeyboardEvent, index: number) => {
    const tabIds = ids();
    const count = tabIds.length;
    const next = event.key === 'ArrowRight' ? (index + 1) % count : event.key === 'ArrowLeft' ? (index + count - 1) % count
      : event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : undefined;
    const id = next === undefined ? undefined : tabIds[next];
    if (id === undefined) return;
    event.preventDefault();
    event.stopPropagation();
    select(id);
  };

  return (
    <Show when={group()}>
      <div ref={(el) => { strip = el; observer?.observe(el); }} class={`twm-tabs${props.class ? ` ${props.class}` : ''}`} data-twm-no-drag>
        <div ref={(el) => { list = el; observer?.observe(el); }} role="tablist" aria-orientation="horizontal"
          aria-label={props.listProps?.['aria-label']} class={props.listProps?.class ?? 'twm-tab-list'}>
          <For each={ids()}>
            {(id, index) => {
              const active = () => activeId() === id;
              const showName = () => !props.icon || tabShowsName(fold(), active());
              const attributes = createMemo(() => props.tabProps?.(id));
              const label = createMemo(() => props.label(id));
              createEffect(on(label, scheduleMeasure));
              let button: HTMLButtonElement | undefined;
              let name: HTMLSpanElement | undefined;
              const register = () => { if (button && name) { buttons.set(id, { button, name }); observer?.observe(button); } };
              onCleanup(() => { if (button) observer?.unobserve(button); buttons.delete(id); });
              const content = <>
                <Show when={props.icon}>{(icon) => icon()(id)}</Show>
                {/* Folded names stay in the DOM for accessibility and natural-width measurement. */}
                <span ref={(el) => { name = el; register(); }} class="twm-tab-name"
                  style={{ 'max-width': showName() ? undefined : '0', 'margin-inline-start': props.icon && showName() ? `${ICON_NAME_GAP_PX}px` : '0' }}>
                  {label()}
                </span>
              </>;
              return (
                <button ref={(el) => { button = el; register(); }} type="button" role="tab" aria-selected={active()}
                  id={attributes()?.id} aria-controls={attributes()?.['aria-controls']} class={attributes()?.class ?? 'twm-tab'}
                  tabIndex={active() ? 0 : -1} data-dragging={draggedId() === id || undefined}
                  onPointerDown={(event) => press(id, event)}
                  onClick={(event) => { if (!consumeClick(event)) select(id); }}
                  onKeyDown={(event) => navigate(event, index())}>
                  {props.wrapTab ? props.wrapTab(id, showName, content) : content}
                </button>
              );
            }}
          </For>
        </div>
        <Show when={props.trailing}>{(render) => (
          <div ref={(el) => {
            trailing = el;
            observer?.observe(el);
            scheduleMeasure();
            onCleanup(() => { observer?.unobserve(el); trailing = undefined; scheduleMeasure(); });
          }} class="twm-tab-trailing">{render()()}</div>
        )}</Show>
        <Show when={props.more} fallback={
          <Show when={showMore()}>
            <button ref={moreButton} type="button" class="twm-tab-more" aria-label="More tabs" aria-haspopup="menu" aria-expanded={menu()}
              onClick={moreControls.toggle}>⋯</button>
          </Show>
        }>{(more) => (
          <Show when={showMore() || menu()}>{more().render(moreControls)}</Show>
        )}</Show>
        <Show when={!props.more && menu()}>
          <div ref={menuEl} role="menu" class="twm-tab-menu" onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setMenu(false); moreButton?.focus(); } }}>
            <For each={moreControls.ids()}>
              {(id) => (
                <button type="button" role="menuitemradio" aria-checked={activeId() === id} class="twm-tab-menu-item"
                  onClick={() => moreControls.select(id)}>{props.label(id)}</button>
              )}
            </For>
          </div>
        </Show>
      </div>
    </Show>
  );
}
