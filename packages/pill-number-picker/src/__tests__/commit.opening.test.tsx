import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { valueAt } from '../../../_shared/testing.js';
import { typeInto } from './commit.fixtures.js';
import { createMount, panel, buttonsIn, anchorValue, inputEl, click, key } from './picker.fixtures.js';
import { createCommitHarness, type Log } from './commitHarness.js';

const { mount } = createMount();

const harness = createCommitHarness(mount);

describe('editing session — opening', () => {
  it('clicking the collapsed pill opens the EDITOR, focused and selected', () => {
    // "Click to open the editor" — the field must be live immediately, or the user clicks
        // twice to type, which is the tax this design removes.
    const { host } = harness({});
    click(anchorValue(host));
    expect(panel()).not.toBeNull();
    const input = inputEl();
    expect(input, 'no text input in the pop-out').not.toBeNull();
    expect(document.activeElement).toBe(input);
  });

  it('a non-collapsible picker is unaffected — no session, no editor on open', () => {
    const log: Log = { changes: [], commits: [], cancels: [] };
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={(n) => log.changes.push(n)}
        onCommit={(n) => log.commits.push(n)}
        min={1}
        max={100}
      />
    ));
    click(valueAt(buttonsIn(host), 0)); // +
    expect(log.changes).toEqual([6]);
    expect(log.commits).toEqual([]); // no session => no confirmation event
  });

  it('REGRESSION: typing a value and pressing Enter publishes it (plain, non-collapsible)', () => {
    // BROKEN in shipped 0.1.0, uncaught because the package had no DOM tests: `commitDraft`
        // cleared editing before reading the draft, so the resync overwrote the typed text.
    const log: Log = { changes: [], commits: [], cancels: [] };
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => { log.changes.push(n); setV(n); }}
        min={1}
        max={100}
      />
    ));
    click(host.querySelector('[data-pos="value"]')!); // enter edit mode
    const input = host.querySelector('.cpnp-input') as HTMLInputElement;
    expect(input).not.toBeNull();
    typeInto(input, '42');
    key(input, 'Enter');
    expect(log.changes).toEqual([42]);
    expect(v()).toBe(42);
  });
});

/** The consumer owns `open` — it can raise or drop it with no gesture on the pill. */
function controlledHarness(opts: { commit?: 'change' | 'finish'; initial?: number }) {
  const log: Log = { changes: [], commits: [], cancels: [] };
  const [v, setV] = createSignal(opts.initial ?? 5);
  const [open, setOpen] = createSignal(false);
  const host = mount(() => (
    <PillNumberPicker
      collapsible
      commit={opts.commit}
      open={open()}
      onOpenChange={setOpen}
      value={v()}
      onChange={(n) => { log.changes.push(n); setV(n); }}
      onCommit={(n) => log.commits.push(n)}
      onCancel={(n) => log.cancels.push(n)}
      min={1}
      max={100}
      ariaLabel="Quantity"
    />
  ));
  return { host, log, setOpen, value: v };
}

describe('editing session — a CONTROLLED open state owns the session too', () => {
  it('opening from OUTSIDE opens the editor, focused, exactly like the click does', () => {
    const { setOpen } = controlledHarness({});
    setOpen(true);
    expect(panel()).not.toBeNull();
    expect(inputEl(), 'the pop-out opened with no text field').not.toBeNull();
    expect(document.activeElement).toBe(inputEl());
  });

  it("opening from OUTSIDE still starts a session — 'finish' mode stays silent", () => {
    // The session hung off the click gesture, so a pop-out the host opened had none:
    // 'finish' mode published every step it promises to withhold.
    const { log, setOpen } = controlledHarness({ commit: 'finish', initial: 5 });
    setOpen(true);
    click(valueAt(buttonsIn(panel()), 0));
    click(valueAt(buttonsIn(panel()), 0));
    expect(log.changes, "'finish' published mid-session").toEqual([]);
    key(inputEl()!, 'Enter');
    expect(log.changes).toEqual([7]);
    expect(log.commits).toEqual([7]);
  });

  it('cancelling a session opened from OUTSIDE still reverts', () => {
    // With no session there was no `valueAtOpen`, so cancel skipped the revert entirely
    // and reported the scrubbed value as if it had been kept.
    const { log, setOpen, value } = controlledHarness({ commit: 'change', initial: 5 });
    setOpen(true);
    click(valueAt(buttonsIn(panel()), 0)); // 6, already published in 'change' mode
    key(document, 'Escape');
    expect(log.changes).toEqual([6, 5]);
    expect(value()).toBe(5);
    expect(log.cancels).toEqual([5]);
  });

  it('closing from OUTSIDE ends the session — the draft is never stranded', () => {
    // {collapsed, session live} was reachable and unrecoverable: the pill displayed a
    // number the consumer never received, and every later step wrote into the dead draft
    // instead of publishing.
    const { host, log, setOpen, value } = controlledHarness({ commit: 'finish', initial: 5 });
    setOpen(true);
    click(valueAt(buttonsIn(panel()), 0)); // draft 6, silent by design
    setOpen(false);               // a route change, a "close all overlays" handler…
    expect(panel()).toBeNull();
    expect(value()).toBe(5);
    expect(anchorValue(host).textContent, 'the pill kept showing the stranded draft').toBe('5');
    expect(log.cancels).toEqual([5]);
    // …and the resting pill publishes again, instead of feeding a session nothing can end.
    key(anchorValue(host), 'ArrowUp');
    expect(log.changes).toEqual([6]);
  });

  it('a session opened by CLICK and closed from outside is ended too', () => {
    const { host, log, setOpen, value } = controlledHarness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // draft 6
    setOpen(false);
    expect(value()).toBe(5);
    expect(log.changes).toEqual([]);
    expect(log.cancels).toEqual([5]);
  });
});
