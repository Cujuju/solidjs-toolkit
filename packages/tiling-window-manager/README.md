# @cujuju/solidjs-tiling-window-manager

Split-pane tiles for SolidJS. Users resize tiles by dragging the gaps, re-dock them by dragging a grip, and add new ones by pointing at a spot. Extracted from StockApp's tiled workspace.

- **Controlled:** you own the layout tree (`layout` / `onLayoutChange`) and save it however you like. `normalize()` repairs a saved tree.
- **Resize:** drag a gap; it snaps to 0.5% steps, and holding Ctrl drags freely. Arrow keys move a focused gap 1%; double-click splits the two sides evenly. Esc, switching apps or a lost release cancels a gap drag and restores the sizes. Tiles never shrink below `minSize`.
- **Move:** bind `tile.startMove` to a grip's `onPointerDown`. Dropping on another tile's edge docks the tile beside it; dropping on its centre swaps them. Esc cancels, as does a release the window never saw (over an app-region drag area, or after switching apps). The click a drag's release produces never reaches anything, however the drag ended. Buttons and other controls inside the grip keep their clicks. To make a control itself the grip, mark it `data-twm-grip` (`GRIP_ATTR`): a press that travels drags the tile, and a plain click still reaches the control.
- **Add:** set `placing` to `{ id, label }`. Hovering previews the split, and clicking places the tile. Spots that won't work are shown in red with the reason. An empty workspace places the tile at once.
  - `placement="preserve"` (the default): the new tile only splits the tile it is placed on. Both keep their minimums, and every other tile stays put (`planInsertion`).
  - `placement="reflow"`: the new tile takes half the target's share, and other tiles may move but never drop below their minimums (`planReflow`). Use this when a full workspace should still accept tiles.
- **Grow:** with `growHeight`, the workspace sets its own `min-height` to its tiles' minimums, so placing or moving tiles can make it taller. Put it in a scrolling container.
- **Box model:** tiles fill the workspace's padding box (absolutely positioned, ignoring padding). Every height the workspace sets on itself (`min-height`, `--twm-min-height`, push mode's `height`) adds its borders under `box-sizing: border-box` and subtracts its padding under `content-box`, so a bordered or padded workspace never clips its tiles. `heightPx` and `minHeightPx` are padding-box pixels too. Changing border and padding by equal and opposite amounts resizes neither box a ResizeObserver can watch, so the workspace misses that change until its next resize.
- **Push resize:** with `verticalResize="push"`, a horizontal divider resizes the tile above it and moves everything below, and a handle on the bottom edge resizes the bottom tiles. The workspace's height changes with them: `onLayoutChange(next, heightPx)` reports it, and the owner passes it back as `heightPx`. Dragging near the scroller's edge scrolls it. The content is never shorter than the tiles' minimums, which also become the workspace's default `min-height` (`--twm-min-height`); host CSS or `style` can override it. Collapse applies to the top-level column and rows, and open tiles stretch to fill the workspace when the content height falls below the floor.

Opt-in features:

- **Tab groups** (`tabs`, or `tabs={{ target }}`): a centre drop asks **Swap** or **Tab**; a drop on an element marked `data-twm-tab-target` (usually the header), or matching the `target` selector, joins as a tab directly. Put `<TabStrip tile={tile} label={…} />` in the header: click or arrow keys select, dragging along the strip reorders, dragging off it docks the tab elsewhere. With an `icon`, names fold away (inactive first) when room runs out, and a More button lists every tab. Placing on a tile's centre adds the new tile as a tab.
- **Centre-drop actions** (`centerDropActions`): replace what a centre drop offers. The function receives the defaults `{ swap, tab }` (planned by the workspace) and returns the list: each action has a `label`, an optional `icon`, an optional `disabledReason(drop)` that returns why it can't run (shown as a tooltip on the disabled item), and `run({ movedId, targetId })`. One action runs at once; two or more open a menu, which the workspace positions, focuses and closes (Esc, a click outside, or a choice). The centre zone is offered only while some action is enabled. Unset, the list is Swap, plus Tab when tabs are on.

  ```tsx
  centerDropActions={({ swap }) => [
    { ...swap, label: 'Swap charts' },
    { label: 'Replace symbol', disabledReason: ({ movedId, targetId }) => (same(movedId, targetId) ? 'Same symbol' : undefined), run: replace },
  ]}
  ```
- **Collapse** (`collapse`, or `collapse={{ barPx, stripPx }}`): `tile.collapse.set(edge)` folds a tile to a strip; the open neighbour on the other side shows its space, and reopening puts every tile back where it was. `expandAlone` / `collapseAlone` roll a split's siblings; each action has a `can…` check that gives a reason when it cannot run. `tile.collapse.peek()` tells a strip where its content could open and how far.
- **Resize readout** (`readout`, or `readout={{ color }}`): while a gap is dragged, a panel shows every share and length in its split. Shift moves it to the other side.
- **Guides** (`alignWith={[{ name, layout }]}`): a dragged gap snaps to the same-axis gaps of other layouts (sibling workspaces) laid out at this size, and the readout names the one it lined up with.
- **Drop outside** (`onDropOutside`, `onDragPhase`): a drag released outside the browser window calls `onDropOutside(id, event)` instead of docking, so the host can hand the tile to another window. A lone tile can then be dragged too. `onDragPhase` reports `start`, `outside`, `inside` and `end` (before `onDropOutside`), for drawing where the tile would land.
- **Host-handled drops** (`onDragMove`, `onRelease`): `onDragMove(id, event)` reports each pointer move of a tile drag. `onRelease(id, drop, event)` runs first on release, with the drop the workspace would apply (`{ targetId, zone, tab }`, or null). Return true when you handled it (copy on Alt, or a drop on something outside the workspace): nothing else runs. A lone tile can then be dragged too. Escape, blur, a lost release or a cancelled pointer ends the drag without `onRelease`, so clear any preview on `onDragPhase('end')`.
- **Overlay reports** (`onOverlayChange`): `true` while workspace UI covers the tiles (a tile or divider drag, the placement layer, the centre-drop menu, a tab strip's More menu), `false` when the last closes. A host with native views over tiles (an embedded `WebContentsView`) hides them meanwhile.
- **Keyboard placement** (`keyboardPlacement`, or `keyboardPlacement={{ label }}`): while placing, Tab moves between tiles, arrow keys pick a side (T picks the centre when tabs are on), Enter places and Esc cancels.

```tsx
import { TabStrip, TilingWorkspace, normalize, type TileNode } from '@cujuju/solidjs-tiling-window-manager';
import '@cujuju/solidjs-tiling-window-manager/styles.css';

<TilingWorkspace
  layout={layout()}
  onLayoutChange={setLayout}
  minSize={(id) => ({ width: 200, height: 140 })}
  placing={placing()}
  onPlace={(id, next) => { addPanel(id); setLayout(next); setPlacing(null); }}
  onPlacingCancel={() => setPlacing(null)}
  tabs
  collapse
  readout
  keyboardPlacement
>
  {(tile) => (
    <section>
      <header onPointerDown={tile.startMove} data-twm-tab-target>
        {tile.tabs() ? <TabStrip tile={tile} label={(id) => titleOf(id)} /> : titleOf(tile.id)}
        <button onClick={() => tile.collapse.set(tile.collapse.edge() ? null : 'left')}>Fold</button>
        <button onClick={tile.remove}>×</button>
      </header>
      …
    </section>
  )}
</TilingWorkspace>
```

The workspace fills its own box. Give it a height. A collapsed tile keeps rendering at strip size, so show only its header there.

### Custom tab strips

- `room` overrides the strip's measured width. Pass an accessor returning the available pixels, or `null` to keep all names visible.
- `trailing` renders controls after the tablist. Their measured width and the list's end padding count toward folding.
- `wrapTab(id, showName, content)` wraps a tab's icon and label, for example with a tooltip. The toolkit keeps the button and its keyboard and drag behavior.
- `more` supplies a custom overflow trigger and menu. Provide the trigger's pixel `width(strip)` and a `render` function. Use its controls to toggle, close, or select by ID. The renderer handles dismissal and can position the menu at `anchor()`.
- `listProps` and `tabProps` set classes and accessible labels or relationships. `scrollActiveTab` scrolls to the active tab.
- `drag` can restrict which presses start a drag or allow docking past either end of the list. `reorder: 'edge-overlap'` starts reordering on horizontal motion and uses the dragged tab's edges to choose its slot.

## Model

These are pure functions with no DOM. Import them from `@cujuju/solidjs-tiling-window-manager/model` where no DOM exists (Node, tests): the root entry also loads components and the stylesheet. Every edit returns a canonical tree: no row directly inside a row, every share positive and finite, and only collapse flags that can hold.

- Tree: `insertTile`, `dock`, `swapTiles`, `removeTile`, `resizeSplit`, `appendTile`, `addToTabs`, `moveTab`, `setActiveTab`, `normalize`.
- Collapse: `setSlotCollapsed`, `canCollapse`, `expandSlotAlone`, `collapseSlotAlone`, `shareHolders`, `viewShares`.
- Layout and planning: `computeTileLayout`, `minimumSize`, `resizedShares`, `planInsertion`, `planReflow`, `planTab`, `planMove`, `resizeGuides`, `planTabFold`.
- `minimapSlotRects` maps slot IDs to normalised rectangles without pixel gaps or minimums. `expandSlots` opens selected slots without changing their stored shares.
- `planPlacementAt(root, insertedId, size, options, { x, y }, zones, settings?)` plans a new tile at workspace-local coordinates. A hit returns the slot ID, zone, shown rect, insertion plan, and valid zones. Folded slots require expansion. A host that opens the slot as part of the edit can supply the same `prepare(targetId)` for its preview and commit.

A slot is a tile or a tab group. Collapse state lives on slots: a collapsed slot keeps its own share as its come-back size while the neighbour that shows its space holds it. In push mode, a fold in the top-level column records its come-back height in pixels (`collapsed.comeBackPx`), so content height changes and edits never resize it.

## Theming

Set the `--twm-*` custom properties: `accent`, `accent-soft`, `danger`, `danger-soft`, `border`, `border-strong`, `surface`, `text`, `text-muted`, `shadow`, `radius`, and `handle-grab`: the divider's grab width (default 12px), which overhangs a narrower gap.

## Not included

- Moving a tile between windows: `onDropOutside` reports the release, and opening or targeting the other window is left to you.
- Hover peeks for collapsed tiles: `tile.collapse.peek()` gives the edge and reach, and drawing the peek is left to you.
