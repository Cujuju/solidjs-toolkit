import { vi, beforeEach, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import { ContextMenu } from '../ContextMenu.js';
import type { ContextMenuSurface } from '../MenuEntries.js';
import type { ContextMenuEntry } from '../types.js';

type PopoverProto = HTMLElement & { showPopover: () => void; hidePopover: () => void };

export class ResizeObserverStub {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

export const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
export const rootMenu = () =>
  document.querySelector('.cujuju-context-menu:not(.cujuju-context-menu-flyout)') as HTMLElement;
export const flyouts = () =>
  Array.from(document.querySelectorAll<HTMLElement>('.cujuju-context-menu-flyout'));
export const hover = (el: Element) => el.dispatchEvent(new MouseEvent('mouseenter'));
export const wrappers = (scope: ParentNode = document) =>
  Array.from(scope.querySelectorAll('.cujuju-context-menu-submenu-wrapper'));

export function setupContextMenu(
  getDispose: () => (() => void) | null,
  setDispose: (dispose: (() => void) | null) => void,
) {
  // Per-element Popover API stub. `topLayer` records top-layer order the way
  // the browser does: LIFO of showPopover() calls, last entry paints on top.
  const topLayer: HTMLElement[] = [];
  const originalMatches = HTMLElement.prototype.matches;

  function installPopoverStubs(): void {
    HTMLElement.prototype.matches = function (selectors: string): boolean {
      if (selectors === ':popover-open') return topLayer.includes(this);
      return originalMatches.call(this, selectors);
    };
    const proto = HTMLElement.prototype as PopoverProto;
    proto.showPopover = function () {
      if (topLayer.includes(this)) throw new DOMException('already open', 'InvalidStateError');
      topLayer.push(this);
    };
    proto.hidePopover = function () {
      const i = topLayer.indexOf(this);
      if (i >= 0) topLayer.splice(i, 1);
    };
  }

  function uninstallPopoverStubs(): void {
    HTMLElement.prototype.matches = originalMatches;
    delete (HTMLElement.prototype as Partial<PopoverProto>).showPopover;
    delete (HTMLElement.prototype as Partial<PopoverProto>).hidePopover;
    topLayer.length = 0;
  }

  function renderMenu(items: ContextMenuEntry[], surface?: ContextMenuSurface, onClose = () => {}): void {
    setDispose(render(
      () => <ContextMenu x={10} y={10} onClose={onClose} items={items} surface={surface} />,
      document.body,
    ));
  }

  beforeEach(() => {
    installPopoverStubs();
    vi.stubGlobal('ResizeObserver', ResizeObserverStub);
    Object.defineProperty(window, 'innerWidth', { value: 1024, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 768, configurable: true });
  });

  afterEach(() => {
    getDispose()?.();
    setDispose(null);
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    uninstallPopoverStubs();
    document.body.innerHTML = '';
  });

  return { renderMenu, topLayer };
}
