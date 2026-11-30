import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import EditableListFlyout from '../EditableListFlyout.js';
import { makeAnchor, findRows, findRowByName, findLabelInRow, setupPopoverTest } from './EditableListFlyout.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('EditableListFlyout', () => {
  it('renders one row per item with the item name', () => {
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    dispose = render(
      () => (
        <EditableListFlyout
          open={open}
          anchor={() => anchor}
          onDismiss={() => {}}
          items={[
            { id: 'a', name: 'Alpha' },
            { id: 'b', name: 'Beta' },
            { id: 'c', name: 'Gamma' },
          ]}
        />
      ),
      document.body,
    );

    expect(findRows()).toHaveLength(3);
    expect(findRowByName('Alpha')).toBeDefined();
    expect(findRowByName('Beta')).toBeDefined();
    expect(findRowByName('Gamma')).toBeDefined();
  });

  it('activate-on-row passes the item to onActivate', () => {
    const onActivate = vi.fn();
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
          onActivate={onActivate}
        />
      ),
      document.body,
    );

    const betaRow = findRowByName('Beta')!;
    findLabelInRow(betaRow)!.click();
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(onActivate).toHaveBeenCalledWith(items[1]);
  });

  it('rename passes (item, next) to onRename', async () => {
    const onRename = vi.fn(() => Promise.resolve());
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    const items = [{ id: 'a', name: 'Old' }];
    dispose = render(
      () => (
        <EditableListFlyout
          open={open}
          anchor={() => anchor}
          onDismiss={() => {}}
          items={items}
          onRename={onRename}
        />
      ),
      document.body,
    );

    const row = findRowByName('Old')!;
    findLabelInRow(row)!.click();
    const input = row.querySelector('[data-cuj-elr="rename-input"]') as HTMLInputElement;
    input.value = 'New';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(onRename).toHaveBeenCalledTimes(1);
    expect(onRename).toHaveBeenCalledWith(items[0], 'New');
  });

  it('delete passes item to onDelete after confirmDelete accepts', async () => {
    const confirmDelete = vi.fn().mockResolvedValueOnce(true);
    const onDelete = vi.fn(() => Promise.resolve());
    const [open] = createSignal(true);
    const anchor = makeAnchor();
    const items = [{ id: 'a', name: 'Doomed' }];
    dispose = render(
      () => (
        <EditableListFlyout
          open={open}
          anchor={() => anchor}
          onDismiss={() => {}}
          items={items}
          onDelete={onDelete}
          confirmDelete={confirmDelete}
        />
      ),
      document.body,
    );

    const trash = document.querySelector('button[aria-label="Delete Doomed"]') as HTMLButtonElement;
    trash.click();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(confirmDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onDelete).toHaveBeenCalledWith(items[0]);
  });

  describe('empty state', () => {
    it('renders emptyMessage when items is empty', () => {
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            emptyMessage="Nothing here yet"
          />
        ),
        document.body,
      );
      const empty = document.querySelector('[data-cuj-elf="empty"]');
      expect(empty?.textContent).toBe('Nothing here yet');
    });

    it('renders no empty placeholder when items is empty + emptyMessage omitted', () => {
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
          />
        ),
        document.body,
      );
      expect(document.querySelector('[data-cuj-elf="empty"]')).toBeNull();
    });
  });

  describe('list semantics', () => {
    it('every item is an owned listitem of the role=list container', () => {
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[
              { id: 'a', name: 'Alpha' },
              { id: 'b', name: 'Beta' },
            ]}
          />
        ),
        document.body,
      );
      const list = document.querySelector('[data-cuj-elf="list"]')!;
      expect(list.getAttribute('role')).toBe('list');
      const listItems = Array.from(list.children).filter((el) => el.getAttribute('role') === 'listitem');
      expect(listItems).toHaveLength(2);
      for (const li of listItems) expect(li.querySelector('[data-cuj-elr="row"]')).not.toBeNull();
    });
  });
});
