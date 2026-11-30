import { describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createComponent, createSignal } from 'solid-js';
import { KvTooltip } from '../KvTooltip.js';
import { UnkeyedShow, getDescriptionNode, fireMouse, fireFocus } from './KvTooltip.a11y.fixtures.js';
import { useTooltipTimers, renderTooltip, getTrigger as getWrapper, getPanel } from './KvTooltip.dom.fixtures.js';

describe('KvTooltip accessibility', () => {
  useTooltipTimers();

  it('exposes the entries as an always-mounted hidden description', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42', Gamma: '0.03' },
      children: 'hover me',
    });
    const node = getDescriptionNode(container);
    expect(node).not.toBeNull();
    expect(node!.textContent).toBe('Delta: 0.42. Gamma: 0.03');
    // Present with no hover at all — a description that needs a pointer is no
    // description.
    expect(getPanel()).toBeNull();
    dispose();
  });

  it('an explicit description wins over the derived entry text', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      description: 'Rate of change of option price per $1 of underlying.',
      children: 'hover me',
    });
    expect(getDescriptionNode(container)!.textContent).toBe(
      'Rate of change of option price per $1 of underlying.',
    );
    dispose();
  });

  it('extraContent-only with no description stays mouse-only (nothing to derive)', () => {
    const { dispose, container } = renderTooltip({
      entries: {},
      extraContent: 'prose',
      children: 'hover me',
    });
    expect(getWrapper(container).getAttribute('aria-describedby')).toBeNull();
    dispose();
  });

  it("merges aria-describedby onto the caller's own trigger element", () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const button = document.createElement('button');
    button.setAttribute('aria-describedby', 'caller-owned-id');
    const dispose = render(
      () => createComponent(KvTooltip, { entries: { Delta: '0.42' }, children: button }),
      container,
    );

    const descId = getWrapper(container).getAttribute('aria-describedby')!;
    const ids = button.getAttribute('aria-describedby')!.split(/\s+/);
    expect(ids).toContain('caller-owned-id'); // never clobbered
    expect(ids).toContain(descId);

    dispose();
    container.remove();
  });

  it('re-wires aria-describedby when a Show-gated trigger swaps in', async () => {
    const [loaded, setLoaded] = createSignal(false);
    const button = document.createElement('button');
    const placeholder = document.createElement('span');
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      get children() {
        return createComponent(UnkeyedShow, {
          get when() { return loaded(); },
          fallback: placeholder,
          children: button,
        });
      },
    });
    const descId = getWrapper(container).getAttribute('aria-describedby')!;
    expect(placeholder.getAttribute('aria-describedby')).toBe(descId);

    setLoaded(true);
    await Promise.resolve();
    expect(button.getAttribute('aria-describedby')).toBe(descId);
    // Removal is keyed to the element it was applied to.
    expect(placeholder.getAttribute('aria-describedby')).toBeNull();

    dispose();
  });

  it('does not rewrite the trigger aria-describedby across a show/hide cycle', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const button = document.createElement('button');
    const dispose = render(
      () => createComponent(KvTooltip, { entries: { Delta: '0.42' }, children: button }),
      container,
    );
    await Promise.resolve();

    const writes: MutationRecord[] = [];
    const spy = new MutationObserver((records) => writes.push(...records));
    spy.observe(button, { attributes: true, attributeFilter: ['aria-describedby'] });

    const wrapper = getWrapper(container);
    fireMouse(wrapper, 'mouseenter');
    expect(getPanel()).not.toBeNull();
    await Promise.resolve();
    fireMouse(wrapper, 'mouseleave');
    expect(getPanel()).toBeNull();
    await Promise.resolve();

    // Solid's Portal marker enters and leaves the wrapper on every show; the
    // trigger element itself never changed, so the id must not be re-applied.
    expect(writes).toHaveLength(0);
    expect(button.getAttribute('aria-describedby')).not.toBeNull();

    spy.disconnect();
    dispose();
    container.remove();
  });

  it('does not rewrite the trigger aria-describedby when entries tick with the same text', async () => {
    const container = document.createElement('div');
    document.body.appendChild(container);
    const button = document.createElement('button');
    const [entries, setEntries] = createSignal<Record<string, string>>({ Delta: '0.42' });
    const dispose = render(
      () => createComponent(KvTooltip, { get entries() { return entries(); }, children: button }),
      container,
    );
    await Promise.resolve();

    const writes: MutationRecord[] = [];
    const spy = new MutationObserver((records) => writes.push(...records));
    spy.observe(button, { attributes: true, attributeFilter: ['aria-describedby'] });

    setEntries({ Delta: '0.42' });
    await Promise.resolve();
    setEntries({ Delta: '0.43' });
    await Promise.resolve();

    expect(writes).toHaveLength(0);
    expect(button.getAttribute('aria-describedby')).not.toBeNull();

    spy.disconnect();
    dispose();
    container.remove();
  });

  it('hides the visible panel from AT while the hidden node carries the text', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      children: 'text',
    });
    fireMouse(getWrapper(container), 'mouseenter');
    expect(getPanel()!.getAttribute('aria-hidden')).toBe('true');
    dispose();
  });

  it('describeTrigger={false} restores the 0.2.x mouse-only behaviour', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      describeTrigger: false,
      children: 'text',
    });
    const wrapper = getWrapper(container);
    expect(wrapper.getAttribute('aria-describedby')).toBeNull();
    expect(wrapper.getAttribute('tabindex')).toBeNull();

    fireFocus(wrapper, 'focusin');
    expect(getPanel()).toBeNull();

    fireMouse(wrapper, 'mouseenter');
    expect(getPanel()!.getAttribute('aria-hidden')).toBeNull();

    dispose();
  });

  it('observes the trigger subtree only while its description is active', () => {
    const activeObservers = new Set<MutationObserver>();
    class CountingObserver extends MutationObserver {
      override observe(target: Node, options?: MutationObserverInit): void {
        super.observe(target, options);
        activeObservers.add(this);
      }

      override disconnect(): void {
        super.disconnect();
        activeObservers.delete(this);
      }
    }

    const [describeTrigger, setDescribeTrigger] = createSignal(false);
    const button = document.createElement('button');
    vi.stubGlobal('MutationObserver', CountingObserver);
    try {
      const { dispose, container } = renderTooltip({
        entries: { Delta: '0.42' },
        get describeTrigger() { return describeTrigger(); },
        children: button,
      });
      try {
        expect(activeObservers.size).toBe(0);

        setDescribeTrigger(true);
        expect(activeObservers.size).toBe(1);
        const node = getDescriptionNode(container);
        expect(node).not.toBeNull();
        expect(button.getAttribute('aria-describedby')).toBe(node!.id);

        setDescribeTrigger(false);
        expect(activeObservers.size).toBe(0);
        expect(button.getAttribute('aria-describedby')).toBeNull();
      } finally {
        dispose();
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe('KvTooltip a11y — interactive extraContent and nested triggers', () => {
  it('keeps extraContent controls exposed, hiding only the duplicated entry rows', () => {
    const copy = document.createElement('button');
    copy.textContent = 'Copy';
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      interactive: true,
      extraContent: copy,
      children: 'text',
    });
    fireMouse(getWrapper(container), 'mouseenter');
    const panel = getPanel()!;
    expect(panel.getAttribute('aria-hidden')).toBeNull();
    expect(panel.querySelector('.ckv-row')!.getAttribute('aria-hidden')).toBe('true');
    expect(copy.closest('[aria-hidden="true"]')).toBeNull();
    dispose();
  });

  it('describes a focusable control nested inside a non-focusable child', async () => {
    const outer = document.createElement('span');
    const go = document.createElement('button');
    go.textContent = 'Go';
    outer.appendChild(go);
    const { dispose, container } = renderTooltip({ entries: { Delta: '0.42' }, children: outer });
    await Promise.resolve();
    const descriptionId = getWrapper(container).getAttribute('aria-describedby')!;
    expect(go.getAttribute('aria-describedby')).toBe(descriptionId);
    expect(outer.getAttribute('aria-describedby')).toBeNull();
    dispose();
  });
});
