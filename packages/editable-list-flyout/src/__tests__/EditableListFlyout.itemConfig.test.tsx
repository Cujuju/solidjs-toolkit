import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import EditableListFlyout from '../EditableListFlyout.js';
import { makeAnchor, findRowByName, findLabelInRow, setupPopoverTest } from './EditableListFlyout.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('EditableListFlyout', () => {

  describe('itemConfig per-row overrides', () => {
    it('applies leadingIcon from itemConfig to the matching row', () => {
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [
        { id: 'a', name: 'WithIcon' },
        { id: 'b', name: 'Plain' },
      ];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            itemConfig={(item) =>
              item.id === 'a'
                ? { leadingIcon: () => <span data-testid="star">★</span> }
                : {}
            }
          />
        ),
        document.body,
      );

      const iconRow = findRowByName('WithIcon')!;
      expect(iconRow.querySelector('[data-testid="star"]')).not.toBeNull();
      const plainRow = findRowByName('Plain')!;
      expect(plainRow.querySelector('[data-testid="star"]')).toBeNull();
    });

    it('uses itemConfig.selection when provided', () => {
      const onToggle = vi.fn();
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [{ id: 'a', name: 'Checkable' }];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            itemConfig={() => ({
              selection: { kind: 'checkbox', checked: false, onToggle },
            })}
          />
        ),
        document.body,
      );
      const row = findRowByName('Checkable')!;
      const cb = row.querySelector('[data-cuj-elr="checkbox"]') as HTMLInputElement;
      expect(cb).not.toBeNull();
      cb.dispatchEvent(new Event('change', { bubbles: true }));
      // change event with default checked=false flips currentTarget.checked to true via the event-cycle
      // — we just assert the handler fired.
      expect(onToggle).toHaveBeenCalled();
    });

    it('per-item onActivate override wins over flyout-level onActivate', () => {
      const flyoutOnActivate = vi.fn();
      const itemOnActivate = vi.fn();
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [{ id: 'a', name: 'OverrideMe' }];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            onActivate={flyoutOnActivate}
            itemConfig={() => ({ onActivate: itemOnActivate })}
          />
        ),
        document.body,
      );

      const row = findRowByName('OverrideMe')!;
      findLabelInRow(row)!.click();
      expect(itemOnActivate).toHaveBeenCalledTimes(1);
      expect(flyoutOnActivate).not.toHaveBeenCalled();
    });
  });

  describe('per-item rename/delete opt-out', () => {
    it('disableRename suppresses pencil on that row even with flyout-level onRename', () => {
      const onRename = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [
        { id: 'a', name: 'Pinned' },
        { id: 'b', name: 'Editable' },
      ];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            onRename={onRename}
            itemConfig={(item) => (item.id === 'a' ? { disableRename: true } : {})}
          />
        ),
        document.body,
      );
      expect(document.querySelector('button[aria-label="Rename Pinned"]')).toBeNull();
      expect(document.querySelector('button[aria-label="Rename Editable"]')).not.toBeNull();
    });

    it('disableDelete suppresses trash on that row even with flyout-level onDelete', () => {
      const onDelete = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [
        { id: 'a', name: 'Pinned' },
        { id: 'b', name: 'Deletable' },
      ];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            onDelete={onDelete}
            itemConfig={(item) => (item.id === 'a' ? { disableDelete: true } : {})}
          />
        ),
        document.body,
      );
      expect(document.querySelector('button[aria-label="Delete Pinned"]')).toBeNull();
      expect(document.querySelector('button[aria-label="Delete Deletable"]')).not.toBeNull();
    });
  });

  describe('itemConfig reactivity', () => {
    it('re-evaluates itemConfig when a signal it reads changes, without new item identities', () => {
      const [selected, setSelected] = createSignal(false);
      const [locked, setLocked] = createSignal(false);
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [{ id: 'a', name: 'Alpha' }];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            onDelete={() => Promise.resolve()}
            itemConfig={() => ({
              selection: { kind: 'checkbox', checked: selected(), onToggle: setSelected },
              deleteDisabled: locked(),
            })}
          />
        ),
        document.body,
      );
      const checkbox = () =>
        findRowByName('Alpha')!.querySelector('[data-cuj-elr="checkbox"]') as HTMLInputElement;
      const trash = () => document.querySelector('button[aria-label="Delete Alpha"]') as HTMLButtonElement;
      expect(checkbox().checked).toBe(false);
      expect(trash().disabled).toBe(false);

      setSelected(true);
      setLocked(true);
      expect(checkbox().checked).toBe(true);
      expect(trash().disabled).toBe(true);
    });

    it('forwards itemConfig.active to the row and tracks changes', () => {
      const [activeId, setActiveId] = createSignal('a');
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const items = [
        { id: 'a', name: 'Alpha' },
        { id: 'b', name: 'Beta' },
      ];
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={items}
            itemConfig={(item) => ({ active: activeId() === item.id })}
          />
        ),
        document.body,
      );
      expect(findRowByName('Alpha')!.getAttribute('data-active')).toBe('true');
      expect(findRowByName('Beta')!.hasAttribute('data-active')).toBe(false);

      setActiveId('b');
      expect(findRowByName('Alpha')!.hasAttribute('data-active')).toBe(false);
      expect(findRowByName('Beta')!.getAttribute('data-active')).toBe('true');
    });
  });

  describe('slot stability across itemConfig re-runs', () => {
    it('a focused leadingControl keeps its node and focus when selection toggles', () => {
      const [checked, setChecked] = createSignal(false);
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[{ id: 'a', name: 'Alpha' }]}
            itemConfig={() => ({
              leadingControl: () => <button data-testid="ctl">ctl</button>,
              selection: { kind: 'checkbox', checked: checked(), onToggle: setChecked },
            })}
          />
        ),
        document.body,
      );
      const ctl = document.querySelector('[data-testid="ctl"]') as HTMLButtonElement;
      ctl.focus();
      setChecked(true);
      expect(document.querySelector('[data-testid="ctl"]')).toBe(ctl);
      expect(document.activeElement).toBe(ctl);
    });

    it('a slot that appears on a later itemConfig run mounts', () => {
      const [withIcon, setWithIcon] = createSignal(false);
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[{ id: 'a', name: 'Alpha' }]}
            itemConfig={() => (withIcon() ? { leadingIcon: () => <span data-testid="star">★</span> } : {})}
          />
        ),
        document.body,
      );
      expect(document.querySelector('[data-testid="star"]')).toBeNull();
      setWithIcon(true);
      expect(document.querySelector('[data-testid="star"]')).not.toBeNull();
    });

    it('signals read inside a slot function still update the slot', () => {
      const [count, setCount] = createSignal(1);
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[{ id: 'a', name: 'Alpha' }]}
            itemConfig={() => ({ trailingLabel: () => `n=${count()}` })}
          />
        ),
        document.body,
      );
      const label = () => document.querySelector('[data-cuj-elr="trailing-label"]')?.textContent;
      expect(label()).toBe('n=1');
      setCount(2);
      expect(label()).toBe('n=2');
    });
  });
});
