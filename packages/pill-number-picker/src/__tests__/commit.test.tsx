/**
 * The editing SESSION — commit, cancel, and the two commit modes.
 *
 * solid-js/web + manual dispose — see the note atop collapse.test.tsx.
 */

import { describe, it, expect } from 'vitest';
import { valueAt } from '../../../_shared/testing.js';
import { typeInto } from './commit.fixtures.js';
import { createMount, panel, buttonsIn, anchorValue, inputEl, click, key, pointerDown } from './picker.fixtures.js';
import { createCommitHarness } from './commitHarness.js';

const { mount } = createMount();

const harness = createCommitHarness(mount);

describe("commit: 'change' (default) — publish as you go", () => {
  it('publishes every step immediately', () => {
    const { host, log } = harness({ commit: 'change', initial: 5 });
    click(anchorValue(host));
    const inc = valueAt(buttonsIn(panel()), 0);
    click(inc);
    click(inc);
    expect(log.changes).toEqual([6, 7]);
  });

  it('still fires onCommit when the session ends — settled is not the same as changed', () => {
    const { host, log } = harness({ commit: 'change', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // 6
    key(inputEl()!, 'Enter');
    expect(log.commits).toEqual([6]);
    expect(panel()).toBeNull();
  });

  it('cancel REVERTS the published value — cancel means the same thing in both modes', () => {
    const { host, log, value } = harness({ commit: 'change', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // 6, already published
    key(document, 'Escape');
    // The consumer saw 6, so the revert has to be published too, or it is stranded there.
    expect(log.changes).toEqual([6, 5]);
    expect(value()).toBe(5);
    expect(log.cancels).toEqual([5]);
  });

  it('revertOnCancel={false} keeps the scrubbed value', () => {
    const { host, log, value } = harness({ commit: 'change', initial: 5, revertOnCancel: false });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // 6
    key(document, 'Escape');
    expect(log.changes).toEqual([6]);
    expect(value()).toBe(6);
    expect(log.cancels).toEqual([6]);
  });

  it("revertOnCancel={false} in 'finish' mode publishes the kept draft", () => {
    const { host, log, value } = harness({ commit: 'finish', initial: 5, revertOnCancel: false });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // 6, unpublished draft
    key(document, 'Escape');
    expect(log.changes).toEqual([6]);
    expect(value()).toBe(6);
    expect(log.cancels).toEqual([6]);
  });

  it('a cancel that changed nothing publishes nothing — no no-op churn', () => {
    const { host, log } = harness({ commit: 'change', initial: 5 });
    click(anchorValue(host));
    key(document, 'Escape');
    expect(log.changes).toEqual([]);
    expect(log.cancels).toEqual([5]);
  });
});

describe("commit: 'finish' — publish only on confirmation", () => {
  it('stays SILENT while stepping, then publishes once on Enter', () => {
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    const inc = valueAt(buttonsIn(panel()), 0);
    click(inc);
    click(inc);
    click(inc);
    // The whole point: three steps, zero publishes.
    expect(log.changes).toEqual([]);
    key(inputEl()!, 'Enter');
    expect(log.changes).toEqual([8]);
    expect(log.commits).toEqual([8]);
  });

  it('the DISPLAY still tracks the draft while onChange stays silent', () => {
    // Silent must not mean frozen — the user has to see what they are choosing.
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // draft 6
    expect(inputEl()!.value).toBe('6');
    expect(anchorValue(host).textContent).toBe('6');
    expect(log.changes).toEqual([]);
  });

  it('clicking the pill again closes AND confirms', () => {
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // draft 6
    click(anchorValue(host));     // the close gesture
    expect(panel()).toBeNull();
    expect(log.changes).toEqual([6]);
    expect(log.commits).toEqual([6]);
  });

  it('Escape DISCARDS the draft — nothing was ever published, so nothing is undone', () => {
    const { host, log, value } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0));
    click(valueAt(buttonsIn(panel()), 0)); // draft 7
    key(document, 'Escape');
    expect(log.changes).toEqual([]); // never spoke — not even to revert
    expect(value()).toBe(5);
    expect(log.cancels).toEqual([5]);
    expect(anchorValue(host).textContent).toBe('5');
  });

  it('an outside press is a CANCEL, not a silent acceptance', () => {
    const { host, log, value } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    click(valueAt(buttonsIn(panel()), 0)); // draft 6
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    pointerDown(outside);
    expect(panel()).toBeNull();
    expect(log.changes).toEqual([]);
    expect(value()).toBe(5);
    expect(log.cancels).toEqual([5]);
  });

  it('TYPED text is published on Enter, once', () => {
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    typeInto(inputEl()!, '42');
    expect(log.changes).toEqual([]);
    key(inputEl()!, 'Enter');
    expect(log.changes).toEqual([42]);
    expect(log.commits).toEqual([42]);
  });

  it('typed text is CLAMPED before it is published', () => {
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    typeInto(inputEl()!, '9999'); // max is 100
    key(inputEl()!, 'Enter');
    expect(log.changes).toEqual([100]);
  });

  it('typed text survives reaching for the + button — blur inside the panel is not the end of the edit', () => {
    // Clicking + while the input has focus blurs it. If that closed the editor, the
    // buttons and the keyboard could not be used in the same session.
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    click(anchorValue(host));
    const input = inputEl()!;
    typeInto(input, '20');
    const inc = valueAt(buttonsIn(panel()), 0);
    input.dispatchEvent(new FocusEvent('blur', { relatedTarget: inc, bubbles: false }));
    expect(panel(), 'the editor closed when focus moved to a button').not.toBeNull();
    click(inc);
    key(inputEl()!, 'Enter');
    expect(log.changes).toEqual([21]); // 20 typed, then +1
  });

  it('wheel / arrow steps on the COLLAPSED pill publish immediately — no session to confirm', () => {
    // A scroll gesture is not an editing session. Requiring a confirmation for it would be
    // a tax on the fastest path the control has.
    const { host, log } = harness({ commit: 'finish', initial: 5 });
    key(anchorValue(host), 'ArrowUp');
    expect(panel()).toBeNull();
    expect(log.changes).toEqual([6]);
    expect(log.commits).toEqual([]);
  });
});
