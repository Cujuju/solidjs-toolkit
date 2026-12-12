/// <reference types="vite/client" />
import styles from '../styles.css?raw';
import { beforeAll, describe, it, expect, vi } from 'vitest';
import { render } from 'solid-js/web';
import { createComponent, createSignal } from 'solid-js';
import { KvTooltip } from '../KvTooltip.js';
import { DEFAULT_ANCHOR_GAP_PX } from '../clamp.js';
import { UnkeyedShow, POINTER_CLIENT_XY, getDescriptionNode, fireMouse, fireFocus } from './KvTooltip.a11y.fixtures.js';
import { useTooltipTimers, renderTooltip, getTrigger as getWrapper, getPanel } from './KvTooltip.dom.fixtures.js';

const GAP = DEFAULT_ANCHOR_GAP_PX;

describe('KvTooltip accessibility', () => {
  useTooltipTimers();

  beforeAll(() => {
    const sheet = document.createElement('style');
    sheet.textContent = styles;
    document.head.append(sheet);
    return () => sheet.remove();
  });

  it('keeps its own tab stop around a disabled button, and drops it once the button enables', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const button = document.createElement('button');
    button.disabled = true;
    button.tabIndex = 0; // an explicit tabindex does not make a disabled control focusable
    const dispose = render(
      () => createComponent(KvTooltip, { entries: { Delta: '0.42' }, children: button }),
      host,
    );
    // A disabled button takes no focus, so the wrapper must.
    expect(getWrapper(host).getAttribute('tabindex')).toBe('0');
    button.disabled = false;
    await Promise.resolve(); // MutationObserver delivery
    expect(getWrapper(host).getAttribute('tabindex')).toBeNull();
    dispose();
    host.remove();
  });

  it('takes a tab stop only when the trigger has none of its own', () => {
    const plain = renderTooltip({ entries: { Delta: '0.42' }, children: 'text' });
    expect(getWrapper(plain.container).getAttribute('tabindex')).toBe('0');
    plain.dispose();

    const withButton = document.createElement('div');
    document.body.appendChild(withButton);
    const button = document.createElement('button');
    const dispose = render(
      () => createComponent(KvTooltip, { entries: { Delta: '0.42' }, children: button }),
      withButton,
    );
    // A wrapped button already stops the tab; a second stop around it is noise.
    expect(getWrapper(withButton).getAttribute('tabindex')).toBeNull();
    dispose();
    withButton.remove();
  });

  it('focus shows the panel and blur hides it', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      children: 'text',
    });
    const wrapper = getWrapper(container);

    fireFocus(wrapper, 'focusin');
    expect(getPanel()).not.toBeNull();

    fireFocus(wrapper, 'focusout');
    expect(getPanel()).toBeNull();

    dispose();
  });

  // Non-interactive panels do not freeze position, so only they expose re-anchoring.
  it.each([true, false])('focus moving into an extraContent control keeps the panel; leaving hides it (interactive=%s)', (interactive) => {
    const copy = document.createElement('button');
    copy.textContent = 'Copy';
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      interactive,
      extraContent: copy,
      children: 'text',
    });
    const wrapper = getWrapper(container);
    const triggerRect = { top: 200, bottom: 224, left: 300, right: 420 } as DOMRect;
    wrapper.getBoundingClientRect = () => triggerRect;
    copy.getBoundingClientRect = () => ({ top: 500, bottom: 520, left: 50, right: 90 }) as DOMRect;

    wrapper.focus();
    expect(getPanel()).not.toBeNull();

    copy.focus();
    expect(document.activeElement).toBe(copy);
    expect(getPanel()).not.toBeNull();
    // Focus within the panel must not re-anchor the panel to its own child.
    expect(getPanel()!.style.top).toBe(`${triggerRect.bottom + GAP}px`);
    expect(getPanel()!.style.left).toBe(`${triggerRect.left}px`);

    outside.focus();
    expect(getPanel()).toBeNull();

    dispose();
    outside.remove();
  });

  it('a focus show places the panel against the focused trigger, not a stale cursor point', () => {
    const rect = { top: 200, bottom: 224, left: 300, right: 420 } as DOMRect;
    const { dispose, container } = renderTooltip({ entries: { Delta: '0.42' }, children: 'text' });
    const wrapper = getWrapper(container);
    wrapper.getBoundingClientRect = () => rect;

    fireFocus(wrapper, 'focusin'); // never hovered: the cursor point is (0,0)
    expect(getPanel()!.style.top).toBe(`${rect.bottom + GAP}px`);
    expect(getPanel()!.style.left).toBe(`${rect.left}px`);

    dispose();
  });

  it('focus while the pointer is on the trigger keeps cursor placement', () => {
    // Clicking a hovered control focuses it; the panel must not jump.
    const OFFSET_X = 12;
    const OFFSET_Y = 16;
    const { dispose, container } = renderTooltip({ entries: { Delta: '0.42' }, children: 'text' });
    const wrapper = getWrapper(container);
    wrapper.getBoundingClientRect = () => ({ top: 200, bottom: 224, left: 300, right: 420 }) as DOMRect;

    fireMouse(wrapper, 'mouseenter');
    fireFocus(wrapper, 'focusin');
    expect(getPanel()!.style.left).toBe(`${POINTER_CLIENT_XY + OFFSET_X}px`);
    expect(getPanel()!.style.top).toBe(`${POINTER_CLIENT_XY + OFFSET_Y}px`);

    dispose();
  });

  it('re-probes the AUTO tab stop when a focusable trigger appears or disappears', async () => {
    const [loaded, setLoaded] = createSignal(false);
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      get children() {
        return createComponent(UnkeyedShow, {
          get when() { return loaded(); },
          fallback: document.createElement('span'),
          children: document.createElement('button'),
        });
      },
    });
    const wrapper = getWrapper(container);
    expect(wrapper.getAttribute('tabindex')).toBe('0');

    setLoaded(true);
    await Promise.resolve();
    expect(wrapper.getAttribute('tabindex')).toBeNull(); // one tab stop, the button's

    setLoaded(false);
    await Promise.resolve();
    expect(wrapper.getAttribute('tabindex')).toBe('0');  // reachable again

    dispose();
  });

  it('Escape dismisses a visible panel', () => {
    const { dispose, container } = renderTooltip({
      entries: { Delta: '0.42' },
      interactive: true,
      children: 'text',
    });
    const wrapper = getWrapper(container);

    fireMouse(wrapper, 'mouseenter');
    expect(getPanel()).not.toBeNull();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(getPanel()).toBeNull();

    dispose();
  });

  // ─── wrapperLayout: the wrapper must not reflow or clip a control ────────

  it("default 'text' layout keeps the historical inline+ellipsis box", () => {
    const { dispose, container } = renderTooltip({ entries: { A: '1' }, children: 'text' });
    const style = getComputedStyle(getWrapper(container));
    expect(style.display).toBe('inline');
    expect(style.overflow).toBe('hidden');
    expect(style.textOverflow).toBe('ellipsis');
    dispose();
  });

  it("'control' layout drops the clip so a wrapped button keeps its own box", () => {
    const { dispose, container } = renderTooltip({
      entries: { A: '1' },
      wrapperLayout: 'control',
      children: 'x',
    });
    const style = getComputedStyle(getWrapper(container));
    expect(style.display).toBe('inline-flex');
    expect(style.overflow).toBe('');
    expect(style.textOverflow).toBe('');
    dispose();
  });

  it("'contents' layout removes the wrapper from layout and takes no tab stop", () => {
    const { dispose, container } = renderTooltip({
      entries: { A: '1' },
      wrapperLayout: 'contents',
      children: 'x',
    });
    const wrapper = getWrapper(container);
    expect(getComputedStyle(wrapper).display).toBe('contents');
    // A boxless wrapper cannot draw a focus ring, so the child owns the
    // keyboard path — see the wrapperLayout doc.
    expect(wrapper.getAttribute('tabindex')).toBeNull();
    // The description still exists; only the tab stop is delegated.
    const description = getDescriptionNode(container)!;
    expect(getComputedStyle(description).position).toBe('absolute');
    expect(description.hasAttribute('style')).toBe(false);
    expect(wrapper.hasAttribute('style')).toBe(false);
    dispose();
  });
});
