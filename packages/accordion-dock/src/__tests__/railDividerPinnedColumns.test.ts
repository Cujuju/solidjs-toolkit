import { describe, it, expect } from 'vitest';
import { showsRailButton } from '../visualOrder.js';
import { createStubGroup } from './stubGroup.js';

describe('showsRailButton — all four combinations of open × pinned', () => {
  const cases: { open: boolean; pinned: boolean; shown: boolean; why: string }[] = [
    { open: true, pinned: true, shown: false, why: 'the column IS the panel’s presence' },
    { open: false, pinned: true, shown: true, why: 'collapsed-but-pinned reopens AS a column' },
    { open: true, pinned: false, shown: true, why: 'a flyout anchors to its button' },
    { open: false, pinned: false, shown: true, why: 'the ordinary closed panel' },
  ];

  for (const c of cases) {
    it(`open=${c.open} pinned=${c.pinned} → ${c.shown ? 'button' : 'no button'} (${c.why})`, () => {
      expect(
        showsRailButton('p', {
          isOpen: () => c.open,
          isPinned: () => c.pinned,
          enabled: true,
        }),
      ).toBe(c.shown);
    });
  }

  it('NOTHING can be stranded: every state without a button has a visible column', () => {
    // The safety property the model rests on, stated as itself rather than four separate
        // assertions: the only buttonless state is the one where the panel is on screen.
    for (const open of [true, false]) {
      for (const pinned of [true, false]) {
        const hasButton = showsRailButton('p', {
          isOpen: () => open,
          isPinned: () => pinned,
          enabled: true,
        });
        const isVisibleColumn = open && pinned;
        expect(hasButton || isVisibleColumn).toBe(true);
      }
    }
  });

  it('divider off → every panel keeps its button, pinned or not', () => {
    expect(
      showsRailButton('p', { isOpen: () => true, isPinned: () => true, enabled: false }),
    ).toBe(true);
  });
});

describe('the three controls on a pinned column', () => {
  const pinnedColumn = () =>
    createStubGroup({
      panels: [{ id: 'a' }, { id: 'b' }],
      open: ['a', 'b'],
      pinned: ['a'],
    });

  it('the title bar COLLAPSES and keeps the pin — its button returns to the rail', () => {
    const stub = pinnedColumn();
    expect(stub.group.showsRailButton('a')).toBe(false);
    expect(stub.group.isStaticColumn('a')).toBe(true);

    stub.group.collapseKeepPin('a');

    expect(stub.group.isOpen('a')).toBe(false);
    // The point of the whole model: the pin SURVIVES the collapse...
    expect(stub.group.isPinned('a')).toBe(true);
    // ...so the panel is reachable again from the rail...
    expect(stub.group.showsRailButton('a')).toBe(true);
    // ...and it is no longer occupying the static region.
    expect(stub.group.isStaticColumn('a')).toBe(false);
  });

  it('reopening a collapsed-but-pinned panel restores a COLUMN, not a flyout', () => {
    const stub = pinnedColumn();
    stub.group.collapseKeepPin('a');
    stub.group.setOpen('a', true);

    // Still pinned + open ⇒ static column ⇒ no rail button. `isFlyout` in the real
    // group is `autoHide ∧ open ∧ ¬pinned ∧ ¬leaf`, so a pinned panel cannot be one.
    expect(stub.group.isPinned('a')).toBe(true);
    expect(stub.group.isStaticColumn('a')).toBe(true);
    expect(stub.group.showsRailButton('a')).toBe(false);
  });

  it('the × closes AND clears the pin, so the panel reopens as a flyout', () => {
    const stub = pinnedColumn();
    stub.group.closeAndUnpin('a');

    expect(stub.group.isOpen('a')).toBe(false);
    expect(stub.group.isPinned('a')).toBe(false);
    expect(stub.group.showsRailButton('a')).toBe(true);
  });

  it('collapse and close are DIFFERENT paths — the recorded calls do not alias', () => {
    // Guards the one refactor most likely to be attempted on this code: folding
    // two handlers that both "close the panel" into one.
    const stub = pinnedColumn();
    stub.group.collapseKeepPin('a');
    stub.group.closeAndUnpin('b');

    expect(stub.calls.collapseKeepPin).toEqual(['a']);
    expect(stub.calls.closeAndUnpin).toEqual(['b']);
  });
});

describe('the rail boundary', () => {
  it('is the LAST pinned column, and only that one', () => {
    const stub = createStubGroup({
      panels: [{ id: 'a' }, { id: 'b' }, { id: 'c' }],
      open: ['a', 'b', 'c'],
      pinned: ['a', 'b'],
    });

    expect(stub.group.isRailBoundary('a')).toBe(false);
    // b is the last static column: its trailing edge is the rail, so its splitter
    // is suppressed (Splitter reads exactly this).
    expect(stub.group.isRailBoundary('b')).toBe(true);
    expect(stub.group.isRailBoundary('c')).toBe(false);
  });

  it('does not exist when nothing is pinned', () => {
    const stub = createStubGroup({
      panels: [{ id: 'a' }, { id: 'b' }],
      open: ['a', 'b'],
    });
    expect(stub.group.isRailBoundary('a')).toBe(false);
    expect(stub.group.isRailBoundary('b')).toBe(false);
  });
});

describe('the rail empties when everything is pinned', () => {
  it('serves no panels once every panel is an open pinned column', () => {
    const stub = createStubGroup({
      panels: [{ id: 'a' }, { id: 'b' }],
      open: ['a', 'b'],
      pinned: ['a', 'b'],
    });

    // The group renders a button per panel that `showsRailButton` admits; none do,
    // which is what drives the rail's zero-width collapse.
    const served = ['a', 'b'].filter((id) => stub.group.showsRailButton(id));
    expect(served).toEqual([]);
    // And both columns are static, so the rail has nothing on its dynamic side either.
    expect(stub.group.isStaticColumn('a')).toBe(true);
    expect(stub.group.isStaticColumn('b')).toBe(true);
  });

  it('refills the moment one column collapses', () => {
    const stub = createStubGroup({
      panels: [{ id: 'a' }, { id: 'b' }],
      open: ['a', 'b'],
      pinned: ['a', 'b'],
    });
    stub.group.collapseKeepPin('a');

    expect(['a', 'b'].filter((id) => stub.group.showsRailButton(id))).toEqual(['a']);
  });
});
