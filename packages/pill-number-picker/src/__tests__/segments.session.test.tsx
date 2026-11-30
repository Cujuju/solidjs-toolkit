import { describe, it, expect } from 'vitest';
import { createSignal } from 'solid-js';
import { PillNumberPicker } from '../PillNumberPicker.js';
import { rowOrder, segBtn } from './segments.fixtures.js';
import { createMount, click, panel, anchorValue, key, pointerDown } from './picker.fixtures.js';

const { mount } = createMount();

describe('custom segments — session semantics', () => {
  function openSession(host: HTMLDivElement): HTMLElement {
    click(anchorValue(host));
    const p = panel();
    expect(p).not.toBeNull();
    return p!;
  }

  it("in a 'finish' session, setValue stays silent until the session commits", () => {
    const changes: number[] = [];
    const commits: number[] = [];
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        commit="finish"
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        onCommit={(n) => commits.push(n)}
        min={1}
        max={100}
        editable={false}
        segments={[{ key: 'set9', icon: '9', label: 'Nine', onSelect: (api) => api.setValue(9) }]}
      />
    ));
    const p = openSession(host);
    click(segBtn(p, 'set9'));
    expect(changes).toEqual([]); // silent while the session is open
    key(document, 'Escape'); // cancel — the draft is discarded
    expect(changes).toEqual([]);
    expect(commits).toEqual([]);

    // Again, but commit this time (click the anchor placeholder to confirm).
    const p2 = openSession(host);
    click(segBtn(p2, 'set9'));
    click(anchorValue(host));
    expect(changes).toEqual([9]);
    expect(commits).toEqual([9]);
  });

  it("in a 'change' session, cancel reverts a segment's edit", () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={1}
        max={100}
        editable={false}
        segments={[{ key: 'set9', icon: '9', label: 'Nine', onSelect: (api) => api.setValue(9) }]}
      />
    ));
    const p = openSession(host);
    click(segBtn(p, 'set9'));
    expect(changes).toEqual([9]); // 'change' mode publishes live
    pointerDown(document.body); // outside press = implicit cancel
    expect(changes).toEqual([9, 5]); // revert published
  });

  it('api.commit() ends the session as a confirmation', () => {
    const commits: number[] = [];
    const [v, setV] = createSignal(5);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        value={v()}
        onChange={(n) => setV(n)}
        onCommit={(n) => commits.push(n)}
        min={1}
        max={100}
        editable={false}
        segments={[
          { key: 'done', icon: '✓', label: 'Done', onSelect: (api) => { api.setValue(8); api.commit(); } },
        ]}
      />
    ));
    const p = openSession(host);
    click(segBtn(p, 'done'));
    expect(panel()).toBeNull(); // session closed
    expect(commits).toEqual([8]);
  });

  it('api.commit() outside a session is a no-op (non-collapsible picker)', () => {
    const commits: number[] = [];
    const host = mount(() => (
      <PillNumberPicker
        value={5}
        onChange={() => {}}
        onCommit={(n) => commits.push(n)}
        segments={[{ key: 'c', icon: 'C', label: 'C', onSelect: (api) => api.commit() }]}
      />
    ));
    click(segBtn(host, 'c'));
    expect(commits).toEqual([]);
  });
});

describe('resetTo — sugar over the segment contract', () => {
  it('renders as seg-reset, outermost-last, disabled at the target', () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(3);
    const host = mount(() => (
      <PillNumberPicker
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={-10}
        max={10}
        resetTo={0}
        segments={[{ key: 'z', icon: 'Z', label: 'Z', onSelect: () => {} }]}
      />
    ));
    expect(rowOrder(host)).toEqual(['value', 'inc', 'dec', 'seg-z', 'seg-reset']);
    const reset = segBtn(host, 'reset');
    expect(reset.disabled).toBe(false);
    click(reset);
    expect(changes).toEqual([0]);
    expect(reset.disabled).toBe(true); // at target now
  });

  it('honors resetIcon and resetLabel', () => {
    const host = mount(() => (
      <PillNumberPicker value={3} onChange={() => {}} resetTo={1} resetIcon="R" resetLabel="Back to one" />
    ));
    const reset = segBtn(host, 'reset');
    expect(reset.textContent).toBe('R');
    expect(reset.getAttribute('aria-label')).toBe('Back to one');
  });

  it('clamps an out-of-range resetTo to the bounds', () => {
    const changes: number[] = [];
    const host = mount(() => (
      <PillNumberPicker value={5} onChange={(n) => changes.push(n)} min={1} max={10} resetTo={-50} />
    ));
    click(segBtn(host, 'reset'));
    expect(changes).toEqual([1]);
  });

  it("inside a 'finish' session the reset participates in commit/cancel", () => {
    const changes: number[] = [];
    const [v, setV] = createSignal(4);
    const host = mount(() => (
      <PillNumberPicker
        collapsible
        commit="finish"
        value={v()}
        onChange={(n) => { changes.push(n); setV(n); }}
        min={0}
        max={10}
        resetTo={0}
        editable={false}
      />
    ));
    click(anchorValue(host));
    const p = panel()!;
    click(segBtn(p, 'reset'));
    expect(changes).toEqual([]); // silent in the session
    key(document, 'Escape');
    expect(changes).toEqual([]); // cancel discards the draft entirely
  });
});
