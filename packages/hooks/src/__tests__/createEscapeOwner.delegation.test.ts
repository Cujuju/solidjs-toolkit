import { describe, it, expect, vi } from 'vitest';
import { createSignal, createComponent } from 'solid-js';
import {
  Portal,
  addEventListener as delegate,
  delegateEvents,
  insert,
  render,
} from 'solid-js/web';
import { createEscapeOwner } from '../createEscapeOwner.js';
import { createRootFixture } from './createEscapeOwner.fixtures.js';

const { root, trackDispose } = createRootFixture();

describe('Escape raised inside an owned node (Solid delegated handlers)', () => {
  const escapeAt = (el: Element): KeyboardEvent => {
    const e = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    el.dispatchEvent(e);
    return e;
  };

  /** `<div onKeyDown={outer}><Portal>{panel > input}</Portal><input anchor/></div>`, as JSX compiles it. */
  function mountPortaled(outer: (e: Event) => void) {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const wrapper = document.createElement('div');
    const panel = document.createElement('div');
    const editor = document.createElement('input');
    const anchor = document.createElement('input');
    panel.appendChild(editor);
    // Compiled JSX registers Solid's document listener at module load, before any owner opens.
    delegateEvents(['keydown']);
    delegate(wrapper, 'keydown', outer, true);
    const dispose = render(() => {
      insert(wrapper, createComponent(Portal, { children: panel }), null);
      wrapper.appendChild(anchor);
      return wrapper;
    }, host);
    trackDispose(() => {
      dispose();
      host.remove();
    });
    return { panel, editor, anchor };
  }

  it('dismisses before an ENCLOSING delegated handler sees the key', () => {
    const outer = vi.fn((_e: Event) => {});
    const onDismiss = vi.fn();
    const { panel, editor } = mountPortaled(outer);
    root(() => createEscapeOwner({ open: () => true, onDismiss, owns: () => [panel] }));

    const e = escapeAt(editor);
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(e.defaultPrevented).toBe(true);
    expect(outer, 'the enclosing handler also acted on a consumed Escape').not.toHaveBeenCalled();
  });

  it('gives a DELEGATED nested editor first refusal', () => {
    const outer = vi.fn((_e: Event) => {});
    const onDismiss = vi.fn();
    const { panel, editor } = mountPortaled(outer);
    const cancelEdit = vi.fn((e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    });
    delegate(editor, 'keydown', cancelEdit, true);
    root(() => createEscapeOwner({ open: () => true, onDismiss, owns: () => [panel] }));

    escapeAt(editor);
    expect(cancelEdit).toHaveBeenCalledTimes(1);
    expect(onDismiss, 'the surface swallowed its editor\'s Escape').not.toHaveBeenCalled();
  });

  it('lets an owned ANCHOR keep its own Escape, delegated or native', () => {
    const onDismiss = vi.fn();
    const { panel, anchor } = mountPortaled(() => {});
    const claim = vi.fn((e: Event) => e.preventDefault());
    root(() => createEscapeOwner({ open: () => true, onDismiss, owns: () => [panel, anchor] }));

    delegate(anchor, 'keydown', claim, true);
    escapeAt(anchor);
    expect(claim).toHaveBeenCalledTimes(1);
    expect(onDismiss, 'a delegated anchor handler lost its Escape').not.toHaveBeenCalled();

    anchor.addEventListener('keydown', claim);
    escapeAt(anchor);
    expect(claim).toHaveBeenCalledTimes(3);
    expect(onDismiss, 'a native anchor handler lost its Escape').not.toHaveBeenCalled();

    // Unclaimed at the anchor: the surface dismisses.
    claim.mockImplementation(() => {});
    escapeAt(anchor);
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('treats stopPropagation alone inside the panel as a claim, leaving the key unconsumed', () => {
    const onDismiss = vi.fn();
    const { panel, editor } = mountPortaled(() => {});
    editor.addEventListener('keydown', (e) => e.stopPropagation());
    root(() => createEscapeOwner({ open: () => true, onDismiss, owns: () => [panel] }));

    const e = escapeAt(editor);
    expect(onDismiss).not.toHaveBeenCalled();
    expect(e.defaultPrevented).toBe(false);
  });

  it('falls back to the document bubble when the slot is reassigned after acquire', () => {
    const [open, setOpen] = createSignal(true);
    const refuse = { on: true };
    const { panel, editor } = mountPortaled(() => {});
    root(() =>
      createEscapeOwner({
        open,
        onDismiss: () => !refuse.on && setOpen(false),
        owns: () => [panel],
      }),
    );

    escapeAt(editor); // refused, so the entry stays and its hook is installed
    // Spread props re-assign the delegated slot, overwriting the hook.
    const late = vi.fn();
    delegate(panel, 'keydown', late, true);
    refuse.on = false;

    const e = escapeAt(editor);
    expect(late).toHaveBeenCalledTimes(1);
    expect(open(), 'the lost hook left in-panel Escape dead').toBe(false);
    expect(e.defaultPrevented).toBe(true);
    expect((panel as unknown as Record<string, unknown>).$$keydown, 'release clobbered the new handler').toBe(late);
  });

  it('restores the owned node\'s own handler on release', () => {
    const [open, setOpen] = createSignal(true);
    const { panel, editor } = mountPortaled(() => {});
    const own = vi.fn();
    delegate(panel, 'keydown', own, true);
    root(() => createEscapeOwner({ open, onDismiss: () => setOpen(false), owns: () => [panel] }));

    escapeAt(editor);
    expect(open()).toBe(false);
    expect((panel as unknown as Record<string, unknown>).$$keydown).toBe(own);
  });
});
