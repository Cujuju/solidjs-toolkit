import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { render } from 'solid-js/web';
import AnchoredPopover from '../AnchoredPopover.js';
import { findPopoverElement, makeAnchor, setupPopoverTest } from './AnchoredPopover.fixtures.js';

let dispose: (() => void) | null = null;

setupPopoverTest(() => { dispose?.(); dispose = null; });

describe('AnchoredPopover', () => {

  it('computes initial position below-start of anchor by default', async () => {
    const [open, setOpen] = createSignal(false);
    const anchor = makeAnchor({
      top: 100,
      left: 50,
      right: 150,
      bottom: 130,
      width: 100,
      height: 30,
    });
    dispose = render(
      () => (
        <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}}>
          <div>content</div>
        </AnchoredPopover>
      ),
      document.body,
    );

    setOpen(true);

    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

    const el = findPopoverElement();
    // below-start: top = anchor.bottom + offset (4), left = anchor.left.
    expect(el.style.top).toBe('134px');
    expect(el.style.left).toBe('50px');
  });

  describe('side placements (right / left)', () => {
    function stubPanel(el: HTMLElement, width = 200, height = 100): void {
      el.getBoundingClientRect = () =>
        ({ top: 0, left: 0, right: width, bottom: height, width, height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    }

    it('right-start anchors panel to anchor’s right edge with start (top) alignment', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor({ top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 });
      dispose = render(
        () => (
          <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}} placement="right-start">
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 200, 100);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(el.style.left).toBe('154px');
      expect(el.style.top).toBe('100px');
    });

    it('left-end anchors panel to anchor’s left edge with end (bottom) alignment', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor({ top: 100, bottom: 200, left: 500, right: 600, width: 100, height: 100 });
      dispose = render(
        () => (
          <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}} placement="left-end">
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 200, 100);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(el.style.left).toBe('296px');
      expect(el.style.top).toBe('100px');
    });

    it('clamps right-start back into viewport when popover would overflow bottom', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor({ top: 700, bottom: 730, left: 800, right: 900, width: 100, height: 30 });
      dispose = render(
        () => (
          <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}} placement="right-start">
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 100, 200);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(el.style.top).toBe('560px');
    });

    it('ignores `centered` when placement is horizontal (side anchor stays authoritative)', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor({ top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 });
      dispose = render(
        () => (
          <AnchoredPopover open={open} anchor={() => anchor} onDismiss={() => {}} placement="right-start" centered>
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 200, 100);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(el.style.left).toBe('154px');
    });
  });

  describe('centered placement', () => {
    it('horizontally centers the panel in the viewport when centered=true', async () => {
      const [open, setOpen] = createSignal(false);
      const anchor = makeAnchor({ top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 });
      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => anchor}
            onDismiss={() => {}}
            centered
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      const el = findPopoverElement();
      el.getBoundingClientRect = () =>
        ({ top: 0, left: 0, right: 200, bottom: 100, width: 200, height: 100, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      // Centered: left = round((1024 - 200) / 2) = 412.
      expect(el.style.left).toBe('412px');
    });
  });

  describe('split anchor (horizontalAnchor)', () => {
    function stubPanel(el: HTMLElement, width = 200, height = 100): void {
      el.getBoundingClientRect = () =>
        ({ top: 0, left: 0, right: width, bottom: height, width, height, x: 0, y: 0, toJSON: () => ({}) } as DOMRect);
    }

    it('reads x from horizontalAnchor and y from anchor on right-start (parent/child pattern)', async () => {
      const [open, setOpen] = createSignal(false);
      const triggerRow = makeAnchor({ top: 200, bottom: 230, left: 60, right: 220, width: 160, height: 30 });
      const parentPanel = makeAnchor({ top: 100, bottom: 500, left: 50, right: 280, width: 230, height: 400 });

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => triggerRow}
            horizontalAnchor={() => parentPanel}
            onDismiss={() => {}}
            placement="right-start"
            offsetPx={-3}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 380, 200);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      // x: parentPanel.right(280) + offset(-3) = 277.
      // y: triggerRow.top(200).
      expect(el.style.left).toBe('277px');
      expect(el.style.top).toBe('200px');
    });

    it('falls back to anchor for x when horizontalAnchor returns null', async () => {
      const [open, setOpen] = createSignal(false);
      const trigger = makeAnchor({ top: 100, bottom: 130, left: 50, right: 150, width: 100, height: 30 });

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => trigger}
            horizontalAnchor={() => null}
            onDismiss={() => {}}
            placement="right-start"
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );
      const el = findPopoverElement();
      stubPanel(el, 200, 100);

      setOpen(true);
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

      expect(el.style.left).toBe('154px');
    });

    it('does NOT fire onDismiss when click target is inside horizontalAnchor', () => {
      const onDismiss = vi.fn();
      const [open] = createSignal(true);
      const triggerRow = makeAnchor();
      const parentPanel = document.createElement('div');
      document.body.appendChild(parentPanel);
      const inParent = document.createElement('button');
      parentPanel.appendChild(inParent);

      dispose = render(
        () => (
          <AnchoredPopover
            open={open}
            anchor={() => triggerRow}
            horizontalAnchor={() => parentPanel}
            onDismiss={onDismiss}
          >
            <div>content</div>
          </AnchoredPopover>
        ),
        document.body,
      );

      inParent.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      expect(onDismiss).not.toHaveBeenCalled();
    });
  });
});
