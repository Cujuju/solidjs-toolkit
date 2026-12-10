/** Why a pointer drag ended. Only `release` carries the pointerup. */
export type PointerDragEndReason =
  /** The pressing pointer was released inside the window. */
  | 'release'
  /** A move arrived with no button held: the release happened where the window never saw it. */
  | 'lost-release'
  | 'escape'
  /** A context menu opened mid-drag; it takes the release. */
  | 'contextmenu'
  | 'blur'
  | 'pointercancel'
  | 'lost-capture'
  /** The owner ended it: unmount, a newer press, or a hand-off to another gesture. */
  | 'dispose';

export interface PointerDragEnd {
  reason: PointerDragEndReason;
  /** The press had become a drag. Its trailing click is swallowed. */
  engaged: boolean;
  /** The pointerup, for `release` only. */
  event?: PointerEvent;
}

export interface TrackPointerDragOptions {
  /** The press. A `PointerEvent` limits the gesture to its pointer; a `mousedown` accepts any. */
  press: MouseEvent;
  /** Already a drag, continued from another gesture. */
  engaged?: boolean;
  /** Holds pointer capture for the gesture; losing it ends the drag. */
  capture?: Element;
  /** Each move of the pressing pointer while a button is held, before and after engaging. */
  onMove: (event: PointerEvent) => void;
  /** Runs exactly once, however the gesture ends, after its listeners are removed. */
  onEnd: (end: PointerDragEnd) => void;
}

export interface PointerDrag {
  engaged: () => boolean;
  /** The press became a drag: Escape is consumed, a context menu ends it, and its trailing click is swallowed. */
  engage: () => void;
  /** Ends the gesture as `dispose`. No-op once ended. */
  end: () => void;
}

/** `MouseEvent.buttons` with nothing pressed. */
const NO_BUTTONS = 0;
/** `MouseEvent.detail` of a click a key raised (Enter or Space on a control), not a pointer. */
const KEYBOARD_CLICK_DETAIL = 0;

let disarmClickGuard: (() => void) | undefined;

/** Swallows the click a drag's release produces, wherever it lands. A new press disarms it; keyboard clicks pass. */
function swallowTrailingClick(): void {
  disarmClickGuard?.();
  const swallow = (event: MouseEvent) => {
    if (event.detail === KEYBOARD_CLICK_DETAIL) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    disarm();
  };
  const disarm = () => {
    window.removeEventListener('click', swallow, true);
    window.removeEventListener('pointerdown', disarm, true);
    if (disarmClickGuard === disarm) disarmClickGuard = undefined;
  };
  window.addEventListener('click', swallow, true);
  window.addEventListener('pointerdown', disarm, true);
  disarmClickGuard = disarm;
}

/**
 * One press-to-release lifecycle. Every way it can end (release, a lost release, Escape, context menu,
 * blur, pointercancel, lost capture, dispose) runs one end path, which swallows an engaged drag's trailing click.
 */
export function trackPointerDrag(options: TrackPointerDragOptions): PointerDrag {
  const { press, capture } = options;
  const pointerId = 'pointerId' in press ? (press as PointerEvent).pointerId : undefined;
  const ours = (event: PointerEvent) => pointerId === undefined || event.pointerId === pointerId;
  let engaged = options.engaged ?? false;
  let ended = false;

  const finish = (reason: PointerDragEndReason, event?: PointerEvent) => {
    if (ended) return;
    ended = true;
    window.removeEventListener('pointermove', move);
    window.removeEventListener('pointerup', release);
    window.removeEventListener('pointercancel', cancelled);
    window.removeEventListener('keydown', keydown, true);
    window.removeEventListener('contextmenu', contextmenu, true);
    window.removeEventListener('blur', blurred);
    capture?.removeEventListener('lostpointercapture', lostCapture);
    if (pointerId !== undefined && capture?.hasPointerCapture?.(pointerId)) capture.releasePointerCapture(pointerId);
    if (engaged) swallowTrailingClick();
    options.onEnd({ reason, engaged, event: reason === 'release' ? event : undefined });
  };
  const move = (event: PointerEvent) => {
    if (!ours(event)) return;
    if (event.buttons === NO_BUTTONS) finish('lost-release');
    else options.onMove(event);
  };
  const release = (event: PointerEvent) => { if (ours(event)) finish('release', event); };
  const cancelled = (event: PointerEvent) => { if (ours(event)) finish('pointercancel'); };
  // Before a drag engages there is nothing visible to cancel, so the key stays free for other handlers.
  const keydown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    if (engaged) { event.preventDefault(); event.stopImmediatePropagation(); }
    finish('escape');
  };
  // Engaged only: macOS raises contextmenu on a Ctrl-press, which a press may use as a drag modifier.
  const contextmenu = () => { if (engaged) finish('contextmenu'); };
  const blurred = () => finish('blur');
  const lostCapture = () => finish('lost-capture');

  window.addEventListener('pointermove', move);
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', cancelled);
  window.addEventListener('keydown', keydown, true);
  window.addEventListener('contextmenu', contextmenu, true);
  window.addEventListener('blur', blurred);
  if (capture && pointerId !== undefined) {
    capture.setPointerCapture?.(pointerId);
    capture.addEventListener('lostpointercapture', lostCapture);
  }

  return {
    engaged: () => engaged,
    engage: () => { if (!ended) engaged = true; },
    end: () => finish('dispose'),
  };
}
