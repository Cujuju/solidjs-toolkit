import { createSignal, onCleanup, type Accessor } from 'solid-js';
import { DOCK_THRESHOLD_PX } from '../createDockGesture.js';
import type { TabGroup } from '../tileContext.js';

const PRIMARY_BUTTON = 0;
const REORDER_THRESHOLD_PX = 5;
const FORWARD_OVERLAP = 0.4;
const RETURN_OVERLAP = 0.7;
const DISPLACED_SHIFT = 0.5;

export interface TabStripDragOptions {
  /** Dock beyond the top and bottom by default, or beyond any edge. */
  dockBoundary?: 'vertical' | 'bounds';
  /** Start along the horizontal axis and reorder when the dragged tab overlaps its neighbour. */
  reorder?: 'edge-overlap';
  canStart?: (event: PointerEvent) => boolean;
}

interface EdgeDrag {
  ids: readonly string[];
  rects: readonly (DOMRect | undefined)[];
  source: number;
  rect: DOMRect;
  startX: number;
}

function edgeTarget(drag: EdgeDrag, clientX: number, previous: number): number {
  const { rect, rects, source, startX } = drag;
  const delta = clientX - startX;
  let target = source;
  for (const [index, neighbour] of rects.entries()) {
    if (index === source || !neighbour) continue;
    const direction = Math.sign(index - source);
    const displaced = direction > 0 ? index <= previous : index >= previous;
    const shift = displaced ? rect.width * DISPLACED_SHIFT : 0;
    const overlap = direction > 0
      ? rect.right + delta - neighbour.left + shift
      : neighbour.right - (rect.left + delta) + shift;
    const threshold = Math.min(rect.width, neighbour.width) * (displaced ? RETURN_OVERLAP : FORWARD_OVERLAP);
    if (overlap > threshold) target += direction;
  }
  return target;
}

export function createTabDrag(deps: {
  group: Accessor<TabGroup | null>;
  list: Accessor<HTMLElement | undefined>;
  button: (id: string) => HTMLElement | undefined;
  options: Accessor<TabStripDragOptions | undefined>;
}) {
  const [order, setOrder] = createSignal<string[] | null>(null);
  const [draggedId, setDraggedId] = createSignal<string | null>(null);
  const ids = () => order() ?? deps.group()?.ids ?? [];
  const boxOf = (id: string) => deps.button(id)?.getBoundingClientRect();
  let suppressClick = false;
  let endPress: (() => void) | undefined;
  onCleanup(() => endPress?.());

  const press = (id: string, event: PointerEvent) => {
    suppressClick = false;
    const list = deps.list();
    const options = deps.options();
    if (event.button !== PRIMARY_BUTTON || !list || options?.canStart?.(event) === false) return;

    const overlap = options?.reorder === 'edge-overlap';
    const { clientX: startX, clientY: startY } = event;
    let moved = false;
    let edgeDrag: EdgeDrag | undefined;
    const move = (next: PointerEvent) => {
      const deltaX = next.clientX - startX;
      if (!moved && !overlap && Math.hypot(deltaX, next.clientY - startY) < DOCK_THRESHOLD_PX) return;
      const band = list.getBoundingClientRect();
      const outsideY = next.clientY < band.top - DOCK_THRESHOLD_PX || next.clientY > band.bottom + DOCK_THRESHOLD_PX;
      const outsideX = next.clientX < band.left - DOCK_THRESHOLD_PX || next.clientX > band.right + DOCK_THRESHOLD_PX;
      if (outsideY || (options?.dockBoundary === 'bounds' && outsideX)) {
        moved = true;
        finish(false);
        deps.group()?.drag(id, next);
        return;
      }

      if (!moved) {
        if (overlap) {
          if (Math.abs(deltaX) < REORDER_THRESHOLD_PX) return;
          const initial = ids();
          const rects = initial.map(boxOf);
          const source = initial.indexOf(id);
          const rect = rects[source];
          if (!rect) return;
          edgeDrag = { ids: initial, rects, source, rect, startX: next.clientX };
        }
        moved = true;
        setDraggedId(id);
        if (edgeDrag) return;
      }

      const shown = ids();
      const previous = shown.indexOf(id);
      const others = (edgeDrag?.ids ?? shown).filter((other) => other !== id);
      const target = edgeDrag ? edgeTarget(edgeDrag, next.clientX, previous) : others.filter((other) => {
        const box = boxOf(other);
        return box !== undefined && box.left + box.width / 2 < next.clientX;
      }).length;
      if (edgeDrag && target === previous) return;
      others.splice(target, 0, id);
      setOrder(others);
    };

    const up = () => finish(true);
    const cancel = () => finish(false);
    const escape = (key: KeyboardEvent) => { if (moved && key.key === 'Escape') cancel(); };
    const finish = (commit: boolean) => {
      endPress?.();
      const shown = order();
      setOrder(null);
      setDraggedId(null);
      suppressClick = moved;
      if (commit && shown) deps.group()?.move(id, shown.indexOf(id));
    };

    endPress?.();
    endPress = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('blur', cancel);
      endPress = undefined;
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', escape, true);
    window.addEventListener('blur', cancel);
  };

  const consumeClick = (event: MouseEvent): boolean => {
    if (!suppressClick || event.detail === 0) return false;
    suppressClick = false;
    return true;
  };
  return { ids, draggedId, press, consumeClick };
}
