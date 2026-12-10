import { afterEach, describe, expect, it, vi } from 'vitest';
import { trackPointerDrag, type PointerDragEnd, type TrackPointerDragOptions } from '../_internal/trackPointerDrag.js';

/** jsdom has no PointerEvent: a MouseEvent carrying `pointerId` is what the primitive reads. */
function pointer(type: string, init: MouseEventInit & { pointerId?: number } = {}): PointerEvent {
  const event = new MouseEvent(type, { bubbles: true, cancelable: true, ...init });
  Object.defineProperty(event, 'pointerId', { value: init.pointerId ?? 1 });
  return event as PointerEvent;
}
const HELD = { buttons: 1 };
/** A pointer click carries its click count; a key-raised click has detail 0. */
const POINTER_CLICK = { detail: 1 };

function setup(overrides: Partial<TrackPointerDragOptions> = {}) {
  const ends: PointerDragEnd[] = [];
  const moves: PointerEvent[] = [];
  const drag = trackPointerDrag({
    press: pointer('pointerdown', { button: 0 }),
    onMove: (event) => moves.push(event),
    onEnd: (end) => ends.push(end),
    ...overrides,
  });
  return { drag, ends, moves };
}

/** Clicks `target` and reports whether the click reached its own listener. */
function clickReaches(target: EventTarget, init: MouseEventInit = POINTER_CLICK): boolean {
  const reached = vi.fn();
  target.addEventListener('click', reached);
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...init }));
  target.removeEventListener('click', reached);
  return reached.mock.calls.length > 0;
}

afterEach(() => {
  // Disarm any guard a test left armed.
  window.dispatchEvent(pointer('pointerdown'));
  document.body.innerHTML = '';
});

describe('trackPointerDrag', () => {
  it('reports held moves of its own pointer only', () => {
    const { moves } = setup();
    window.dispatchEvent(pointer('pointermove', { ...HELD, clientX: 5 }));
    window.dispatchEvent(pointer('pointermove', { ...HELD, clientX: 9, pointerId: 2 }));
    expect(moves.map((event) => event.clientX)).toEqual([5]);
  });

  it('ends on release with the pointerup', () => {
    const { ends } = setup();
    const up = pointer('pointerup');
    window.dispatchEvent(up);
    expect(ends).toEqual([{ reason: 'release', engaged: false, event: up }]);
  });

  it('a move with no button held ends the drag as a lost release, without reporting the move', () => {
    const { drag, ends, moves } = setup();
    drag.engage();
    window.dispatchEvent(pointer('pointermove', { buttons: 0 }));
    expect(moves).toEqual([]);
    expect(ends).toEqual([{ reason: 'lost-release', engaged: true, event: undefined }]);
  });

  it.each([
    ['blur', () => window.dispatchEvent(new Event('blur'))],
    ['pointercancel', () => window.dispatchEvent(pointer('pointercancel'))],
    ['contextmenu', () => document.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }))],
    ['dispose', (end: () => void) => end()],
  ] as const)('ends an engaged drag on %s', (reason, trigger) => {
    const { drag, ends } = setup();
    drag.engage();
    trigger(drag.end);
    expect(ends).toEqual([{ reason, engaged: true, event: undefined }]);
  });

  it('ends exactly once and stops listening', () => {
    const { drag, ends, moves } = setup();
    window.dispatchEvent(new Event('blur'));
    drag.end();
    window.dispatchEvent(pointer('pointerup'));
    window.dispatchEvent(pointer('pointermove', HELD));
    expect(ends.map((end) => end.reason)).toEqual(['blur']);
    expect(moves).toEqual([]);
  });

  it('losing pointer capture ends the drag', () => {
    const el = document.body.appendChild(document.createElement('div'));
    const { ends } = setup({ capture: el });
    el.dispatchEvent(pointer('lostpointercapture'));
    expect(ends.map((end) => end.reason)).toEqual(['lost-capture']);
  });

  it('Escape on an engaged drag ends it and consumes the key', () => {
    const { drag, ends } = setup();
    drag.engage();
    const later = vi.fn();
    document.addEventListener('keydown', later);
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(key);
    document.removeEventListener('keydown', later);
    expect(ends.map((end) => end.reason)).toEqual(['escape']);
    expect(key.defaultPrevented).toBe(true);
    expect(later).not.toHaveBeenCalled();
  });

  it('Escape before a drag engages ends the press but leaves the key to others', () => {
    const { ends } = setup();
    const key = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.body.dispatchEvent(key);
    expect(ends).toEqual([{ reason: 'escape', engaged: false, event: undefined }]);
    expect(key.defaultPrevented).toBe(false);
  });

  it('a context menu before a drag engages does not end it (macOS Ctrl-press)', () => {
    const { ends } = setup();
    document.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true }));
    expect(ends).toEqual([]);
  });

  describe('trailing click', () => {
    it.each([
      ['release', () => window.dispatchEvent(pointer('pointerup'))],
      ['escape', () => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))],
      ['blur', () => window.dispatchEvent(new Event('blur'))],
      ['lost-release', () => window.dispatchEvent(pointer('pointermove', { buttons: 0 }))],
      ['dispose', (end: () => void) => end()],
    ] as const)('an engaged drag ended by %s swallows the next click anywhere', (_reason, trigger) => {
      const target = document.body.appendChild(document.createElement('button'));
      const { drag } = setup();
      drag.engage();
      trigger(drag.end);
      expect(clickReaches(target)).toBe(false);
      expect(clickReaches(target)).toBe(true);
    });

    it('a press that never engaged keeps its click', () => {
      const target = document.body.appendChild(document.createElement('button'));
      setup();
      window.dispatchEvent(pointer('pointerup'));
      expect(clickReaches(target)).toBe(true);
    });

    it('a new press disarms the guard, so a fresh click is never eaten', () => {
      const target = document.body.appendChild(document.createElement('button'));
      const { drag } = setup();
      drag.engage();
      window.dispatchEvent(new Event('blur'));
      target.dispatchEvent(pointer('pointerdown'));
      expect(clickReaches(target)).toBe(true);
    });

    it('a keyboard click passes and leaves the guard armed', () => {
      const target = document.body.appendChild(document.createElement('button'));
      const { drag } = setup();
      drag.engage();
      window.dispatchEvent(pointer('pointerup'));
      expect(clickReaches(target, { detail: 0 })).toBe(true);
      expect(clickReaches(target)).toBe(false);
    });

    it('two drags ending back to back eat one click, not two', () => {
      const target = document.body.appendChild(document.createElement('button'));
      const first = setup();
      first.drag.engage();
      first.drag.end();
      const second = setup({ engaged: true });
      window.dispatchEvent(pointer('pointerup'));
      expect(second.ends[0]?.engaged).toBe(true);
      expect(clickReaches(target)).toBe(false);
      expect(clickReaches(target)).toBe(true);
    });
  });
});
