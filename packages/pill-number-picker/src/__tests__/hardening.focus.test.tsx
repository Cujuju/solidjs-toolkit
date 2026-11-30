import { describe, it, expect, vi } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { flush } from './hardening.fixtures.js';
import { createMount, panel, buttonsIn, anchorValue, inputEl, click, key, pointerDown } from './picker.fixtures.js';

const { mount } = createMount(vi.useRealTimers);

describe('two open pop-outs', () => {
  it('only the most recently opened one answers Escape', () => {
    // Both bind Escape to the DOCUMENT, and stopPropagation cannot suppress a sibling
    // listener on the same node — so one Escape discarded BOTH edits.
    const a = vi.fn();
    const b = vi.fn();
    mount(() => (
      <>
        <PillNumberPicker collapsible open value={5} onChange={() => {}} onCancel={a} min={1} max={100} />
        <PillNumberPicker collapsible open value={5} onChange={() => {}} onCancel={b} min={1} max={100} />
      </>
    ));
    key(document, 'Escape');
    expect(b).toHaveBeenCalledTimes(1);
    expect(a, 'the picker underneath cancelled too').not.toHaveBeenCalled();
  });
});

describe('closing the pop-out returns the keyboard somewhere', () => {
  it('Enter-to-confirm restores focus to the collapsed value cell', () => {
    // Escape already did this deliberately; Enter — the PRIMARY confirmation — left
    // activeElement on <body>, so the next Tab restarted at the top of the document.
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker collapsible value={v()} onChange={setV} min={1} max={100} />
    ));
    click(anchorValue(host));
    key(inputEl()!, 'Enter');
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(anchorValue(host));
  });
});

describe('closing the pop-out — focus is returned only when the picker closed itself', () => {
  it('an outside press does NOT pull focus back onto the pill', () => {
    // At `pointerdown` the browser has not moved focus yet, so sniffing activeElement cannot
    // tell "ours" from "about to be the pressed control's".
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker collapsible value={v()} onChange={setV} min={1} max={100} />
    ));
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    click(anchorValue(host));
    expect(document.activeElement).toBe(inputEl());
    pointerDown(outside);
    expect(panel()).toBeNull();
    expect(document.activeElement, 'the outside press was fought for focus').not.toBe(anchorValue(host));
  });

  function asyncControlled() {
    const [v, setV] = createSignal(5);
    const [open, setOpen] = createSignal(false);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        open={open()}
        onOpenChange={(o) => queueMicrotask(() => setOpen(o))}
        value={v()}
        onChange={setV}
        min={1}
        max={100}
      />
    ));
    return { host };
  }

  it('Enter restores focus even when the consumer lowers `open` asynchronously', async () => {
    const { host } = asyncControlled();
    click(anchorValue(host));
    await flush();
    expect(document.activeElement).toBe(inputEl());
    key(inputEl()!, 'Enter');
    await flush();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(anchorValue(host));
  });

  it('Escape restores focus even when the consumer lowers `open` asynchronously', async () => {
    const { host } = asyncControlled();
    click(anchorValue(host));
    await flush();
    key(document, 'Escape');
    await flush();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(anchorValue(host));
  });

  it('an async close does not steal focus the user moved away during the delay', async () => {
    const { host } = asyncControlled();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    click(anchorValue(host));
    await flush();
    key(inputEl()!, 'Enter');
    outside.focus(); // before the consumer's microtask lowers `open`
    await flush();
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(outside);
  });

  it('a consumer that closes much later does not steal focus the user moved away', () => {
    const [open, setOpen] = createSignal(false);
    mount(() => (
      <PillNumberPicker collapsible open={open()} onOpenChange={() => {}} value={5} onChange={() => {}} min={1} max={100} />
    ));
    setOpen(true);
    key(inputEl()!, 'Enter'); // the consumer ignores onOpenChange(false)
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    outside.focus();
    setOpen(false);
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(outside);
  });

  it('focus that left for outside, then dropped to <body>, is not pulled back on an async close', async () => {
    const { host } = asyncControlled();
    const outside = document.createElement('button');
    document.body.appendChild(outside);
    click(anchorValue(host));
    await flush();
    valueAt(buttonsIn(panel()), 0).focus();
    key(document, 'Escape'); // the panel stays up until the consumer's microtask
    outside.focus();
    outside.blur(); // e.g. a click on non-focusable page area
    await flush();
    expect(panel()).toBeNull();
    expect(document.activeElement, 'focus was pulled back onto the pill').not.toBe(anchorValue(host));
  });

  it('a close the CONSUMER initiates does not pull focus onto the pill', () => {
    // editable={false}: nothing in the pop-out ever holds focus, so activeElement is <body>
    // for the whole session — which is not evidence the user was on this pill.
    const [open, setOpen] = createSignal(false);
    const host = mount(() => (
      <PillNumberPicker collapsible editable={false} open={open()} value={5} onChange={() => {}} min={1} max={100} />
    ));
    setOpen(true);
    setOpen(false);
    expect(panel()).toBeNull();
    expect(document.activeElement, 'a route-driven close stole focus').not.toBe(anchorValue(host));
  });
});
