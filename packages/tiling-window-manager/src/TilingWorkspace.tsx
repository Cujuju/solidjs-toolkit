import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack, type JSX } from 'solid-js';
import { cssHeightPx, sizingOffsetPx } from './boxSizing.js';
import { createCenterDropActions, type CenterDropAction, type CenterDropDefaults } from './centerDropActions.js';
import { createDockGesture, DEFAULT_TAB_TARGET, type CenterDrop, type DockRelease, type DragPhase } from './createDockGesture.js';
import { createWorkspaceEdits } from './createWorkspaceEdits.js';
import { DockMenu } from './DockMenu.js';
import { DockZoneGuides } from './DockZoneGuides.js';
import { computeTileLayout, minimumSize, slotRects, type LayoutRect, type TileLayoutOptions, type TileSize } from './layout.js';
import { PlacementLayer, type Placing } from './PlacementLayer.js';
import { MIN_HEIGHT_VAR, ownerHeightOf } from './ownerHeight.js';
import type { PlacementMode } from './plan.js';
import { PUSH_MIN_TILE_PX } from './push.js';
import { ResizeLayer, type ResizeDraft } from './ResizeLayer.js';
import { createTrailingSpace } from './trailingSpace.js';
import type { AlignLayout } from './resizeGuides.js';
import type { TabGroup, TileContext } from './tileContext.js';
import { insertTile, moveTab, removeTile, setActiveTab } from './tileEdits.js';
import { findSlot, slotIds, tileIds, type TileNode } from './tileTree.js';

export type { CollapseControls, TabGroup, TileContext } from './tileContext.js';

/** Gap between tiles; it is also the divider's hit area. */
export const DEFAULT_GAP_PX = 8;
/** A header plus one readable line of content. */
export const DEFAULT_MIN_TILE_PX = 120;
const DEFAULT_MIN: TileSize = { width: DEFAULT_MIN_TILE_PX, height: DEFAULT_MIN_TILE_PX };

export interface TilingWorkspaceProps {
  layout: TileNode | undefined;
  /** Push-mode resizes and collapse controls report the resulting `heightPx`, in padding-box pixels like `heightPx`. */
  onLayoutChange: (next: TileNode | undefined, heightPx?: number) => void;
  /** Renders one tile's content; called once per tile id. */
  children: (tile: TileContext) => JSX.Element;
  minSize?: (id: string) => TileSize;
  gapPx?: number;
  /** A tile waiting for a spot: the workspace shows the placement layer until it is placed or cancelled. */
  placing?: Placing | null;
  /** `preserve` (default): a new tile only splits its target. `reflow`: it halves the target and others may move. */
  placement?: PlacementMode;
  /** Grow taller than the given height when the tiles' minimums need it (set `min-height`); the owner scrolls. */
  growHeight?: boolean;
  /**
   * `share` (default) trades height. `push` moves tiles below a divider and resizes the workspace.
   * The bottom handle, column collapse and reopen also change its height.
   */
  verticalResize?: 'share' | 'push';
  /**
   * Push mode: the workspace's padding-box height (excluding borders), as last passed to `onLayoutChange`. Unset, it fills the height its owner gives it.
   * Once set, or while a drag sets it, the workspace sizes itself: inline `height` and `flex: none` beat the owner's layout.
   */
  heightPx?: number;
  /**
   * Push mode: the shortest padding-box height, such as the height that fills its scroller less the workspace's borders.
   * Shrinking at it trades with the bottom tiles.
   */
  minHeightPx?: number;
  /** Tab groups: a centre drop also offers Tab; a drop on a tab target (`data-twm-tab-target`, or the `target` selector) joins as a tab. */
  tabs?: boolean | { target?: string };
  /**
   * What a centre drop offers, built from the defaults (Swap, and Tab when tabs are on). One action runs at once; several open a menu.
   * The centre zone is offered only while some action is enabled.
   */
  centerDropActions?: (defaults: CenterDropDefaults) => readonly CenterDropAction[];
  /** Collapsible tiles: `tile.collapse` folds a slot to a strip of `barPx` (in a column) or `stripPx` (in a row). */
  collapse?: boolean | { barPx?: number; stripPx?: number };
  /** While a divider is dragged, show every share and length in its split. `color` tints a tile's cell. */
  readout?: boolean | { color?: (id: string) => string };
  /** Other layouts (such as sibling workspaces) whose dividers a drag snaps to, laid out at this size. */
  alignWith?: readonly AlignLayout[];
  /** Placing works from the keyboard too: Tab moves between tiles, arrows pick a side, Enter places. `label` names a tile. */
  keyboardPlacement?: boolean | { label?: (id: string) => string };
  /** The layout with the placed tile added, and push mode's new `heightPx` if it changed. Without it, `onLayoutChange` receives both. */
  onPlace?: (id: string, next: TileNode, heightPx?: number) => void;
  onPlacingCancel?: () => void;
  /** Tiles may leave the window: a drag released outside it calls this instead of docking. A lone tile can then drag too. */
  onDropOutside?: (id: string, event: PointerEvent) => void;
  /** A drag began, left or re-entered the window, or ended; `end` comes before `onDropOutside` and `onRelease`. */
  onDragPhase?: (phase: DragPhase) => void;
  /** Each pointer move of a tile drag, so the host can preview drops beyond the workspace. */
  onDragMove?: (id: string, event: PointerEvent) => void;
  /**
   * Runs first on a tile drag's release with the drop the workspace would apply (null: none). Return true when the host
   * handled it: no dock, swap, tab, centre action or `onDropOutside` follows. A lone tile can then drag too.
   */
  onRelease?: (id: string, drop: DockRelease | null, event: PointerEvent) => boolean;
  /**
   * Workspace UI over the tiles opened (true) or closed (false): a tile or divider drag, the placement layer, the centre-drop
   * menu or a tab strip's More menu. Lets a host hide native views drawn over tiles meanwhile.
   */
  onOverlayChange?: (open: boolean) => void;
  /** Shown while the layout has no tiles. */
  empty?: JSX.Element;
  class?: string;
  style?: JSX.CSSProperties;
}

const box = (rect: LayoutRect) => ({ left: `${rect.x}px`, top: `${rect.y}px`, width: `${rect.width}px`, height: `${rect.height}px` });
const ZERO_RECT: LayoutRect = { x: 0, y: 0, width: 0, height: 0 };
/** Split-pane tiles that the user resizes, drags to re-dock and adds by pointing at a spot. Controlled by `layout`. */
export function TilingWorkspace(props: TilingWorkspaceProps) {
  let container: HTMLDivElement | undefined;
  // Both observers below report one resize; an unchanged size must not re-lay out.
  const [size, setSize] = createSignal<TileSize>({ width: 0, height: 0 }, { equals: (a, b) => a.width === b.width && a.height === b.height });
  const [draft, setDraft] = createSignal<ResizeDraft>(null);
  const [centerDrop, setCenterDrop] = createSignal<CenterDrop | null>(null);
  const pushes = () => props.verticalResize === 'push';
  const pushDraft = () => { const d = draft(); return d && 'heightPx' in d ? d : null; };
  const shareDraft = () => { const d = draft(); return d && 'split' in d ? d : null; };

  /** Emitted heights are padding-box pixels converted by this; see boxSizing.ts. */
  const [sizingOffset, setSizingOffset] = createSignal(0);
  const cssHeight = (paddingBoxPx: number) => cssHeightPx(paddingBoxPx, sizingOffset());

  onMount(() => {
    const measure = () => {
      if (!container) return;
      setSize({ width: container.clientWidth, height: container.clientHeight });
      setSizingOffset(sizingOffsetPx(container));
    };
    // No observer sees the padding box: content box catches most border-box edge changes, border box most content-box ones.
    // Missed: border and padding changing by equal and opposite amounts.
    const observers = (['content-box', 'border-box'] as const).map((box) => {
      const observer = new ResizeObserver(measure);
      observer.observe(container!, { box });
      return observer;
    });
    measure();
    onCleanup(() => observers.forEach((observer) => observer.disconnect()));
  });

  const ids = createMemo(() => tileIds(props.layout));
  /** Tiles keep their DOM order across moves, so moving one never remounts or reorders the others. */
  const identities = createMemo<string[]>((previous) => {
    const present = new Set(ids());
    const known = new Set(previous);
    return [...previous.filter((id) => present.has(id)), ...ids().filter((id) => !known.has(id))];
  }, []);
  const minFor = (id: string) => {
    const min = props.minSize?.(id) ?? DEFAULT_MIN;
    return pushes() && min.height < PUSH_MIN_TILE_PX ? { ...min, height: PUSH_MIN_TILE_PX } : min;
  };
  const optionsFor = (tiles: readonly string[]): TileLayoutOptions => {
    const strips = typeof props.collapse === 'object' ? props.collapse : {};
    return {
      gapPx: props.gapPx ?? DEFAULT_GAP_PX, minSizes: new Map(tiles.map((id) => [id, minFor(id)])), barPx: strips.barPx, stripPx: strips.stripPx,
      columnCollapseShrinks: pushes(),
    };
  };
  const baseOptions = createMemo(() => optionsFor(props.placing ? [...ids(), props.placing.id] : ids()));
  /** With `growHeight` or push resizing, the content is never shorter than a tree's minimums: push edits measure open tiles' pixels. */
  const minHeightOf = (root: TileNode | undefined) => ((props.growHeight || pushes()) && root ? minimumSize(root, baseOptions()).height : 0);
  const minHeight = () => minHeightOf(props.layout);
  /** Push mode's set height: a live drag's, else the owner's (never under the minimums), else the measured one. */
  const fixedHeight = () => pushDraft()?.heightPx ?? (props.heightPx === undefined ? undefined : Math.max(props.heightPx, minHeight(), props.minHeightPx ?? 0));
  /** Push mode lays out at least the minimums even before the box's min-height is measured, so folds record rendered pixels. */
  const layoutSize = () => ({ width: size().width, height: pushes() ? fixedHeight() ?? Math.max(size().height, minHeight()) : size().height });
  /** growHeight owns the box's min-height; push mode offers the tiles' minimums as a default that host CSS or `style` overrides. */
  const minHeightStyle = (): JSX.CSSProperties => {
    const min = minHeight();
    if (!min) return {};
    return props.growHeight ? { 'min-height': cssHeight(min) } : { [MIN_HEIGHT_VAR]: cssHeight(min) };
  };
  const trailing = createTrailingSpace({ container: () => container, heightPx: fixedHeight });
  const endDraft = (next: ResizeDraft) => {
    const previous = draft();
    setDraft(next);
    if (!next && previous && 'holdPx' in previous) trailing.hold(previous.holdPx);
  };
  /** The box: the layout's height, held at a pushing drag's tallest until the space it left settles away. */
  const boxHeight = () => {
    const h = fixedHeight();
    return h === undefined ? h : Math.max(h, pushDraft()?.holdPx ?? 0, trailing.trail() ?? 0);
  };
  const layout = createMemo(() => computeTileLayout(pushDraft()?.root ?? props.layout, layoutSize(), { ...baseOptions(), draft: shareDraft() }));
  const targets = createMemo(() => slotRects(layout()));
  const { change, editHeight, editStart, editSize, restructure, planFor, planTab, mergeTab, drop, collapseControls } =
    createWorkspaceEdits(props, {
      pushes, layoutSize, minHeightOf, baseOptions,
      ownerHeight: () => (container ? ownerHeightOf(container, size().height, minHeight(), !!props.growHeight) : size().height),
    });
  const centerActions = createCenterDropActions({
    tabs: () => !!props.tabs,
    custom: () => props.centerDropActions,
    canSwap: (d) => planFor(d.movedId, d.targetId, 'center') !== null, swap: (d) => drop(d.movedId, d.targetId, 'center'),
    canTab: (d) => planTab(d.movedId, d.targetId) !== null, tab: (d) => mergeTab(d.movedId, d.targetId),
  });
  const dockGesture = createDockGesture({
    container: () => container,
    targets,
    exclude: (movedId) => (findSlot(props.layout, movedId)?.slot.kind === 'tile' ? movedId : undefined),
    canDrop: (movedId, targetId, zone, tab) => {
      if (tab) return planTab(movedId, targetId) !== null;
      // The centre runs or offers the centre actions, so it needs one that is enabled.
      return zone === 'center' ? centerActions.canDrop({ movedId, targetId }) : planFor(movedId, targetId, zone) !== null;
    },
    onDrop: drop,
    tabTarget: () => (typeof props.tabs === 'object' && props.tabs.target) || DEFAULT_TAB_TARGET,
    // Getters: the gesture reads whether each hook is set at press time. Without tabs, tab-target drops are off.
    get onTab() {
      return props.tabs ? mergeTab : undefined;
    },
    onCenterDrop: (request) => centerActions.choose(request, () => setCenterDrop(request)),
    get onDropOutside() { return props.onDropOutside; },
    get onDragPhase() { return props.onDragPhase; },
    get onDragMove() { return props.onDragMove; },
    get onRelease() { return props.onRelease; },
  });

  const [resizing, setResizing] = createSignal(false);
  const [readoutActive, setReadoutActive] = createSignal(false);
  /** Tiles whose tab strip has its More menu open. */
  const [tabMenus, setTabMenus] = createSignal<ReadonlySet<string>>(new Set());
  const overlayOpen = createMemo(() =>
    dockGesture.dragging() !== null || resizing() || centerDrop() !== null || tabMenus().size > 0 || !!(props.layout && props.placing));
  // Opening at mount (a placement layer) reports too; a closed start does not.
  createEffect(on(overlayOpen, (open, before) => { if (before !== undefined || open) props.onOverlayChange?.(open); }));
  onCleanup(() => { if (untrack(overlayOpen)) props.onOverlayChange?.(false); });

  const place = (id: string, next: TileNode, startPx?: number) => (props.onPlace ? props.onPlace(id, next, editHeight(next, startPx)) : restructure(next, startPx));
  // An empty workspace has one place for the tile, so it skips the placement layer.
  createEffect(() => {
    const pending = props.placing;
    if (pending && !props.layout) place(pending.id, { kind: 'tile', id: pending.id });
  });

  const tabGroup = (id: string): TabGroup | null => {
    const slot = layout().tiles.has(id) ? findSlot(props.layout, id)?.slot : undefined;
    if (slot?.kind !== 'tabs') return null;
    return {
      ids: slot.children.map((child) => child.id),
      active: slot.active,
      select: (index) => props.layout && change(setActiveTab(props.layout, id, index)),
      move: (tabId, toIndex) => props.layout && change(moveTab(props.layout, tabId, toIndex)),
      drag: (tabId, event) => dockGesture.begin(tabId, event),
      menuChanged: (open) => setTabMenus((before) => {
        const next = new Set(before);
        if (open) next.add(id); else next.delete(id);
        return next;
      }),
    };
  };

  return (
    <div
      ref={container}
      class={`twm${props.class ? ` ${props.class}` : ''}`}
      style={{
        ...props.style,
        ...minHeightStyle(),
        ...(pushes() && boxHeight() !== undefined ? { height: cssHeight(boxHeight()!), flex: 'none' } : {}),
      }}
      data-grow={props.growHeight || undefined}
      data-dragging={dockGesture.dragging() !== null || undefined}
      data-readout-active={readoutActive() || undefined}
    >
      <For each={identities()}>
        {(id) => {
          // Keeps the last rect while a removed tile unmounts.
          const rect = createMemo<LayoutRect>((previous) => layout().tiles.get(id) ?? previous, ZERO_RECT);
          const group = createMemo(() => tabGroup(id));
          const visible = () => { const g = group(); return !g || g.ids[g.active] === id; };
          const placed = createMemo(() => layout().slots.find((entry) => slotIds(entry.slot).includes(id)));
          const [raised, setRaised] = createSignal(false);
          const context: TileContext = {
            id,
            rect,
            startMove: (event) => dockGesture.start(id, event),
            remove: () => {
              if (!props.layout) return;
              const start = editStart(props.layout, id);
              restructure(removeTile(start.root, id), start.startPx);
            },
            dragging: () => dockGesture.dragging() === id,
            visible,
            tabs: group,
            collapse: collapseControls(id, placed),
            setRaised,
          };
          return (
            <div class="twm-tile" data-tile-id={id} data-dragging={context.dragging() || undefined} data-raised={raised() || undefined} hidden={!visible()}
              role={group() ? 'tabpanel' : undefined} data-collapsed={context.collapse.edge() ?? undefined} style={{ ...box(rect()), display: visible() ? undefined : 'none' }}>
              {props.children(context)}
            </div>
          );
        }}
      </For>
      <ResizeLayer root={props.layout} layout={layout()} size={layoutSize()} draft={draft()} setDraft={endDraft} onChange={(next, heightPx) => (heightPx === undefined ? restructure(next) : change(next, heightPx))}
        pushHeightPx={pushes() && props.layout ? layoutSize().height : undefined} pushFloorPx={props.minHeightPx}
        optionsFor={(root) => optionsFor(tileIds(root))} readout={!!props.readout} onPointerDrag={setResizing}
        onReadoutChange={setReadoutActive}
        color={typeof props.readout === 'object' ? props.readout.color : undefined} alignWith={props.alignWith} />
      <Show when={dockGesture.preview()}>
        {(preview) => (
          <>
            <DockZoneGuides style={box(preview().rect)} active={preview().tabRect ? undefined : preview().zone}
              available={dockGesture.available()} centerLabel={centerActions.label()} />
            <Show when={dockGesture.available().has('center') && preview().tabRect}>
              {(bar) => <div aria-hidden="true" class="twm-preview" data-zone="tab" style={box(bar())} />}
            </Show>
          </>
        )}
      </Show>
      <Show when={centerDrop()} keyed>
        {(menu) => <DockMenu x={menu.x} y={menu.y} drop={{ movedId: menu.movedId, targetId: menu.targetId }}
          actions={centerActions.actions()} onClose={() => setCenterDrop(null)} />}
      </Show>
      <Show when={!props.layout && !props.placing}>{props.empty}</Show>
      <Show when={props.layout && props.placing}>
        {(placing) => (
          <PlacementLayer
            root={props.layout!}
            size={layoutSize()}
            options={baseOptions()}
            prepare={(targetId) => { const start = editStart(props.layout!, undefined, targetId); return { root: start.root, size: editSize(start) }; }}
            placing={placing()}
            mode={props.placement ?? 'preserve'}
            growHeight={!!props.growHeight}
            tabs={!!props.tabs}
            keyboard={!!props.keyboardPlacement}
            tileLabel={(id) => (typeof props.keyboardPlacement === 'object' ? props.keyboardPlacement.label?.(id) : undefined) ?? id}
            onPlace={(targetId, zone, shares) => {
              const start = editStart(props.layout!, undefined, targetId);
              place(placing().id, insertTile(start.root, placing().id, targetId, zone, shares), start.startPx);
            }}
            onCancel={() => props.onPlacingCancel?.()}
          />
        )}
      </Show>
    </div>
  );
}
