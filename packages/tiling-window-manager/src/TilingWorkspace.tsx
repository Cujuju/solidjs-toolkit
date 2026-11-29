import { createEffect, createMemo, createSignal, For, on, onCleanup, onMount, Show, untrack, type JSX } from 'solid-js';
import { createDockGesture, DEFAULT_TAB_TARGET, type CenterDrop, type DragPhase } from './createDockGesture.js';
import { DockMenu } from './DockMenu.js';
import { DockZoneGuides } from './DockZoneGuides.js';
import { computeTileLayout, minimumSize, slotRects, type LayoutRect, type LayoutSlot, type TileLayoutOptions, type TileSize } from './layout.js';
import { PlacementLayer, type Placing } from './PlacementLayer.js';
import { planMove, planTabMerge, type PlacementMode } from './plan.js';
import { canPushCollapse, keepComeBacks, PUSH_MIN_TILE_PX, pushEditStart, pushedCollapse } from './push.js';
import { ResizeLayer, type ResizeDraft } from './ResizeLayer.js';
import { createTrailingSpace } from './trailingSpace.js';
import type { AlignLayout } from './resizeGuides.js';
import {
  canCollapse, canCollapseAlone, canExpandAlone, collapseSlotAlone, expandSlotAlone, setSlotCollapsed, type CollapsePermission,
} from './tileCollapse.js';
import type { CollapseControls, TabGroup, TileContext } from './tileContext.js';
import { insertTile, moveTab, removeTile, setActiveTab } from './tileEdits.js';
import { findSlot, slotIds, tileIds, type DropZone, type TileNode } from './tileTree.js';

export type { CollapseControls, TabGroup, TileContext } from './tileContext.js';

/** Gap between tiles; it is also the divider's hit area. */
export const DEFAULT_GAP_PX = 8;
/** A header plus one readable line of content. */
export const DEFAULT_MIN_TILE_PX = 120;
const DEFAULT_MIN: TileSize = { width: DEFAULT_MIN_TILE_PX, height: DEFAULT_MIN_TILE_PX };

export interface TilingWorkspaceProps {
  layout: TileNode | undefined;
  /** Push-mode resizes and collapse controls report the resulting `heightPx`. */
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
   * Push mode: the workspace's height, as last passed to `onLayoutChange`. Unset, it fills the height its owner gives it.
   * Once set, or while a drag sets it, the workspace sizes itself: inline `height` and `flex: none` beat the owner's layout.
   */
  heightPx?: number;
  /** Push mode: the shortest the workspace may be, such as the height that fills its scroller. Shrinking at it trades with the bottom tiles. */
  minHeightPx?: number;
  /** Tab groups: a centre drop asks Swap or Tab; a drop on a tab target (`data-twm-tab-target`, or the `target` selector) joins as a tab. */
  tabs?: boolean | { target?: string };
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
  /** A drag began, left or re-entered the window, or ended; `end` comes before `onDropOutside`. */
  onDragPhase?: (phase: DragPhase) => void;
  /**
   * Workspace UI over the tiles opened (true) or closed (false): a tile or divider drag, the placement layer, the Swap/Tab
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
const COLLAPSE_OFF: CollapsePermission = { allowed: false, reason: 'Collapsing is off' };
const PUSH_COLLAPSE_ALONE: CollapsePermission = { allowed: false, reason: 'Push mode collapses one tile at a time' };

/** Split-pane tiles that the user resizes, drags to re-dock and adds by pointing at a spot. Controlled by `layout`. */
export function TilingWorkspace(props: TilingWorkspaceProps) {
  let container: HTMLDivElement | undefined;
  const [size, setSize] = createSignal<TileSize>({ width: 0, height: 0 });
  const [draft, setDraft] = createSignal<ResizeDraft>(null);
  const [centerDrop, setCenterDrop] = createSignal<CenterDrop | null>(null);
  const pushes = () => props.verticalResize === 'push';
  const pushDraft = () => { const d = draft(); return d && 'heightPx' in d ? d : null; };
  const shareDraft = () => { const d = draft(); return d && 'split' in d ? d : null; };

  onMount(() => {
    const measure = () => container && setSize({ width: container.clientWidth, height: container.clientHeight });
    const observer = new ResizeObserver(measure);
    observer.observe(container!);
    measure();
    onCleanup(() => observer.disconnect());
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
  /** With `growHeight`, the content is never shorter than a tree's minimums. */
  const minHeightOf = (root: TileNode | undefined) => (props.growHeight && root ? minimumSize(root, baseOptions()).height : 0);
  const minHeight = () => minHeightOf(props.layout);
  /** Push mode's set height: a live drag's, else the owner's (never under the minimums), else the measured one. */
  const fixedHeight = () => pushDraft()?.heightPx ?? (props.heightPx === undefined ? undefined : Math.max(props.heightPx, minHeight(), props.minHeightPx ?? 0));
  const layoutSize = () => ({ width: size().width, height: (pushes() ? fixedHeight() : undefined) ?? size().height });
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
  const change = (next: TileNode | undefined, heightPx?: number) => {
    if (next !== props.layout || (heightPx !== undefined && heightPx !== props.heightPx)) props.onLayoutChange(next, heightPx);
  };
  /** Push mode's content height for a tree: the owner's, else the measured one, never under the tree's minimums. */
  const contentHeightOf = (root: TileNode | undefined) => Math.max(props.heightPx ?? layoutSize().height, minHeightOf(root));
  const contentHeight = () => contentHeightOf(props.layout);
  /**
   * Push mode: the height an edited tree `next` renders at, once the owner sets `heightPx` or the edit grows the content.
   * Unset, the height stays the owner's layout's. Below the floor it adopts the rendered height.
   */
  const editHeight = (next: TileNode | undefined, grownPx?: number) => {
    const content = grownPx ?? (props.heightPx === undefined ? undefined : contentHeight());
    return pushes() && content !== undefined ? Math.max(content, minHeightOf(next), props.minHeightPx ?? 0) : undefined;
  };
  /**
   * Push mode: `next` at a reported `heightPx`, with top-level folds the edit leaves alone keeping their come-back pixels.
   * An automatic height keeps share semantics: folds scale with the host, as open tiles do.
   */
  const keepFolds = (next: TileNode | undefined, heightPx: number | undefined) => {
    if (!pushes() || !next || !props.layout || heightPx === undefined) return next;
    const width = layoutSize().width;
    return keepComeBacks(props.layout, { width, height: contentHeight() }, next, { width, height: heightPx }, baseOptions());
  };
  /** An edit's tree and reported height. */
  const settle = (next: TileNode | undefined, grownPx?: number) => {
    const heightPx = editHeight(next, grownPx);
    return { next: keepFolds(next, heightPx), heightPx };
  };
  /** The tree an edit touching these tiles starts from, and the content height when reopening a target grew it. */
  const editStart = (root: TileNode, movedId?: string, targetId?: string): { root: TileNode; grownPx?: number } => {
    if (!pushes()) return { root };
    const content = contentHeight();
    const start = pushEditStart(root, { width: layoutSize().width, height: content }, baseOptions(), movedId, targetId);
    return { root: start.root, grownPx: start.heightPx === content ? undefined : start.heightPx };
  };
  /** Moves, removals, tabs, placements and resizes that report no height (equalise, row dividers). */
  const restructure = (next: TileNode | undefined, grownPx?: number) => {
    if (next === props.layout) return;
    const settled = settle(next, grownPx);
    change(settled.next, settled.heightPx);
  };

  /** The size an edit from `start` is planned at: the rendered size it will have. */
  const editSize = (start: { root: TileNode; grownPx?: number }): TileSize =>
    ({ width: layoutSize().width, height: editHeight(start.root, start.grownPx) ?? contentHeightOf(start.root) });

  const planFor = (movedId: string, targetId: string, zone: DropZone) => {
    if (!props.layout) return null;
    // A centre drop swaps tiles; the slots keep their fold flags, so nothing opens.
    const start = zone === 'center' ? { root: props.layout, grownPx: undefined } : editStart(props.layout, movedId, targetId);
    const plan = planMove(start.root, movedId, targetId, zone, editSize(start), baseOptions(), !!props.growHeight);
    return plan && { next: plan.next, grownPx: start.grownPx };
  };
  const planTab = (movedId: string, targetId: string) => {
    if (!props.layout) return null;
    const start = editStart(props.layout, movedId, targetId);
    const next = planTabMerge(start.root, movedId, targetId, editSize(start), baseOptions(), !!props.growHeight);
    return next && { next, grownPx: start.grownPx };
  };
  const mergeTab = (movedId: string, targetId: string) => { const plan = planTab(movedId, targetId); if (plan) restructure(plan.next, plan.grownPx); };
  const drop = (movedId: string, targetId: string, zone: DropZone) => { const plan = planFor(movedId, targetId, zone); if (plan) restructure(plan.next, plan.grownPx); };
  const dockGesture = createDockGesture({
    container: () => container,
    targets,
    exclude: (movedId) => (findSlot(props.layout, movedId)?.slot.kind === 'tile' ? movedId : undefined),
    canDrop: (movedId, targetId, zone, tab) => {
      if (tab) return planTab(movedId, targetId) !== null;
      // With tabs on, the centre opens the Swap / Tab menu, which needs one choice that fits.
      return planFor(movedId, targetId, zone) !== null || (zone === 'center' && !!props.tabs && planTab(movedId, targetId) !== null);
    },
    onDrop: drop,
    tabTarget: () => (typeof props.tabs === 'object' && props.tabs.target) || DEFAULT_TAB_TARGET,
    // Getters: the gesture reads whether each hook is set at press time. Without tabs the tab hooks
    // are unset, so a centre drop falls through to a swap instead of an ignored menu request.
    get onTab() {
      return props.tabs ? mergeTab : undefined;
    },
    get onCenterDrop() { return props.tabs ? setCenterDrop : undefined; },
    get onDropOutside() { return props.onDropOutside; },
    get onDragPhase() { return props.onDragPhase; },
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

  const place = (id: string, next: TileNode, grownPx?: number) => {
    if (!props.onPlace) return restructure(next, grownPx);
    const settled = settle(next, grownPx);
    props.onPlace(id, settled.next ?? next, settled.heightPx);
  };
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

  const collapseControls = (id: string, placed: () => LayoutSlot | undefined): CollapseControls => {
    const edit = (apply: (root: TileNode) => TileNode) => { if (props.collapse && props.layout) change(apply(props.layout)); };
    const ask = (check: () => CollapsePermission) => (props.collapse ? check() : COLLAPSE_OFF);
    return {
      edge: () => (placed()?.collapsed ? placed()!.slot.collapsed?.edge ?? null : null),
      peek: () => { const p = placed(); return p?.peekEdge ? { edge: p.peekEdge, extentPx: p.peekExtentPx ?? 0 } : null; },
      set: (edge) => {
        if (!props.collapse || !props.layout) return;
        if (pushes()) {
          const content = contentHeight();
          const result = pushedCollapse(props.layout, { width: layoutSize().width, height: content }, id, edge, baseOptions());
          change(result.root, result.heightPx === content ? undefined : result.heightPx);
        } else {
          change(setSlotCollapsed(props.layout, id, edge));
        }
      },
      can: (edge) => ask(() => (pushes() ? canPushCollapse : canCollapse)(props.layout, id, edge)),
      expandAlone: () => { if (!pushes()) edit((root) => expandSlotAlone(root, id)); },
      canExpandAlone: () => pushes() ? PUSH_COLLAPSE_ALONE : ask(() => canExpandAlone(props.layout, id)),
      collapseAlone: () => { if (!pushes()) edit((root) => collapseSlotAlone(root, id)); },
      canCollapseAlone: () => pushes() ? PUSH_COLLAPSE_ALONE : ask(() => canCollapseAlone(props.layout, id)),
    };
  };

  return (
    <div
      ref={container}
      class={`twm${props.class ? ` ${props.class}` : ''}`}
      style={{
        ...props.style,
        ...(minHeight() ? { 'min-height': `${minHeight()}px` } : {}),
        ...(pushes() && boxHeight() !== undefined ? { height: `${boxHeight()}px`, flex: 'none' } : {}),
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
        restructure(removeTile(start.root, id), start.grownPx);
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
      <ResizeLayer root={props.layout} layout={layout()} size={layoutSize()} draft={draft()} setDraft={endDraft} onChange={(next, heightPx) => (heightPx === undefined ? restructure(next) : change(keepFolds(next, heightPx), heightPx))}
        pushHeightPx={pushes() && props.layout ? layoutSize().height : undefined} pushFloorPx={props.minHeightPx}
        optionsFor={(root) => optionsFor(tileIds(root))} readout={!!props.readout} onPointerDrag={setResizing}
        onReadoutChange={setReadoutActive}
        color={typeof props.readout === 'object' ? props.readout.color : undefined} alignWith={props.alignWith} />
      <Show when={dockGesture.preview()}>
        {(preview) => (
          <>
            <DockZoneGuides style={box(preview().rect)} active={preview().tabRect ? undefined : preview().zone}
              available={dockGesture.available()} centerLabel={props.tabs ? 'Swap / Tab' : 'Swap'} />
            <Show when={dockGesture.available().has('center') && preview().tabRect}>
              {(bar) => <div aria-hidden="true" class="twm-preview" data-zone="tab" style={box(bar())} />}
            </Show>
          </>
        )}
      </Show>
      <Show when={centerDrop()} keyed>
        {(menu) => {
          const close = () => setCenterDrop(null);
          // Each choice is planned like a direct drop; one that does not fit is disabled.
          return (
            <DockMenu x={menu.x} y={menu.y} onClose={close}
              canSwap={planFor(menu.movedId, menu.targetId, 'center') !== null} canTab={planTab(menu.movedId, menu.targetId) !== null}
              onSwap={() => { close(); drop(menu.movedId, menu.targetId, 'center'); }}
              onTab={() => { close(); mergeTab(menu.movedId, menu.targetId); }} />
          );
        }}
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
              place(placing().id, insertTile(start.root, placing().id, targetId, zone, shares), start.grownPx);
            }}
            onCancel={() => props.onPlacingCancel?.()}
          />
        )}
      </Show>
    </div>
  );
}

