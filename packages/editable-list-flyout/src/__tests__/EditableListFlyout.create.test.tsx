import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import EditableListFlyout from '../EditableListFlyout.js';
import { makeAnchor, findAddButton, findAddInput, setupPopoverTest } from './EditableListFlyout.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('EditableListFlyout', () => {

  describe('add affordance', () => {
    it('renders the add button when onCreate provided', () => {
      const onCreate = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );
      expect(findAddButton()).not.toBeNull();
    });

    it('does NOT render the add button when onCreate is omitted', () => {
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
      expect(findAddButton()).toBeNull();
    });

    it('click button → morphs to input', () => {
      const onCreate = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );
      findAddButton()!.click();
      expect(findAddInput()).not.toBeNull();
      expect(findAddButton()).toBeNull();
    });

    it('Enter commits onCreate with trimmed value, exits input on success', async () => {
      const onCreate = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );
      findAddButton()!.click();
      const input = findAddInput()!;
      input.value = '  My New Item  ';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(onCreate).toHaveBeenCalledWith('My New Item');
      expect(findAddInput()).toBeNull();
      expect(findAddButton()).not.toBeNull();
    });

    it('names the add button once: the drawn "+" is hidden and a leading "+" in the label is dropped', () => {
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      const [label, setLabel] = createSignal<string | undefined>(undefined);
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={() => Promise.resolve()}
            createButtonLabel={label()}
          />
        ),
        document.body,
      );
      const visibleName = () =>
        [...findAddButton()!.childNodes]
          .filter((n) => !(n instanceof HTMLElement && n.getAttribute('aria-hidden') === 'true'))
          .map((n) => n.textContent)
          .join('');
      expect(findAddButton()!.getAttribute('aria-label')).toBeNull();
      expect(visibleName()).toBe('New');
      setLabel('+ Add');
      expect(visibleName()).toBe('Add');
    });

    it('Escape cancels — does not call onCreate', () => {
      const onCreate = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );
      findAddButton()!.click();
      const input = findAddInput()!;
      input.value = 'Discard';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      expect(onCreate).not.toHaveBeenCalled();
      expect(findAddInput()).toBeNull();
      expect(findAddButton()).not.toBeNull();
    });

    it('blur-empty cancels; blur-with-value commits', async () => {
      const onCreate = vi.fn(() => Promise.resolve());
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );

      findAddButton()!.click();
      let input = findAddInput()!;
      input.value = '';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('blur', { bubbles: true }));
      expect(onCreate).not.toHaveBeenCalled();
      expect(findAddInput()).toBeNull();

      findAddButton()!.click();
      input = findAddInput()!;
      input.value = 'Commit';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('blur', { bubbles: true }));
      for (let i = 0; i < 5; i++) await Promise.resolve();
      expect(onCreate).toHaveBeenCalledWith('Commit');
    });

    it('keeps input open with typed value when onCreate rejects', async () => {
      const onCreate = vi.fn(() => Promise.reject(new Error('collision')));
      const [open] = createSignal(true);
      const anchor = makeAnchor();
      dispose = render(
        () => (
          <EditableListFlyout
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            items={[]}
            onCreate={onCreate}
          />
        ),
        document.body,
      );
      findAddButton()!.click();
      const input = findAddInput()!;
      input.value = 'Conflicts';
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      for (let i = 0; i < 5; i++) await Promise.resolve();
      const stillInput = findAddInput();
      expect(stillInput).not.toBeNull();
      expect(stillInput!.value).toBe('Conflicts');
    });
  });
});
