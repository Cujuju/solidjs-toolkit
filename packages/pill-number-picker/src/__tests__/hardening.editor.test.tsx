import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { valueCell, flush } from './hardening.fixtures.js';
import { createMount, panel, buttonsIn, anchorValue, inputEl, click, key, pointerDown } from './picker.fixtures.js';
import { createPlainHarness } from './plainHarness.js';

const { mount } = createMount(vi.useRealTimers);

const plain = createPlainHarness(mount);

describe("finish-mode display — every read goes through current()", () => {
  it('the range text tracks the draft, not the stale prop', () => {
    const host = mount(() => (
      <PillNumberPicker collapsible commit="finish" showRange value={5} onChange={() => {}} min={1} max={100} />
    ));
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0));
    click(valueAt(buttonsIn(panel()), 0)); // draft 7
    expect((host.querySelector('.cpnp-range') as HTMLElement).textContent).toBe('7 / 100');
  });

  it('the suffix appears once the draft leaves the zeroLabel value', () => {
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        commit="finish"
        value={0}
        zeroLabel="Off"
        suffix="kg"
        onChange={() => {}}
        min={0}
        max={100}
      />
    ));
    expect(host.querySelector('.cpnp-suffix')).toBeNull(); // 'Off', no unit
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // draft 1 — no longer 'Off'
    expect((host.querySelector('.cpnp-suffix') as HTMLElement | null)?.textContent).toBe('kg');
  });
});

describe('closing while the editor holds typed text', () => {
  /** Emulates Chromium's removal blur (blur + focusout, focus already on <body>). Hooks ONLY
   *  removeChild, replaceChild and Element.remove; other removal APIs are not emulated. */
  function blurOnRemoval(): () => void {
    const { removeChild, replaceChild } = Node.prototype;
    const { remove } = Element.prototype;
    const blurIfInside = (node: Node): void => {
      const active = document.activeElement as HTMLElement | null;
      if (active && active !== document.body && node.contains(active)) active.blur();
    };
    Node.prototype.removeChild = function <T extends Node>(this: Node, child: T): T {
      blurIfInside(child);
      return removeChild.call(this, child) as T;
    };
    Node.prototype.replaceChild = function <T extends Node>(this: Node, node: Node, child: T): T {
      blurIfInside(child);
      return replaceChild.call(this, node, child) as T;
    };
    Element.prototype.remove = function (this: Element): void {
      blurIfInside(this);
      remove.call(this);
    };
    return () => {
      Node.prototype.removeChild = removeChild;
      Node.prototype.replaceChild = replaceChild;
      Element.prototype.remove = remove;
    };
  }

  it('the emulation fires blur then focusout, with focus already on <body>', () => {
    const input = document.createElement('input');
    document.body.appendChild(input);
    input.focus();
    const seen: string[] = [];
    for (const type of ['blur', 'focusout']) {
      input.addEventListener(type, () => seen.push(`${type}:${document.activeElement === document.body}`));
    }
    const restore = blurOnRemoval();
    try {
      input.remove();
    } finally {
      restore();
    }
    expect(seen).toEqual(['blur:true', 'focusout:true']);
  });

  async function typeThenClose(
    close: (setOpen: (o: boolean) => void) => void,
    consumer: 'sync' | 'async' = 'sync',
  ): Promise<number[]> {
    const changes: number[] = [];
    const [v, setV] = createSignal(5);
    const [open, setOpen] = createSignal(false);
    mount(() => (
      <PillNumberPicker
        collapsible
        open={open()}
        onOpenChange={consumer === 'sync' ? setOpen : (o) => queueMicrotask(() => setOpen(o))}
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={1}
        max={100}
      />
    ));
    setOpen(true);
    const input = inputEl()!;
    input.value = '42';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    const restore = blurOnRemoval();
    try {
      close(setOpen);
      await flush();
    } finally {
      restore();
    }
    expect(panel()).toBeNull();
    return changes;
  }

  it('Escape does not publish the half-typed text on the removal blur', async () => {
    expect(await typeThenClose(() => key(document, 'Escape'))).toEqual([]);
  });

  it('a consumer close does not publish the half-typed text on the removal blur', async () => {
    expect(await typeThenClose((setOpen) => setOpen(false))).toEqual([]);
  });

  it('Escape with an ASYNC consumer does not publish the half-typed text', async () => {
    expect(await typeThenClose(() => key(document, 'Escape'), 'async')).toEqual([]);
  });

  it('an outside press with an ASYNC consumer does not publish the half-typed text', async () => {
    expect(await typeThenClose(() => pointerDown(document.body), 'async')).toEqual([]);
  });

  // The mirror image: a consumer that never lowers `open` keeps the panel alive after a
    // commit. That later blur is NOT a close — it publishes.
  it('a consumer that ignores onOpenChange still publishes text typed after a commit', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(5);
    mount(() => (
      <PillNumberPicker
        collapsible
        open={true}
        onOpenChange={() => {}}
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={1}
        max={100}
      />
    ));
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    const type = (text: string): HTMLInputElement => {
      const input = inputEl()!;
      input.value = text;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      return input;
    };
    key(type('42'), 'Enter');
    expect(changes).toEqual([42]);
    expect(panel(), 'the consumer kept `open` true, so the pop-out survives').not.toBeNull();
    click(valueCell(panel()!)); // back into the editor
    const input = type('77');
    outside.focus();
    input.dispatchEvent(new FocusEvent('blur', { relatedTarget: outside, bubbles: false }));
    expect(changes).toEqual([42, 77]);
  });
});

describe('keyboard entry to text editing (#8)', () => {
  it.each(['Enter', ' ', 'F2'])('"%s" on a focused, non-collapsible value cell opens the input', (k) => {
    const { host } = plain({ initial: 5 });
    expect(inputEl()).toBeNull();
    key(valueCell(host), k);
    expect(inputEl()).not.toBeNull();
  });

  it('a non-editable value cell stays a spinbutton', () => {
    const host = mount(() => <PillNumberPicker value={5} onChange={() => {}} editable={false} />);
    key(valueCell(host), 'Enter');
    expect(inputEl()).toBeNull();
  });

  it('the editing input carries the picker label', () => {
    const host = mount(() => <PillNumberPicker value={5} onChange={() => {}} ariaLabel="Quantity" />);
    click(valueCell(host));
    expect(inputEl()!.getAttribute('aria-label')).toBe('Quantity');
  });
});
