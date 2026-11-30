// DOM-free entry: the tile tree, its edits and layout planning, with no components or stylesheet.
export { planTabFold, tabShowsName, FOLD_HYSTERESIS_PX, type TabFold, type TabFoldInput, type TabWidths } from './tabStripFold.js';
export { GUIDE_SNAP_PX, handleCentre, nearestGuide, resizeGuides, type AlignLayout, type ResizeGuide } from './resizeGuides.js';
export {
  computeTileLayout, DEFAULT_COLLAPSED_PX, equalisedShares, minimapSlotRects, minimumSize, resizedShares, slotRects, RESIZE_KEY_STEPS, RESIZE_STEP_RATIO,
  type LayoutHandle, type LayoutRect, type LayoutSlot, type ResizeSnap, type TileLayout, type TileLayoutOptions, type TileSize,
} from './layout.js';
export {
  planInsertion, planMove, planPlacementAt, planReflow, planTab, tileHitAt, TOO_SMALL, UNAVAILABLE, WOULD_RESIZE,
  type InsertionPlan, type PlacementMode, type PlacementPlanningOptions, type PlacementTarget, type TileHit,
} from './plan.js';
export { addToTabs, appendTile, dock, insertTile, moveTab, removeTile, resizeSplit, setActiveTab, swapTiles } from './tileEdits.js';
export { normalize } from './tileRepair.js';
export { pushedLayout, PUSH_KEY_STEP_PX, type PushedLayout, type PushTarget } from './push.js';
export {
  canCollapse, canCollapseAlone, canExpandAlone, collapsedIndices, collapseSlotAlone, expandSlotAlone, expandSlots, setSlotCollapsed,
  shareHolders, viewShares, type CollapsePermission,
} from './tileCollapse.js';
export {
  canonicalize, dropZoneAt, findSlot, findTile, slotIds, slotKey, tileIds, DOCK_EDGE_SHARE, MIN_SHARE_RATIO,
  type CollapseEdge, type DockSide, type DropZone, type TileCollapse, type InsertionShares, type SlotLocation, type SplitDir, type TileLeaf, type TileLocation,
  type TileNode, type TilePath, type TileSlot, type TileSplit, type TileTabs,
} from './tileTree.js';
