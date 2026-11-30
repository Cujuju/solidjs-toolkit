import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent, cleanup } from '@solidjs/testing-library';
import { ChipFlyout, VIEWPORT_MARGIN_PX } from '../ChipFlyout.js';
import { OPTIONS, trigger, panel, chips, setupChipFlyoutTest } from './ChipFlyout.fixtures.js';

setupChipFlyoutTest();

describe('ChipFlyout — trigger + open/close', () => {
  it('renders the trigger label', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    expect(trigger(container).textContent).toContain('Tags');
  });

  it('is closed initially — no panel in the document', () => {
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    expect(panel()).toBeNull();
  });

  it('opens the panel on trigger click', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(panel()).not.toBeNull();
    expect(chips()).toHaveLength(2);
  });

  it('does not open when disabled', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} disabled onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(panel()).toBeNull();
  });

  it('closes the open panel on Escape', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    expect(panel()).not.toBeNull();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(panel()).toBeNull();
  });
});

describe('ChipFlyout — harness teardown', () => {
  // Guards the testing-library inline in vitest.config: a second Solid instance
  // leaves the component undisposed, leaking its Portal and document listeners.
  it('cleanup() disposes the panel and its document listeners', () => {
    const onOpenChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onOpenChange={onOpenChange} />
    ));
    fireEvent.click(trigger(container));
    cleanup();
    expect(panel()).toBeNull();
    onOpenChange.mockClear();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onOpenChange).not.toHaveBeenCalled();
  });
});

describe('ChipFlyout — controlled open', () => {
  it('renders the panel when mounted with open={true}', () => {
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={true} onOpenChange={() => {}} />
    ));
    expect(trigger(container).getAttribute('aria-expanded')).toBe('true');
    expect(panel()).not.toBeNull();
    expect(chips()).toHaveLength(2);
  });

  it('clamps a panel mounted open into the viewport', async () => {
    const PANEL_WIDTH = 400;
    const PANEL_HEIGHT = 100;
    const TRIGGER_WIDTH = 60;
    const TRIGGER_HEIGHT = 28;
    // Trigger hugging the right edge, so the unclamped panel overflows it.
    const triggerLeft = window.innerWidth - TRIGGER_WIDTH;
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const isPanel = this.classList.contains('cujuju-cf-panel');
      const left = isPanel ? 0 : triggerLeft;
      const width = isPanel ? PANEL_WIDTH : TRIGGER_WIDTH;
      const height = isPanel ? PANEL_HEIGHT : TRIGGER_HEIGHT;
      return { x: left, y: 0, left, top: 0, width, height, right: left + width, bottom: height, toJSON: () => ({}) } as DOMRect;
    });
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={true} onOpenChange={() => {}} />
    ));
    await vi.waitFor(() => {
      expect(panel()?.style.left).toBe(`${window.innerWidth - PANEL_WIDTH - VIEWPORT_MARGIN_PX}px`);
    });
  });
});

describe('ChipFlyout — placement from the measured panel', () => {
  const TRIGGER = { left: 600, top: 100, width: 60, height: 28 };
  const PANEL_WIDTH = 400;

  /** Trigger at TRIGGER; panel at its styled position with the given size. */
  function mockRects(panelHeight: () => number): void {
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      const isPanel = this.classList.contains('cujuju-cf-panel');
      const el = this as HTMLElement;
      const left = isPanel ? parseFloat(el.style.left) || 0 : TRIGGER.left;
      const top = isPanel ? parseFloat(el.style.top) || 0 : TRIGGER.top;
      const width = isPanel ? PANEL_WIDTH : TRIGGER.width;
      const height = isPanel ? panelHeight() : TRIGGER.height;
      return { x: left, y: top, left, top, width, height, right: left + width, bottom: top + height, toJSON: () => ({}) } as DOMRect;
    });
  }

  it('right-aligns bottom-end to the trigger using the rendered width', async () => {
    mockRects(() => 100);
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} placement="bottom-end" />
    ));
    fireEvent.click(trigger(container));
    await vi.waitFor(() => {
      expect(panel()?.style.left).toBe(`${TRIGGER.left + TRIGGER.width - PANEL_WIDTH}px`);
    });
  });

  it('re-places the panel when it grows past the viewport bottom', async () => {
    let height = 100;
    mockRects(() => height);
    let notifyResize: ((entries: unknown[]) => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: (entries: unknown[]) => void) { notifyResize = cb; }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} />
    ));
    fireEvent.click(trigger(container));
    const below = TRIGGER.top + TRIGGER.height;
    await vi.waitFor(() => expect(parseFloat(panel()!.style.top)).toBeGreaterThan(below));
    await new Promise(requestAnimationFrame); // let the after-paint placement settle first
    expect(parseFloat(panel()!.style.top)).toBeGreaterThan(below);
    height = window.innerHeight; // async results: taller than the space below the trigger
    notifyResize?.([{}]);
    await vi.waitFor(() => expect(parseFloat(panel()!.style.top)).toBeLessThan(below));
  });
});

describe('ChipFlyout — onOpenChange reports changes only', () => {
  it('does not report a close on resize while uncontrolled and closed', () => {
    const onOpenChange = vi.fn();
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onOpenChange={onOpenChange} />
    ));
    window.dispatchEvent(new Event('resize'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('does not report a close on resize while controlled closed', () => {
    const onOpenChange = vi.fn();
    render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} open={false} onOpenChange={onOpenChange} />
    ));
    window.dispatchEvent(new Event('resize'));
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('still reports the close when resize dismisses an open panel', () => {
    const onOpenChange = vi.fn();
    const { container } = render(() => (
      <ChipFlyout mode="multi" label="Tags" options={OPTIONS} value={[]} onChange={() => {}} onOpenChange={onOpenChange} />
    ));
    fireEvent.click(trigger(container));
    onOpenChange.mockClear();
    window.dispatchEvent(new Event('resize'));
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(panel()).toBeNull();
  });
});
