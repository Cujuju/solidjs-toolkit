import type { LayoutSlot, TileLayoutOptions, TileSize } from './layout.js';
import { planMove, planTabMerge } from './plan.js';
import { canPushCollapse, pushEditStart, pushedCollapse } from './push.js';
import {
  canCollapse, canCollapseAlone, canExpandAlone, collapseSlotAlone, expandSlotAlone, setSlotCollapsed, type CollapsePermission,
} from './tileCollapse.js';
import type { CollapseControls } from './tileContext.js';
import type { DropZone, TileNode } from './tileTree.js';
import type { TilingWorkspaceProps } from './TilingWorkspace.js';

interface EditGeometry {
  pushes: () => boolean;
  layoutSize: () => TileSize;
  /** The height the owner gives the workspace, which the current tree's minimums may hold the box above. */
  ownerHeight: () => number;
  minHeightOf: (root: TileNode | undefined) => number;
  baseOptions: () => TileLayoutOptions;
}

const COLLAPSE_OFF: CollapsePermission ={ allowed: false, reason: 'Collapsing is off' };
const PUSH_COLLAPSE_ALONE: CollapsePermission = { allowed: false, reason: 'Push mode collapses one tile at a time' };

export function createWorkspaceEdits(
  props: Pick<TilingWorkspaceProps, 'layout' | 'onLayoutChange' | 'heightPx' | 'minHeightPx' | 'growHeight' | 'collapse'>,
  { pushes, layoutSize, ownerHeight, minHeightOf, baseOptions }: EditGeometry,
) {
  const change = (next: TileNode | undefined, heightPx?: number) => {
    if (next !== props.layout || (heightPx !== undefined && heightPx !== props.heightPx)) props.onLayoutChange(next, heightPx);
  };
  /** Push mode's height as the owner set it; unset, the workspace's height is automatic. */
  const setHeight = () => (pushes() ? props.heightPx : undefined);
  /** The current content height: the set height, else the measured one, never under the tree's minimums. */
  const contentHeight = () => Math.max(setHeight() ?? layoutSize().height, minHeightOf(props.layout));
  /** The height tree `root` settles to. The owner's height never exceeds the current content height, so only a tree needing less reads it. */
  const settledHeightOf = (root: TileNode) => {
    const min = minHeightOf(root);
    return min >= contentHeight() ? min : Math.max(setHeight() ?? ownerHeight(), min);
  };
  /**
   * Push mode: the height an edited tree `next` renders at; `startPx` is the content height after the edit's start reopened folds.
   * An automatic height stays automatic unless the edit grows the content. Below the floor it adopts the rendered height.
   */
  const editHeight = (next: TileNode | undefined, startPx?: number) => {
    if (!pushes()) return undefined;
    const now = contentHeight();
    const needed = Math.max(startPx ?? now, minHeightOf(next));
    return props.heightPx === undefined && needed <= now ? undefined : Math.max(needed, props.minHeightPx ?? 0);
  };
  /** The tree an edit touching these tiles starts from, and the content height when reopening folds changed it. */
  const editStart = (root: TileNode, movedId?: string, targetId?: string): { root: TileNode; startPx?: number } => {
    if (!pushes()) return { root };
    const content = contentHeight();
    const start = pushEditStart(root, { width: layoutSize().width, height: content }, baseOptions(), movedId, targetId);
    return { root: start.root, startPx: start.heightPx === content ? undefined : start.heightPx };
  };
  /** Moves, removals, tabs, placements and resizes that report no height (equalise, row dividers). */
  const restructure = (next: TileNode | undefined, startPx?: number) => { if (next !== props.layout) change(next, editHeight(next, startPx)); };

  /** The size an edit from `start` is planned at: the rendered size it will have. */
  const editSize = (start: { root: TileNode; startPx?: number }): TileSize =>
    ({ width: layoutSize().width, height: editHeight(start.root, start.startPx) ?? settledHeightOf(start.root) });

  const planFor = (movedId: string, targetId: string, zone: DropZone) => {
    if (!props.layout) return null;
    // A centre drop swaps tiles; the slots keep their fold flags, so nothing opens.
    const start = zone === 'center' ? { root: props.layout, startPx: undefined } : editStart(props.layout, movedId, targetId);
    const plan = planMove(start.root, movedId, targetId, zone, editSize(start), baseOptions(), !!props.growHeight);
    return plan && { next: plan.next, startPx: start.startPx };
  };
  const planTab = (movedId: string, targetId: string) => {
    if (!props.layout) return null;
    const start = editStart(props.layout, movedId, targetId);
    const next = planTabMerge(start.root, movedId, targetId, editSize(start), baseOptions(), !!props.growHeight);
    return next && { next, startPx: start.startPx };
  };
  const mergeTab = (movedId: string, targetId: string) => { const plan = planTab(movedId, targetId); if (plan) restructure(plan.next, plan.startPx); };
  const drop = (movedId: string, targetId: string, zone: DropZone) => { const plan = planFor(movedId, targetId, zone); if (plan) restructure(plan.next, plan.startPx); };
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

  return { change, editHeight, editStart, editSize, restructure, planFor, planTab, mergeTab, drop, collapseControls };
}
