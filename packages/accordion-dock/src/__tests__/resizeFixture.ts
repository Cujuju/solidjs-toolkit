import { createRoot, createSignal } from 'solid-js';
import { createResize, DEFAULT_MIN_SIZE_PX, type ResizeApi, type ResizeHost } from '../resize.js';
import { defined } from '../../../_shared/testing.js';

/** Overdrag distance past a floor that commits a collapse. Mirrors the module's
 *  private COLLAPSE_OVERDRAG_PX; if that value moves, these tests should fail. */
export const COLLAPSE_OVERDRAG_PX = 40;

interface Harness {
  api: ResizeApi;
  sizes: () => Readonly<Record<string, number>>;
  collapsed: string[];
  /** Every `previewSizes` call, in order — the intermediate states of a gesture. */
  previews: Readonly<Record<string, number>>[];
  /** Every `commitSizes` call. A gesture must produce exactly one. */
  commits: Readonly<Record<string, number>>[];
  dispose: () => void;
}

interface HarnessSpec {
  /** Open ids in visual order, with the extent each element reports. */
  boxes: Record<string, number>;
  ids?: string[];
  axis?: 'x' | 'y';
  direction?: 1 | -1;
  minSizes?: Record<string, number>;
  /** Ids that refuse to collapse (a leaf, or a consumer-controlled pane). */
  uncollapsible?: string[];
  /** Visual px per layout px, as an ancestor `transform: scale()` applies. Default 1 (no `offset*`, as jsdom). */
  scale?: number;
}

export function harness(spec: HarnessSpec): Harness {
  const ids = spec.ids ?? Object.keys(spec.boxes);
  const axis = spec.axis ?? 'x';
  const collapsed: string[] = [];

  /* Sizes mirrored out of the signal so the fake rects can read them. See DESIGN_NOTES.md § src/__tests__/resize.test.ts:49. */
  let applied: Readonly<Record<string, number>> = {};

  const els = new Map<string, HTMLElement>();
  for (const id of ids) {
    const el = document.createElement('div');
    const extent = defined(spec.boxes[id], `box ${id}`);
    const scale = spec.scale ?? 1;
    el.getBoundingClientRect = () => {
      const size = (applied[id] ?? extent) * scale;
      return { width: axis === 'x' ? size : 0, height: axis === 'y' ? size : 0 } as DOMRect;
    };
    if (spec.scale !== undefined) {
      // The layout box, unscaled and whole-pixel, as browsers report `offset*`.
      const layout = (): number => Math.round(applied[id] ?? extent);
      Object.defineProperty(el, 'offsetWidth', { get: () => (axis === 'x' ? layout() : 0) });
      Object.defineProperty(el, 'offsetHeight', { get: () => (axis === 'y' ? layout() : 0) });
    }
    els.set(id, el);
  }

  let dispose = (): void => {};
  let api!: ResizeApi;
  let sizes!: () => Readonly<Record<string, number>>;
  const previews: Readonly<Record<string, number>>[] = [];
  const commits: Readonly<Record<string, number>>[] = [];

  createRoot((d) => {
    dispose = d;
    const [sizeMap, setSizeMap] = createSignal<Readonly<Record<string, number>>>({});
    sizes = sizeMap;
    const host: ResizeHost = {
      axis: () => axis,
      direction: () => spec.direction ?? 1,
      visualOpenIds: () => ids,
      elementOf: (id) => els.get(id),
      minSizeOf: (id) => spec.minSizes?.[id] ?? DEFAULT_MIN_SIZE_PX,
      sizes: sizeMap,
      // Both writers move the signal — the difference is what ELSE they do in the
      // real host (persist, notify), which is exactly what these arrays record.
      previewSizes: (next) => {
        previews.push(next);
        applied = next;
        setSizeMap(next);
      },
      commitSizes: (next) => {
        commits.push(next);
        applied = next;
        setSizeMap(next);
      },
      collapse: (id) => {
        if (spec.uncollapsible?.includes(id) === true) return false;
        collapsed.push(id);
        return true;
      },
      canCollapse: (id) => spec.uncollapsible?.includes(id) !== true,
    };
    api = createResize(host);
  });

  return { api, sizes, collapsed, previews, commits, dispose };
}

/** A pointerdown on a splitter. `currentTarget` is what the engine captures on. */
export function down(api: ResizeApi, id: string, at: number, axis: 'x' | 'y' = 'x'): void {
  const el = document.createElement('div');
  const e = new PointerEvent('pointerdown', {
    clientX: axis === 'x' ? at : 0,
    clientY: axis === 'y' ? at : 0,
    bubbles: true,
  });
  Object.defineProperty(e, 'currentTarget', { value: el, configurable: true });
  api.begin(id, e);
}

export function move(to: number, axis: 'x' | 'y' = 'x'): void {
  window.dispatchEvent(
    new PointerEvent('pointermove', {
      clientX: axis === 'x' ? to : 0,
      clientY: axis === 'y' ? to : 0,
      bubbles: true,
      // A real drag's moves report the held button; none held means a lost release.
      buttons: 1,
    }),
  );
}

export function up(): void {
  window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
}
