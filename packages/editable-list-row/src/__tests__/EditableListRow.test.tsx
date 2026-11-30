import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createSignal } from 'solid-js';
import EditableListRow from '../EditableListRow.js';
import { findRenameInput, findLabelButton, setupRowTest } from './EditableListRow.fixtures.js';

let dispose: (() => void) | null = null;

setupRowTest(() => { dispose?.(); dispose = null; });

function findCheckbox(): HTMLInputElement | null {
  return document.querySelector('[data-cuj-elr="checkbox"]');
}

describe('EditableListRow', () => {
  describe('selection: none', () => {
    it('renders no checkbox', () => {
      dispose = render(
        () => (
          <EditableListRow id="r1" name="Row 1" selection={{ kind: 'none' }} />
        ),
        document.body,
      );
      expect(findCheckbox()).toBeNull();
    });

    it('falls through to startRename on body click when onActivate absent + onRename provided', () => {
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(findRenameInput()).not.toBeNull();
    });

    it('invokes onActivate on body click when provided (does not start rename)', () => {
      const onActivate = vi.fn();
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            onActivate={onActivate}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(onActivate).toHaveBeenCalledTimes(1);
      expect(findRenameInput()).toBeNull();
    });
  });

  describe('selection: checkbox', () => {
    it('renders a checkbox reflecting checked + disabled', () => {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{
              kind: 'checkbox',
              checked: true,
              disabled: true,
              onToggle: () => {},
            }}
          />
        ),
        document.body,
      );
      const cb = findCheckbox();
      expect(cb).not.toBeNull();
      expect(cb!.checked).toBe(true);
      expect(cb!.disabled).toBe(true);
    });

    it('body click toggles the checkbox (does not enter rename) when onRename provided', () => {
      const onToggle = vi.fn();
      const onRename = vi.fn(() => Promise.resolve());
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'checkbox', checked: false, onToggle }}
            onRename={onRename}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(onToggle).toHaveBeenCalledWith(true);
      expect(findRenameInput()).toBeNull();
    });

    it('body click is a no-op when checkbox is disabled', () => {
      const onToggle = vi.fn();
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'checkbox', checked: false, disabled: true, onToggle }}
            onRename={() => Promise.resolve()}
          />
        ),
        document.body,
      );
      findLabelButton()!.click();
      expect(onToggle).not.toHaveBeenCalled();
    });
  });

  describe('leading slot', () => {
    it('renders leadingIcon when only it is provided', () => {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            leadingIcon={() => <span data-testid="icon">★</span>}
          />
        ),
        document.body,
      );
      expect(document.querySelector('[data-testid="icon"]')).not.toBeNull();
    });

    it('renders leadingControl when only it is provided', () => {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            leadingControl={() => <button data-testid="ctrl">Toggle</button>}
          />
        ),
        document.body,
      );
      expect(document.querySelector('[data-testid="ctrl"]')).not.toBeNull();
    });

    it('leadingControl wins when both are provided', () => {
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row 1"
            selection={{ kind: 'none' }}
            leadingIcon={() => <span data-testid="icon">★</span>}
            leadingControl={() => <button data-testid="ctrl">Toggle</button>}
          />
        ),
        document.body,
      );
      expect(document.querySelector('[data-testid="ctrl"]')).not.toBeNull();
      expect(document.querySelector('[data-testid="icon"]')).toBeNull();
    });
  });

  describe('reorder', () => {
    it('renders drag handle when reorderProps provided + spreads them on row', () => {
      const reorderProps = { 'data-reorder-id': 'r1', onPointerDown: vi.fn() };
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="X"
            selection={{ kind: 'none' }}
            reorderProps={reorderProps}
          />
        ),
        document.body,
      );
      const row = document.querySelector('[data-reorder-id="r1"]');
      expect(row).not.toBeNull();
    });

    it('skips drag handle when reorderProps is omitted', () => {
      dispose = render(
        () => (
          <EditableListRow id="r1" name="X" selection={{ kind: 'none' }} />
        ),
        document.body,
      );
      expect(document.querySelector('[data-reorder-id]')).toBeNull();
    });
  });
});

describe('EditableListRow regressions', () => {
  describe('checkbox selection reactivity', () => {
    it('updates checked/disabled on the SAME input node and calls the latest onToggle', () => {
      const [checked, setChecked] = createSignal(false);
      const [disabled, setDisabled] = createSignal(false);
      const first = vi.fn();
      const second = vi.fn();
      const [useSecond, setUseSecond] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row"
            selection={{
              kind: 'checkbox',
              checked: checked(),
              disabled: disabled(),
              onToggle: useSecond() ? second : first,
            }}
          />
        ),
        document.body,
      );
      const cb = findCheckbox()!;
      setChecked(true);
      expect(findCheckbox()).toBe(cb);
      expect(cb.checked).toBe(true);
      setDisabled(true);
      expect(cb.disabled).toBe(true);
      setDisabled(false);
      setUseSecond(true);
      expect(findCheckbox()).toBe(cb);
      cb.click();
      expect(first).not.toHaveBeenCalled();
      expect(second).toHaveBeenCalledTimes(1);
    });

    it('keeps focus on the checkbox across a toggle-driven selection change', () => {
      const [checked, setChecked] = createSignal(false);
      dispose = render(
        () => (
          <EditableListRow
            id="r1"
            name="Row"
            selection={{ kind: 'checkbox', checked: checked(), onToggle: setChecked }}
          />
        ),
        document.body,
      );
      const cb = findCheckbox()!;
      cb.focus();
      cb.click();
      expect(document.activeElement).toBe(cb);
    });
  });
});
