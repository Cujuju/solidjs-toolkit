import { computeTileLayout, DEFAULT_COLLAPSED_PX, minimumSize, type LayoutHandle, type TileLayout, type TileLayoutOptions, type TileSize } from './layout.js';
import { RECT_TOLERANCE_PX } from './plan.js';
import { canCollapse, collapsedIndices, setSlotCollapsed, type CollapsePermission } from './tileCollapse.js';
import { removeTile, resizeSplit } from './tileEdits.js';
import { EVEN_SPLIT_PARTS, findSlot, nodeAt, slotIds, type CollapseEdge, type TileNode, type TilePath, type TileSplit } from './tileTree.js';
import { valueAt } from './valueAt.js';

/** One arrow press moves a pushing divider this far. */
export const PUSH_KEY_STEP_PX = 10;

/** Push edits store pixel heights as shares, which must stay positive, so no tile shrinks below this. */
export const PUSH_MIN_TILE_PX = 1;

/** What a pushing drag moves: the divider after child `gap` of the column split at `path`, or the workspace's bottom edge. */
export type PushTarget = { path: TilePath; gap: number } | 'bottom';

/** The rebased tree and the workspace's new height. */
export interface PushedLayout { root: TileNode; heightPx: number }

type Options = Pick<TileLayoutOptions, 'gapPx' | 'minSizes'>;

/** Each column child's own pixels: open heights without held strips, collapsed come-back sizes. */
type Heights = Map<TileSplit, number[]>;

function columnHeights(layout: TileLayout): Heights {
  const heights: Heights = new Map();
  for (const [split, { shareSpacePx, totalShare }] of layout.splitSpaces) {
    if (split.dir !== 'column') continue;
    // Handle shares already reverse holder transfers and match clamped pixels. Without a handle, stored shares are exact.
    const shares = layout.handles.find((handle) => handle.split === split)?.sizes ?? split.sizes;
    heights.set(split, shares.map((share) => share * shareSpacePx / totalShare));
  }
  return heights;
}

export function equalisedPush(root: TileNode, layout: TileLayout, handle: LayoutHandle): TileNode {
  const { split, path, a, b, minimums } = handle;
  const sizes = columnHeights(layout).get(split);
  if (!sizes) throw new Error('Push divider has no column heights');
  const total = valueAt(sizes, a) + valueAt(sizes, b);
  const first = Math.max(valueAt(minimums, a), Math.min(total / EVEN_SPLIT_PARTS, total - valueAt(minimums, b)));
  // A divider already in place is no edit, so nothing resyncs to the rendered heights.
  if (Math.abs(first - valueAt(sizes, a)) <= RECT_TOLERANCE_PX) return root;
  sizes[a] = first;
  sizes[b] = total - first;
  return resizeSplit(root, path, sizes);
}

function openAtOrBefore(split: TileSplit, index = split.children.length - 1): number {
  const collapsed = collapsedIndices(split);
  while (collapsed.has(index)) index -= 1;
  return index;
}

/**
 * Pixels the node's bottom edge can rise before a tile on that edge reaches its minimum.
 * Only tiles touching the edge give way, so the tiles above them never move.
 */
function bottomSlack(node: TileNode, height: number, heights: Heights, options: Options): number {
  if (node.kind !== 'split') return height - Math.max(PUSH_MIN_TILE_PX, minimumSize(node, options).height);
  if (node.dir === 'row') return Math.min(...node.children.map((child) => bottomSlack(child, height, heights, options)));
  const last = openAtOrBefore(node);
  return bottomSlack(valueAt(node.children, last), valueAt(heights.get(node)!, last), heights, options);
}

/** The node grown `delta` at its bottom edge: the tiles touching that edge take it, the rest keep their pixels. */
function growBottom(node: TileNode, delta: number, heights: Heights): TileNode {
  if (node.kind !== 'split') return node;
  if (node.dir === 'row') return { ...node, children: node.children.map((child) => growBottom(child, delta, heights)) };
  return pushPath(node, [openAtOrBefore(node)], delta, heights);
}

/** Records an edited column's heights for the floor adjustment. */
function withHeights(split: TileSplit, heights: Heights): TileSplit {
  heights.set(split, split.sizes);
  return split;
}

function pushPath(node: TileNode, path: TilePath, delta: number, heights: Heights, replacement?: TileNode): TileNode {
  const [index, ...rest] = path;
  if (index === undefined) return replacement ?? growBottom(node, delta, heights);
  if (node.kind !== 'split') return node;
  const children = node.children.map((child, i) => {
    if (i === index) return pushPath(child, rest, delta, heights, replacement);
    return node.dir === 'row' ? growBottom(child, delta, heights) : child;
  });
  if (node.dir === 'row') return { ...node, children };
  // The toggled slot keeps its come-back size on collapse and uses it on reopen.
  const toggle = replacement && rest.length === 0;
  const sizes = heights.get(node)!.map((h, i) => i === index && !toggle ? h + delta : h);
  return withHeights({ ...node, children, sizes }, heights);
}

function withFloor(root: TileNode, heightPx: number, floorPx: number, heights: Heights): PushedLayout {
  const deficit = floorPx - heightPx;
  return deficit > 0
    ? { root: growBottom(root, deficit, heights), heightPx: floorPx }
    : { root, heightPx };
}

/**
 * Moves a divider or bottom edge by `deltaPx`. Row neighbours follow at their bottom edge.
 * Minimums limit shrinking, and bottom tiles absorb any shortfall below `floorPx`.
 */
export function pushedLayout(
  root: TileNode, layout: TileLayout, heightPx: number, target: PushTarget, deltaPx: number, options: Options, floorPx = 0,
): PushedLayout {
  const heights = columnHeights(layout);
  /** How far the workspace can shrink before the floor gives the rest back to the bottom tiles. */
  const headroom = Math.max(0, heightPx - floorPx);
  if (target === 'bottom') {
    const delta = Math.max(Math.round(deltaPx), -Math.floor(Math.max(0, Math.min(headroom, bottomSlack(root, heightPx, heights, options)))));
    return { root: delta ? growBottom(root, delta, heights) : root, heightPx: heightPx + delta };
  }
  const split = nodeAt(root, target.path);
  if (split?.kind !== 'split') return { root, heightPx };
  const gap = openAtOrBefore(split, target.gap);
  // Tiles whose bottom edge moves up by the whole shrink: the one above the divider, and row neighbours along the way
  // up. A neighbour on the workspace's bottom edge gets back what the floor returns, so it only loses the headroom.
  let slack = Infinity;
  const measure = (node: TileNode, height: number, depth: number, onBottom: boolean) => {
    if (node.kind !== 'split') return;
    if (depth === target.path.length) {
      slack = Math.min(slack, bottomSlack(valueAt(node.children, gap), valueAt(heights.get(node)!, gap), heights, options));
      return;
    }
    const index = target.path[depth];
    const last = node.dir === 'column' ? openAtOrBefore(node) : node.children.length - 1;
    node.children.forEach((child, i) => {
      const childHeight = node.dir === 'row' ? height : valueAt(heights.get(node)!, i);
      if (i === index) return measure(child, childHeight, depth + 1, onBottom && (node.dir === 'row' || i === last));
      if (node.dir !== 'row') return;
      const neighbour = bottomSlack(child, childHeight, heights, options);
      if (!onBottom || neighbour < headroom) slack = Math.min(slack, neighbour);
    });
  };
  measure(root, heightPx, 0, true);
  const delta = Math.max(Math.round(deltaPx), -Math.floor(Math.max(0, slack)));
  if (!delta) return { root, heightPx };

  return withFloor(pushPath(root, [...target.path, gap], delta, heights), heightPx + delta, floorPx, heights);
}

export function canPushCollapse(root: TileNode | undefined, id: string, edge: CollapseEdge): CollapsePermission {
  const parent = findSlot(root, id)?.parent;
  if (parent?.dir === 'column' && parent !== root) {
    return { allowed: false, reason: 'Push mode collapses tiles in the top-level column or in rows' };
  }
  return canCollapse(root, id, edge);
}

/**
 * The tree a move, tab merge, placement or removal starts from. A folded target reopens and grows the content.
 * A moved folded tile in the top-level column opens without growth, so removing it gives its space to its siblings, not a holder.
 * Rows keep share semantics: there a removed fold's share goes to its holder.
 */
export function pushEditStart(root: TileNode, size: TileSize, options: TileLayoutOptions, movedId?: string, targetId?: string): PushedLayout {
  let start: PushedLayout = { root, heightPx: size.height };
  if (targetId && findSlot(root, targetId)?.slot.collapsed) start = pushedCollapse(root, size, targetId, null, options);
  const top = start.root;
  if (!movedId || top.kind !== 'split' || top.dir !== 'column') return start;
  const moved = findSlot(top, movedId);
  if (moved?.parent === top && moved.slot.kind === 'tile' && moved.slot.collapsed) start = { ...start, root: setSlotCollapsed(top, movedId, null) };
  // Taking the moved tile out can leave a top-level fold with no open neighbour, which the tree repair reopens.
  // Reopen those here instead, so the content grows by their come-back sizes.
  const rest = removeTile(start.root, movedId);
  for (const child of top.children) {
    if (child.kind === 'split' || !child.collapsed) continue;
    // A tab that survives the removal addresses the slot.
    const id = slotIds(child).find((tab) => tab !== movedId);
    if (id === undefined || findSlot(rest, id)?.slot.collapsed) continue;
    start = pushedCollapse(start.root, { width: size.width, height: start.heightPx }, id, null, options);
  }
  return start;
}

/** A top-level column's folded slots: come-back pixels by index (what reopening gives them), and the index holding each folded tab. */
interface Folds { comeBackPx: (number | undefined)[]; slotOf: Map<string, number> }

function folds(root: TileSplit, size: TileSize, options: TileLayoutOptions): Folds {
  const heights = columnHeights(computeTileLayout(root, size, { ...options, columnCollapseShrinks: true })).get(root);
  const slotOf = new Map<string, number>();
  const comeBackPx = root.children.map((child, i) => {
    if (child.kind === 'split' || !child.collapsed || !heights) return undefined;
    for (const id of slotIds(child)) slotOf.set(id, i);
    return valueAt(heights, i);
  });
  return { comeBackPx, slotOf };
}

/**
 * `next` with each top-level fold continued from `prev` coming back at its `prev` pixels, so an edit never rescales an untouched fold.
 * Folded shares sit outside the open total, so the rescale is exact.
 */
export function keepComeBacks(prev: TileNode, prevSize: TileSize, next: TileNode, nextSize: TileSize, options: TileLayoutOptions): TileNode {
  if (prev.kind !== 'split' || prev.dir !== 'column' || next.kind !== 'split' || next.dir !== 'column') return next;
  const before = folds(prev, prevSize, options);
  if (!before.slotOf.size) return next;
  const now = folds(next, nextSize, options);
  const samePlaces = prev.children.length === next.children.length;
  // A fold continues the one at its place with an untouched share (swaps keep places), else the one slot that held its tabs.
  const source = (i: number, child: TileNode) => {
    if (samePlaces && before.comeBackPx[i] !== undefined && prev.sizes[i] === next.sizes[i]) return i;
    if (child.kind === 'split') return undefined;
    const held = new Set(slotIds(child).flatMap((id) => { const j = before.slotOf.get(id); return j === undefined ? [] : [j]; }));
    return held.size === 1 ? [...held][0] : undefined;
  };
  const sizes = next.sizes.map((share, i) => {
    const is = now.comeBackPx[i];
    const from = is === undefined ? undefined : source(i, valueAt(next.children, i));
    const was = from === undefined ? undefined : before.comeBackPx[from];
    // Without positive pixels on both sides there is no scale to keep, and a zero share is invalid.
    return was !== undefined && is !== undefined && was > 0 && is > 0 ? share * was / is : share;
  });
  return sizes.every((share, i) => share === next.sizes[i]) ? next : { ...next, sizes };
}

/** Toggles a slot, changing the content height only for the top-level column. */
export function pushedCollapse(
  root: TileNode, size: TileSize, id: string, edge: CollapseEdge | null, options: TileLayoutOptions,
): PushedLayout {
  if (edge !== null && !canPushCollapse(root, id, edge).allowed) return { root, heightPx: size.height };
  const next = setSlotCollapsed(root, id, edge);
  const location = findSlot(root, id);
  if (next === root || location?.parent?.dir !== 'column' || location.parent !== root || (edge !== null && location.slot.collapsed)) {
    return { root: next, heightPx: size.height };
  }
  const layout = computeTileLayout(root, size, { ...options, columnCollapseShrinks: true });
  const heights = columnHeights(layout);
  const column = heights.get(location.parent)!;
  // A swap can move a taller tile into a folded slot, so a reopen gets at least the slot's minimum.
  if (edge === null) column[location.index] = Math.max(valueAt(column, location.index), minimumSize(nodeAt(next, location.path)!, options).height);
  const h = valueAt(column, location.index);
  // Open tiles left with no height would get zero shares, which a reopen cannot convert back to pixels.
  const collapsed = collapsedIndices(location.parent);
  const restPx = column.reduce((sum, px, i) => (i === location.index || collapsed.has(i) ? sum : sum + px), 0);
  if (edge !== null && restPx <= 0) return { root, heightPx: size.height };
  const bar = options.barPx ?? DEFAULT_COLLAPSED_PX;
  const delta = edge === null ? h - bar : bar - h;
  const pushed = pushPath(root, location.path, delta, heights, nodeAt(next, location.path));
  return { root: pushed, heightPx: size.height + delta };
}
