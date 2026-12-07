import { createSignal, getOwner, onCleanup } from 'solid-js';

/** `document.compatMode` with no doctype; CSSOM View then measures the viewport on `body`. */
const QUIRKS_COMPAT_MODE = 'BackCompat';

/** Capture phase is required because `scroll` does not bubble out of nested scrollers. */
const SCROLL_LISTENER_OPTIONS: AddEventListenerOptions = { capture: true, passive: true };

/**
 * Fixed-panel viewport. `client*` excludes classic scrollbars; `window.inner*` is the fallback
 * where the measured root has no layout box and reports 0 (jsdom).
 */
export function readViewportSize(): { vw: number; vh: number } {
  const root: Element | null =
    document.compatMode === QUIRKS_COMPAT_MODE ? document.body : document.documentElement;
  return {
    vw: root?.clientWidth || window.innerWidth,
    vh: root?.clientHeight || window.innerHeight,
  };
}

/** Viewport size — shared signal across all tooltip instances. */
const [vpSize, setVpSize] = createSignal(
  typeof document !== 'undefined' ? readViewportSize() : { vw: 1920, vh: 1080 },
  { equals: (a, b) => a.vw === b.vw && a.vh === b.vh },
);

/** Public read-only accessor for the viewport size (see `readViewportSize`). */
export const viewportSize = vpSize;

/** Re-reads the viewport size into the shared signal (no-op on SSR or when unchanged). */
export function refreshViewportSize(): void {
  if (typeof document !== 'undefined') setVpSize(readViewportSize());
}

/**
 * Bumped at most once per animation frame on scroll while active; read only to subscribe, since
 * a fixed panel's captured point or rect goes stale on scroll.
 */
const [scrollTick, setScrollTick] = createSignal(0);

/** Public read-only accessor for the scroll counter (see `scrollTick`). */
export const viewportScrollTick = scrollTick;

export interface ViewportListenerOptions {
  /** Invoked synchronously on capture-phase scroll (e.g. `hideOnScroll` dismissal). */
  onScroll?: () => void;
}

// One shared resize + capture-phase scroll listener, attached only while >=1 consumer is active.
let activeViewportListeners = 0;
let scrollRafId: number | null = null;
const scrollDismissCallbacks = new Set<() => void>();

function onWindowResize(): void {
  setVpSize(readViewportSize());
}

function flushScrollTick(): void {
  scrollRafId = null;
  if (activeViewportListeners === 0) return;
  setScrollTick((n) => n + 1);
}

function onWindowScroll(): void {
  if (scrollDismissCallbacks.size > 0) {
    for (const cb of [...scrollDismissCallbacks]) cb();
  }
  if (activeViewportListeners === 0) return;
  if (typeof requestAnimationFrame !== 'function') {
    setScrollTick((n) => n + 1);
    return;
  }
  if (scrollRafId !== null) return;
  scrollRafId = requestAnimationFrame(flushScrollTick);
}

function attachViewportListeners(): void {
  refreshViewportSize();
  window.addEventListener('resize', onWindowResize);
  window.addEventListener('scroll', onWindowScroll, SCROLL_LISTENER_OPTIONS);
}

function detachViewportListeners(): void {
  window.removeEventListener('resize', onWindowResize);
  window.removeEventListener('scroll', onWindowScroll, SCROLL_LISTENER_OPTIONS);
  if (scrollRafId !== null) {
    if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(scrollRafId);
    scrollRafId = null;
  }
}

/**
 * Ref-counted viewport listener lease. Attaches shared `resize` and capture-phase `scroll`
 * listeners on 0→1 and detaches them (cancelling any pending scroll rAF) on 1→0.
 */
export function acquireViewportListeners(options?: ViewportListenerOptions): () => void {
  if (typeof window === 'undefined') return () => {};
  const onScroll = options?.onScroll;
  if (onScroll) scrollDismissCallbacks.add(onScroll);
  activeViewportListeners += 1;
  if (activeViewportListeners === 1) attachViewportListeners();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    if (onScroll) scrollDismissCallbacks.delete(onScroll);
    activeViewportListeners -= 1;
    if (activeViewportListeners === 0) detachViewportListeners();
  };
}

/**
 * Acquires a viewport listener lease, auto-releasing on Solid cleanup when called inside an
 * active reactive owner. Returns the idempotent release callback.
 */
export function ensureViewportListeners(): () => void {
  const release = acquireViewportListeners();
  if (getOwner()) onCleanup(release);
  return release;
}
