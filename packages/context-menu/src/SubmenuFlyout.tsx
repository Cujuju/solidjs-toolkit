import { GlassMenu } from '@cujuju/solidjs-glass-menu';
import { Show, type JSX } from 'solid-js';
import { Portal } from 'solid-js/web';
import { POPOVER_STACK_ATTR } from './_internal/popoverStack.js';
import { CustomSubmenuScope, type ContextMenuSurface } from './_internal/submenuScope.js';
import { MenuEntries } from './MenuEntries.js';
import type { SubmenuStyle } from './submenuPosition.js';
import { isDivider, type ContextMenuSubmenu } from './types.js';

/** Searchable text of an entry label — a JSX label contributes its rendered text. */
function labelText(label: unknown): string {
  if (typeof label === 'string') return label;
  if (typeof label === 'number') return String(label);
  // `<Show>` / dynamic fragments compile to accessors.
  if (typeof label === 'function') return labelText(label());
  if (Array.isArray(label)) return label.map(labelText).join('');
  return label instanceof Node ? label.textContent ?? '' : '';
}

interface SubmenuFlyoutProps {
  open: boolean;
  surface?: ContextMenuSurface;
  style: Partial<SubmenuStyle>;
  scrollable?: boolean;
  entries: ContextMenuSubmenu['children'];
  filter: string;
  setFilter: (value: string) => void;
  setFlyout: (el: HTMLDivElement) => void;
  setSearchRef: (el: HTMLInputElement) => void;
  parentMenuRef: () => HTMLDivElement | null;
  promoteAncestors: () => void;
  onClose: () => void;
  onMouseEnter: () => void;
  onClick?: (event: MouseEvent) => void;
  onKeyDown: (event: KeyboardEvent) => void;
}

export function SubmenuFlyout(props: SubmenuFlyoutProps): JSX.Element {
  const filteredChildren = () => {
    const q = props.filter.toLowerCase();
    if (!q) return props.entries;
    return props.entries.filter((child) => {
      if (isDivider(child)) return false;
      if ('label' in child) return labelText(child.label).toLowerCase().includes(q);
      return true;
    });
  };

  // Built lazily, so a closed submenu never mounts its children. A nested sub-submenu sits
  // flush beside THIS submenu and inherits our surface.
  const renderFlyoutBody = () => (
    <CustomSubmenuScope.Provider value={undefined}>
      <Show when={props.scrollable}>
        <div class="cujuju-context-menu-flyout-search">
          <input
            ref={props.setSearchRef}
            type="text"
            placeholder="Search..."
            onInput={(e) => props.setFilter(e.currentTarget.value)}
            onClick={(e) => e.stopPropagation()}
            onMouseDown={(e) => e.stopPropagation()}
          />
        </div>
      </Show>
      <MenuEntries
        items={filteredChildren()}
        onClose={props.onClose}
        parentMenuRef={props.parentMenuRef}
        surface={props.surface}
        promoteAncestors={props.promoteAncestors}
      />
    </CustomSubmenuScope.Provider>
  );

  return (
    <Show when={props.open}>
      {/* Portal out of the parent's DOM tree: sidesteps the `backdrop-filter`
          containing-block trap (a glass ancestor re-anchors fixed descendants).
          `data-popover-stack` keeps the menu's dismiss from firing inside it. */}
      <Portal>
        {props.surface === 'solid' ? (
          <div
            ref={props.setFlyout}
            class="cujuju-context-menu cujuju-context-menu-flyout cujuju-context-menu--solid"
            {...{ [POPOVER_STACK_ATTR]: '' }}
            style={props.style}
            onMouseEnter={props.onMouseEnter}
            onClick={props.onClick}
            onKeyDown={props.onKeyDown}
          >
            {renderFlyoutBody()}
          </div>
        ) : (
          <GlassMenu
            overflow="visible"
            ref={props.setFlyout}
            class="cujuju-context-menu cujuju-context-menu-flyout"
            {...{ [POPOVER_STACK_ATTR]: '' }}
            style={props.style}
            onMouseEnter={props.onMouseEnter}
            onClick={props.onClick}
            onKeyDown={props.onKeyDown}
          >
            {renderFlyoutBody()}
          </GlassMenu>
        )}
      </Portal>
    </Show>
  );
}
