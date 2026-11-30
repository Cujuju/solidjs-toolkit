import { describe, it, expect, vi, afterEach } from 'vitest';
import { render } from 'solid-js/web';
import { TriStateChip } from '../TriStateChip.js';
import { findChip } from './TriStateChipFixture.js';

let dispose: (() => void) | null = null;

afterEach(() => {
  dispose?.();
  dispose = null;
  document.body.innerHTML = '';
});

describe('TriStateChip cycling', () => {
  it('default cycle: unselected → included', () => {
    const onCycle = vi.fn();
    dispose = render(
      () => <TriStateChip label="X" value="unselected" onCycle={onCycle} />,
      document.body,
    );
    findChip().click();
    expect(onCycle).toHaveBeenCalledWith('included');
  });

  it('default cycle: included → excluded', () => {
    const onCycle = vi.fn();
    dispose = render(
      () => <TriStateChip label="X" value="included" onCycle={onCycle} />,
      document.body,
    );
    findChip().click();
    expect(onCycle).toHaveBeenCalledWith('excluded');
  });

  it('default cycle: excluded → unselected', () => {
    const onCycle = vi.fn();
    dispose = render(
      () => <TriStateChip label="X" value="excluded" onCycle={onCycle} />,
      document.body,
    );
    findChip().click();
    expect(onCycle).toHaveBeenCalledWith('unselected');
  });

  it('custom nextState overrides the default cycle', () => {
    const onCycle = vi.fn();
    dispose = render(
      () => (
        <TriStateChip
          label="X"
          value="unselected"
          // Two-state custom: unselected ↔ excluded (skip included).
          nextState={(c) => (c === 'unselected' ? 'excluded' : 'unselected')}
          onCycle={onCycle}
        />
      ),
      document.body,
    );
    findChip().click();
    expect(onCycle).toHaveBeenCalledWith('excluded');
  });
});

describe('TriStateChip disabled', () => {
  it('disabled chip suppresses onCycle on click', () => {
    const onCycle = vi.fn();
    dispose = render(
      () => (
        <TriStateChip
          label="X"
          value="unselected"
          disabled
          onCycle={onCycle}
        />
      ),
      document.body,
    );
    findChip().click();
    expect(onCycle).not.toHaveBeenCalled();
  });

  it('disabled chip sets the disabled HTML attribute', () => {
    dispose = render(
      () => (
        <TriStateChip
          label="X"
          value="unselected"
          disabled
          onCycle={() => {}}
        />
      ),
      document.body,
    );
    expect(findChip().disabled).toBe(true);
  });
});

describe('TriStateChip click event handling', () => {
  it('calls stopPropagation on the click event', () => {
    // Solid delegates events at the document root, so a parent listener races delegation
    // order; spy on stopPropagation, the contract we control.
    const onCycle = vi.fn();
    dispose = render(
      () => <TriStateChip label="X" value="unselected" onCycle={onCycle} />,
      document.body,
    );
    const evt = new MouseEvent('click', { bubbles: true });
    const stopSpy = vi.spyOn(evt, 'stopPropagation');
    findChip().dispatchEvent(evt);
    expect(stopSpy).toHaveBeenCalled();
    expect(onCycle).toHaveBeenCalledTimes(1);
  });
});
