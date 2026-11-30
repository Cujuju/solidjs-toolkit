import { createAfterPaint, floatingBounds, safeAddEventListener } from '@cujuju/solidjs-hooks';
import { createEffect, createMemo, createSignal, onCleanup, Show, useContext, type JSX } from 'solid-js';
import { CustomSubmenuScope, type SubmenuScope } from './_internal/submenuScope.js';
import { createSubmenuHover } from './submenuHover.js';
import { computeSubmenuStyle, type SubmenuStyle } from './submenuPosition.js';
import { SubmenuFlyout } from './SubmenuFlyout.js';
import type { ContextMenuSubmenu } from './types.js';

/** First control a keyboard-opened submenu focuses: an enabled row button or slider. */
const FLYOUT_FOCUS_SELECTOR = 'button:not(:disabled), input';

interface SubmenuTriggerProps {
  /** Flyout entries and options; label and icon are not rendered or searched. */
  submenu: ContextMenuSubmenu;
  /** Trigger content; rendered inside the library's trigger button. */
  children: JSX.Element;
  /** Extra classes on the trigger button (it already carries the library's item classes). */
  class?: string;
  disabled?: boolean;
}

export function ContextMenuSubmenuTrigger(props: SubmenuTriggerProps): JSX.Element {
  const scope = useContext(CustomSubmenuScope);
  if (!scope) {
    throw new Error('ContextMenuSubmenuTrigger must be rendered inside a custom entry of a ContextMenu.');
  }
  return <SubmenuItem {...props} scope={scope} />;
}

export function SubmenuItem(props: Omit<SubmenuTriggerProps, 'children'> & {
  children?: JSX.Element;
  scope: SubmenuScope;
  builtin?: boolean;
}) {
  const { menu, activeSubmenu, setActiveSubmenu, aimLock } = props.scope;
  const key = Symbol();
  const [filter, setFilter] = createSignal('');
  const [flyoutStyle, setFlyoutStyle] = createSignal<Partial<SubmenuStyle>>({});
  let wrapperRef: HTMLDivElement | undefined;
  let flyoutRef: HTMLDivElement | undefined;
  let searchRef: HTMLInputElement | undefined;
  let triggerRef: HTMLButtonElement | undefined;
  /** Set by a keyboard open; the opening frame then moves focus into the flyout. */
  let focusOnOpen = false;
  let resizeObserver: ResizeObserver | undefined;

  const isOpen = createMemo(() => activeSubmenu() === key);
  const triggerAnchor = () => wrapperRef ?? triggerRef;
  const afterPaint = createAfterPaint();
  const afterResize = createAfterPaint();

  function positionFlyout() {
    const anchor = triggerAnchor();
    if (!flyoutRef || !anchor) return;
    const triggerRect = anchor.getBoundingClientRect();
    const flyoutRect = flyoutRef.getBoundingClientRect();
    // Anchor on the OUTER parent menu rect; fall back to the wrapper
    // rect when the parent ref is not wired yet (late ref population).
    const parentRect = menu.parentMenuRef()?.getBoundingClientRect() ?? triggerRect;
    setFlyoutStyle(
      computeSubmenuStyle({
        triggerRect,
        parentRect,
        flyoutRect,
        bounds: floatingBounds(),
        scrollable: props.submenu.scrollable ?? false,
      }),
    );
  }

  /** Click or keyboard: a deliberate open, never deferred. */
  function open() {
    if (!props.disabled) setActiveSubmenu(key);
  }

  function close() {
    setActiveSubmenu((active) => active === key ? undefined : active);
  }

  const hover = createSubmenuHover({
    key,
    lock: aimLock,
    isOpen,
    trigger: triggerAnchor,
    flyout: () => flyoutRef,
    close,
  });

  /** Native capture listeners: delegated or bubbling ones miss moves a trigger child stops. */
  function samplePointer(el: HTMLElement) {
    const sample = hover.onTriggerPointerSample as EventListener;
    safeAddEventListener(el, 'pointerenter', sample, { capture: true, passive: true });
    safeAddEventListener(el, 'pointermove', sample, { capture: true, passive: true });
  }

  /** Pointer hover: deferred while a sibling submenu holds the aim. */
  function hoverOpen() {
    if (props.disabled) return;
    hover.endAim();
    aimLock.request(key);
  }

  // Unmounting drops the aim without handing off, and any deferred open of this row.
  onCleanup(() => {
    hover.detach();
    aimLock.withdraw(key);
  });
  onCleanup(close);
  createEffect(() => {
    if (!props.disabled) return;
    aimLock.withdraw(key);
    close();
  });

  function focusFlyout() {
    if (props.submenu.scrollable) searchRef?.focus();
    else flyoutRef?.querySelector<HTMLElement>(FLYOUT_FOCUS_SELECTOR)?.focus();
  }

  function openFromKeyboard() {
    if (props.disabled) return;
    hover.endAim();
    if (isOpen() && flyoutRef?.matches(':popover-open')) {
      focusFlyout();
      return;
    }
    focusOnOpen = true;
    open();
  }

  function onTriggerClick(e: MouseEvent) {
    // Opening a flyout is not a click on the enclosing custom row; built-in rows keep bubbling.
    if (!props.builtin) e.stopPropagation();
    // `detail === 0`: Enter/Space synthesised this click. A pointer already opened it on hover.
    if (e.detail === 0) openFromKeyboard();
    else open();
  }

  function onTriggerKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowRight') return;
    e.preventDefault();
    openFromKeyboard();
  }

  // ArrowLeft closes only this level. Left in the search field still moves its caret.
  function onFlyoutKeyDown(e: KeyboardEvent) {
    if (e.key !== 'ArrowLeft' || e.target instanceof HTMLInputElement) return;
    e.preventDefault();
    e.stopPropagation();
    close();
    triggerRef?.focus();
  }

  function stopFlyoutClick(e: MouseEvent) {
    e.stopPropagation();
  }

  // Effect transitions disconnect only on close; an open submenu unmounting must too.
  onCleanup(() => resizeObserver?.disconnect());

  // Top-layer order is document-wide LIFO, so lifting only the parent would put it
  // above the grandparent too; lift the whole chain, nearest first.
  function promoteParentChain() {
    const parent = menu.parentMenuRef();
    if (parent && parent.matches(':popover-open')) {
      parent.hidePopover();
      parent.showPopover();
    }
    menu.promoteAncestors?.();
  }

  // Positions the flyout, observes resizes, and drives top-layer membership.
  // LIFO would paint the submenu above its parent, so the parent re-promotes
  // after it opens (hide+show in one frame, no flicker).
  createEffect(() => {
    if (isOpen()) {
      afterPaint(() => {
        // A close before this frame leaves flyoutRef pointing at a detached flyout.
        if (!isOpen()) return;
        if (flyoutRef) {
          if (!flyoutRef.matches(':popover-open')) {
            flyoutRef.showPopover();
          }
          // Measure only once shown: the solid flyout is a closed [popover], display:none (0x0)
          // until open. GlassMenu's `display: flex` overrides that, so glass measured fine.
          positionFlyout();
          // Re-promote the parent ABOVE the just-shown submenu. The spec requires
          // hidePopover() before showPopover(), and the submenu must show FIRST.
          promoteParentChain();
          resizeObserver?.disconnect();
          // A ResizeObserver tick can queue after disconnect or after
          // the flyout closes; afterResize coalesces + cancels-on-
          // cleanup so a stale tick can't reposition a disposed flyout.
          resizeObserver = new ResizeObserver(() => afterResize(positionFlyout));
          resizeObserver.observe(flyoutRef);
          hover.attach(menu.parentMenuRef());
        }
        if (props.submenu.scrollable || focusOnOpen) focusFlyout();
        focusOnOpen = false;
      });
    } else {
      focusOnOpen = false;
      resizeObserver?.disconnect();
      hover.detach();
      if (flyoutRef && flyoutRef.matches(':popover-open')) {
        flyoutRef.hidePopover();
      }
      setFilter('');
    }
  });

  // Set `popover` via ref: Solid's JSX types lack the global attr. Manual mode — the menu's
  // own listeners and [data-popover-stack] own dismiss.
  const setFlyout = (el: HTMLDivElement) => {
    flyoutRef = el;
    el.setAttribute('popover', 'manual');
  };

  const renderTrigger = () => (
    <button
      ref={(el) => {
        triggerRef = el;
        // Bound on the button, not delegated: stopping here must precede a native row listener.
        if (!props.builtin) {
          safeAddEventListener(el, 'click', onTriggerClick as EventListener);
          samplePointer(el);
        }
      }}
      type="button"
      class={`cujuju-context-menu-item cujuju-context-menu-item-has-submenu${props.class ? ` ${props.class}` : ''}`}
      disabled={props.disabled}
      aria-haspopup="menu"
      aria-expanded={isOpen()}
      onMouseEnter={props.builtin ? undefined : hoverOpen}
      onPointerLeave={props.builtin ? undefined : hover.onTriggerPointerLeave}
      onClick={props.builtin ? onTriggerClick : undefined}
      onKeyDown={onTriggerKeyDown}
    >
      {props.builtin ? (
        <>
          <Show when={props.submenu.icon}>
            {(icon) => <span class="cujuju-context-menu-icon">{icon()}</span>}
          </Show>
          <span class="cujuju-context-menu-label">{props.submenu.label}</span>
          <span class="cujuju-context-menu-chevron" aria-hidden="true">
            {menu.surface === 'solid' ? '▶' : '›'}
          </span>
        </>
      ) : props.children}
    </button>
  );

  const renderFlyout = () => (
    <SubmenuFlyout
      open={isOpen()}
      surface={menu.surface}
      style={flyoutStyle()}
      scrollable={props.submenu.scrollable}
      entries={props.submenu.children}
      filter={filter()}
      setFilter={setFilter}
      setFlyout={setFlyout}
      setSearchRef={(el) => { searchRef = el; }}
      parentMenuRef={() => flyoutRef ?? null}
      promoteAncestors={promoteParentChain}
      onClose={menu.onClose}
      onMouseEnter={hover.endAim}
      onClick={props.builtin ? undefined : stopFlyoutClick}
      onKeyDown={onFlyoutKeyDown}
    />
  );

  return props.builtin ? (
    <div
      ref={(el) => {
        wrapperRef = el;
        samplePointer(el);
      }}
      class="cujuju-context-menu-submenu-wrapper"
      onMouseEnter={hoverOpen}
      onPointerLeave={hover.onTriggerPointerLeave}
    >
      {renderTrigger()}
      {renderFlyout()}
    </div>
  ) : <>{renderTrigger()}{renderFlyout()}</>;
}

