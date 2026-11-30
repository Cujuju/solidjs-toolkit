import { computeTileLayout, minimumSize, slotRects, type LayoutRect, type TileLayout, type TileLayoutOptions, type TileSize } from './layout.js';
import { addToTabs, dock, insertTile, swapTiles } from './tileEdits.js';
import {
  dropZoneAt, EVEN_SPLIT_PARTS, findSlot, slotIds, slotKey, splitAxis, UNIT_SHARE,
  type DockSide, type DropZone, type InsertionShares, type TileNode, type TileSlot,
} from './tileTree.js';

/** A millionth of a CSS pixel permits float roundoff, never a visible neighbour resize. */
export const RECT_TOLERANCE_PX = 0.000001;
const matches = (a: LayoutRect, b: LayoutRect) => (['x', 'y', 'width', 'height'] as const)
  .every((key) => Math.abs(a[key] - b[key]) <= RECT_TOLERANCE_PX);
const fits = (rect: LayoutRect, minimum: TileSize) =>
  rect.width + RECT_TOLERANCE_PX >= minimum.width && rect.height + RECT_TOLERANCE_PX >= minimum.height;

export type InsertionPlan =
  | { valid: false; reason: string; rect: LayoutRect }
  /** `shares` is unset for a reflow placement, which splits the target's share evenly. */
  | { valid: true; rect: LayoutRect; targetRect: LayoutRect; shares?: InsertionShares };

/**
 * `preserve`: the new tile only splits its target; every other tile keeps its rect.
 * `reflow`: the new tile takes half the target's share and others may move, all kept at their minimums.
 */
export type PlacementMode = 'preserve' | 'reflow';

export const TOO_SMALL = 'Not enough room to split here; choose a larger tile';
export const WOULD_RESIZE = 'This split would resize other tiles; choose another spot';
export const UNAVAILABLE = 'This spot is unavailable';

/**
 * Plans adding a tile beside `targetId`: the new tile takes room from the target only, both keep
 * their minimums, and every other tile keeps its rect. Proven on the real layout; nothing is written.
 */
export function planInsertion(
  root: TileNode, insertedId: string, targetId: string, side: DockSide, size: TileSize, options: TileLayoutOptions,
  before: TileLayout = computeTileLayout(root, size, options),
): InsertionPlan {
  const location = findSlot(root, targetId);
  const target = before.tiles.get(targetId);
  const unavailable = (reason: string): InsertionPlan => ({ valid: false, reason, rect: target ?? { x: 0, y: 0, ...size } });
  if (!location || !target || findSlot(root, insertedId)) return unavailable(UNAVAILABLE);
  const newMinimum = options.minSizes.get(insertedId) ?? { width: 0, height: 0 };
  const targetMinimum = minimumSize(location.slot, options);
  const dir = splitAxis(side);
  const axis = dir === 'row' ? 'width' : 'height';
  const crossAxis = dir === 'row' ? 'height' : 'width';
  const available = target[axis] - options.gapPx;
  if (available < targetMinimum[axis] + newMinimum[axis]
    || target[crossAxis] < Math.max(targetMinimum[crossAxis], newMinimum[crossAxis])) return unavailable(TOO_SMALL);
  // In a same-direction parent, the new gap comes out of the target and every sibling keeps its share and pixels.
  const space = location.parent?.dir === dir ? before.splitSpaces.get(location.parent) : undefined;
  const pxPerShare = space ? space.shareSpacePx / space.totalShare : available / (UNIT_SHARE * EVEN_SPLIT_PARTS);
  if (!(pxPerShare > 0)) return unavailable(TOO_SMALL);
  // Start even, but satisfy both minimums within the target's own pixels.
  const targetPx = Math.max(targetMinimum[axis], Math.min(available / EVEN_SPLIT_PARTS, available - newMinimum[axis]));
  const shares: InsertionShares = [targetPx / pxPerShare, (available - targetPx) / pxPerShare];
  const after = computeTileLayout(insertTile(root, insertedId, targetId, side, shares), size, options);
  const placed = after.tiles.get(insertedId);
  const remaining = after.tiles.get(targetId);
  if (!placed || !remaining || !fits(placed, newMinimum) || !fits(remaining, targetMinimum)) return unavailable(TOO_SMALL);
  if (!othersKeepRects(location.slot, before, after)) return unavailable(WOULD_RESIZE);
  return { valid: true, rect: placed, targetRect: remaining, shares };
}

/** Every tile outside the target's slot keeps its rect. Inactive tabs share the slot, so they resize with it. */
function othersKeepRects(targetSlot: TileSlot, before: TileLayout, after: TileLayout): boolean {
  const targetSlotIds = new Set(slotIds(targetSlot));
  return [...before.tiles].every(([id, rect]) => {
    const moved = after.tiles.get(id);
    return targetSlotIds.has(id) || (moved !== undefined && matches(rect, moved));
  });
}

/**
 * Plans a reflow placement: the target's share splits evenly, then the whole tree is laid out again.
 * With `growHeight`, the workspace may grow taller to fit the minimums (its owner lets it).
 */
export function planReflow(
  root: TileNode, insertedId: string, targetId: string, side: DockSide, size: TileSize, options: TileLayoutOptions, growHeight: boolean,
): InsertionPlan {
  return planReflowInLayout(root, insertedId, targetId, side, size, options, growHeight, computeTileLayout(root, size, options));
}

function planReflowInLayout(
  root: TileNode, insertedId: string, targetId: string, side: DockSide, size: TileSize, options: TileLayoutOptions, growHeight: boolean,
  before: TileLayout,
): InsertionPlan {
  const target = before.tiles.get(targetId);
  const unavailable = (reason: string): InsertionPlan => ({ valid: false, reason, rect: target ?? { x: 0, y: 0, ...size } });
  if (!target || findSlot(root, insertedId)) return unavailable(UNAVAILABLE);
  const next = insertTile(root, insertedId, targetId, side);
  const minimum = minimumSize(next, options);
  if (minimum.width > size.width + RECT_TOLERANCE_PX || (!growHeight && minimum.height > size.height + RECT_TOLERANCE_PX)) return unavailable(TOO_SMALL);
  const after = computeTileLayout(next, { width: size.width, height: Math.max(size.height, minimum.height) }, options);
  const rect = after.tiles.get(insertedId);
  const targetRect = after.tiles.get(targetId);
  return rect && targetRect ? { valid: true, rect, targetRect } : unavailable(UNAVAILABLE);
}

/**
 * Plans adding a tile as a new tab on `targetId`'s slot, proven on the tree with the tab added: the tree fits its
 * minimums and the new tab fits its slot. `preserve` also keeps every other tile's rect.
 */
export function planTab(
  root: TileNode, insertedId: string, targetId: string, size: TileSize, options: TileLayoutOptions,
  mode: PlacementMode = 'preserve', growHeight = false,
): InsertionPlan {
  return planTabInLayout(root, insertedId, targetId, size, options, mode, growHeight, computeTileLayout(root, size, options));
}

function planTabInLayout(
  root: TileNode, insertedId: string, targetId: string, size: TileSize, options: TileLayoutOptions,
  mode: PlacementMode, growHeight: boolean, before: TileLayout,
): InsertionPlan {
  const location = findSlot(root, targetId);
  const target = before.tiles.get(targetId);
  const unavailable = (reason: string): InsertionPlan => ({ valid: false, reason, rect: target ?? { x: 0, y: 0, ...size } });
  if (!location || !target || findSlot(root, insertedId)) return unavailable(UNAVAILABLE);
  const next = insertTile(root, insertedId, targetId, 'center');
  if (!fitsMinimum(next, size, options, growHeight)) return unavailable(TOO_SMALL);
  const after = computeTileLayout(next, { width: size.width, height: Math.max(size.height, minimumSize(next, options).height) }, options);
  const rect = after.tiles.get(insertedId);
  if (!rect || !fits(rect, options.minSizes.get(insertedId) ?? { width: 0, height: 0 })) return unavailable(TOO_SMALL);
  if (mode === 'preserve' && !othersKeepRects(location.slot, before, after)) return unavailable(WOULD_RESIZE);
  return { valid: true, rect, targetRect: rect };
}

/** A tree that would squeeze a tile below its minimum is no target; with `growHeight` only the width is fixed. */
function fitsMinimum(next: TileNode, size: TileSize, options: TileLayoutOptions, growHeight: boolean): boolean {
  const minimum = minimumSize(next, options);
  return minimum.width <= size.width + RECT_TOLERANCE_PX && (growHeight || minimum.height <= size.height + RECT_TOLERANCE_PX);
}

/** The tree with `movedId` merged into `targetId`'s slot as a tab, or null when it changes nothing or does not fit. */
export function planTabMerge(
  root: TileNode, movedId: string, targetId: string, size: TileSize, options: TileLayoutOptions, growHeight = false,
): TileNode | null {
  const next = addToTabs(root, movedId, targetId);
  return next !== root && fitsMinimum(next, size, options, growHeight) ? next : null;
}

/** The rendered result of moving a tile: the real dock or swap, laid out. Null when the move changes nothing. */
export function planMove(
  root: TileNode, movedId: string, targetId: string, zone: DropZone, size: TileSize, options: TileLayoutOptions, growHeight = false,
): { rect: LayoutRect; targetRect: LayoutRect; next: TileNode } | null {
  const source = findSlot(root, movedId);
  const target = findSlot(root, targetId);
  if (!source || !target || (zone === 'center' && source.slot === target.slot)) return null;
  // The centre swaps with what the target slot shows: its active tab.
  const next = zone === 'center' ? swapTiles(root, movedId, slotKey(target.slot)) : dock(root, movedId, targetId, zone);
  if (next === root || !fitsMinimum(next, size, options, growHeight)) return null;
  const minimum = minimumSize(next, options);
  const after = computeTileLayout(next, { width: size.width, height: Math.max(size.height, minimum.height) }, options);
  const rect = after.tiles.get(movedId);
  const targetRect = after.tiles.get(targetId);
  return rect && targetRect ? { rect, targetRect, next } : null;
}

export interface TileHit { targetId: string; zone: DropZone; rect: LayoutRect }

/** The tile and zone under a point in workspace coordinates; `exclude` (the dragged tile) is never a target. */
export function tileHitAt(tiles: ReadonlyMap<string, LayoutRect>, x: number, y: number, zones: readonly DropZone[], exclude?: string): TileHit | null {
  for (const [id, rect] of tiles) {
    if (id === exclude || rect.width <= 0 || rect.height <= 0) continue;
    if (x < rect.x || x > rect.x + rect.width || y < rect.y || y > rect.y + rect.height) continue;
    const zone = dropZoneAt(zones, (x - rect.x) / rect.width, (y - rect.y) / rect.height);
    return zone ? { targetId: id, zone, rect } : null;
  }
  return null;
}

export interface PlacementTarget extends TileHit {
  plan: InsertionPlan;
  available: ReadonlySet<DropZone>;
}

export interface PlacementPlanningOptions {
  mode?: PlacementMode;
  growHeight?: boolean;
  /** Supplies the tree and size the placement will edit. */
  prepare?: (targetId: string) => { root: TileNode; size: TileSize };
}

/** Hit-tests the shown slots and plans the selected zone and its alternatives on the tree being edited. */
export function planPlacementAt(
  root: TileNode, insertedId: string, size: TileSize, options: TileLayoutOptions,
  point: { x: number; y: number }, zones: readonly DropZone[], settings?: PlacementPlanningOptions,
): PlacementTarget | null {
  if (!zones.length) return null;
  const shown = computeTileLayout(root, size, options);
  const hit = tileHitAt(slotRects(shown), point.x, point.y, zones);
  if (!hit) return null;

  const planFor = placementPlanner(root, insertedId, size, options, hit.targetId, settings, shown);
  const plan = planFor(hit.zone);
  const available = new Set<DropZone>();
  for (const zone of new Set(zones)) {
    if ((zone === hit.zone ? plan : planFor(zone)).valid) available.add(zone);
  }
  return { ...hit, plan, available };
}

export function planPlacementForTarget(
  root: TileNode, insertedId: string, size: TileSize, options: TileLayoutOptions,
  targetId: string, zone: DropZone, settings?: PlacementPlanningOptions,
): InsertionPlan {
  return placementPlanner(root, insertedId, size, options, targetId, settings)(zone);
}

function placementPlanner(
  root: TileNode, insertedId: string, size: TileSize, options: TileLayoutOptions, targetId: string,
  { mode = 'preserve', growHeight = false, prepare }: PlacementPlanningOptions = {}, shown?: TileLayout,
): (zone: DropZone) => InsertionPlan {
  const prepared = prepare?.(targetId);
  const editRoot = prepared?.root ?? root;
  const editSize = prepared?.size ?? size;
  const before = shown && editRoot === root && editSize.width === size.width && editSize.height === size.height
    ? shown : computeTileLayout(editRoot, editSize, options);
  const target = before.slots.find(({ slot }) => slotIds(slot).includes(targetId));
  if (target?.collapsed) {
    const blocked: InsertionPlan = { valid: false, reason: 'Expand this panel before placing here', rect: target.rect };
    return () => blocked;
  }

  return (zone) => {
    if (zone === 'center') return planTabInLayout(editRoot, insertedId, targetId, editSize, options, mode, growHeight, before);
    return mode === 'reflow'
      ? planReflowInLayout(editRoot, insertedId, targetId, zone, editSize, options, growHeight, before)
      : planInsertion(editRoot, insertedId, targetId, zone, editSize, options, before);
  };
}
