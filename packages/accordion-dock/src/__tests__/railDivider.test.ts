import { describe, it, expect } from 'vitest';
import { orderVisualOpen, partitionAtRail, repinToVisualOrder } from '../visualOrder.js';

/**
 * THE RAIL AS THE STATIC/DYNAMIC DIVIDER. `pinned` means "opens as a docked column"; open and
 * closed is independent. See DESIGN_NOTES.md § src/__tests__/railDivider.test.ts:10.
 */

const NEVER = (): boolean => false;
const isLeaf = (id: string): boolean => id.startsWith('leaf');

/** The painted-open sequence, so the partition's input is the real thing rather
 *  than a hand-ordered list that could disagree with what the group paints. */
const painted = (order: readonly string[], open: readonly string[]): readonly string[] =>
  orderVisualOpen({ order, open, isLeaf, isFlyout: NEVER });

describe('partitionAtRail — where the columns paint', () => {
  it('puts pinned columns BEFORE the rail and everything else after it', () => {
    const visualOpen = painted(['a', 'b', 'c'], ['a', 'b', 'c']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['b'], isLeaf, enabled: true });

    expect(p.staticIds).toEqual(['b']);
    expect(p.dynamicIds).toEqual(['a', 'c']);
    // One static column → the rail takes slot 2, and the dynamic run starts at 3.
    expect(p.orderOf('b')).toBe(1);
    expect(p.railOrder).toBe(2);
    expect(p.orderOf('a')).toBe(3);
    expect(p.orderOf('c')).toBe(4);
    // Every column sits on its own side of the rail — the property the numbers exist for.
    expect(p.orderOf('b')).toBeLessThan(p.railOrder);
    expect(p.orderOf('a')).toBeGreaterThan(p.railOrder);
  });

  it('orders the static region by PIN order, not by panel order', () => {
    // Panel order is a,b,c; the user pinned c first, then a.
    const visualOpen = painted(['a', 'b', 'c'], ['a', 'b', 'c']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['c', 'a'], isLeaf, enabled: true });

    expect(p.staticIds).toEqual(['c', 'a']);
    expect(p.orderOf('c')).toBeLessThan(p.orderOf('a'));
    // ...and the unpinned panel is still dynamic despite sitting between them in
    // panel order — the two sequences are genuinely independent.
    expect(p.dynamicIds).toEqual(['b']);
  });

  it('re-pinning moves a column to the END of the static run', () => {
    // What a Set does on delete+add, which is how `togglePin` re-pins — asserted
    // here because the static sequence DEPENDS on that being true.
    const pinned = new Set(['a', 'b']);
    pinned.delete('a');
    pinned.add('a');

    const visualOpen = painted(['a', 'b'], ['a', 'b']);
    const p = partitionAtRail({ visualOpen, pinOrder: [...pinned], isLeaf, enabled: true });
    expect(p.staticIds).toEqual(['b', 'a']);
  });

  it('never counts a leaf as static, even if something pinned it', () => {
    // A leaf has no rail button and no pin affordance; a stray pin must not drag it in
        // front of the rail, inverting its meaning.
    const visualOpen = painted(['a'], ['a', 'leaf1']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['leaf1', 'a'], isLeaf, enabled: true });

    expect(p.staticIds).toEqual(['a']);
    expect(p.dynamicIds).toContain('leaf1');
  });

  it('disabled → nothing is static and the rail keeps the leading slot', () => {
    const visualOpen = painted(['a', 'b'], ['a', 'b']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['a'], isLeaf, enabled: false });

    expect(p.staticIds).toEqual([]);
    expect(p.railOrder).toBe(1);
    // Which is the stylesheet's welded `order: -1` behaviour: rail first, columns after.
    expect(p.orderOf('a')).toBeGreaterThan(p.railOrder);
  });

  it('leaves flex slot 0 free for the consumer\'s own children', () => {
    // An element with no `order` sits at 0; consumer children must keep their authored
        // position rather than being promoted ahead of the first column.
    const visualOpen = painted(['a'], ['a']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['a'], isLeaf, enabled: true });
    expect(Math.min(p.orderOf('a'), p.railOrder)).toBeGreaterThan(0);
  });
});

describe('the separator-dropping edge columns', () => {
  it('is BOTH the leading static column and the first one after the rail', () => {
    const visualOpen = painted(['a', 'b', 'c'], ['a', 'b', 'c']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['b'], isLeaf, enabled: true });

    // b is against the group's outer edge (where the rail used to be)...
    expect(p.isEdgeColumn('b')).toBe(true);
    // ...and a is the first column after the rail, so it abuts the rail's border.
    expect(p.isEdgeColumn('a')).toBe(true);
    // c abuts another column and keeps its separator.
    expect(p.isEdgeColumn('c')).toBe(false);
  });

  it('with nothing pinned, the first column still qualifies', () => {
    // The regression: keying the attribute off "flex slot 1" alone left NO column marked
        // when the static run was empty, so the first column drew a doubled border.
    const visualOpen = painted(['a', 'b'], ['a', 'b']);
    const p = partitionAtRail({ visualOpen, pinOrder: [], isLeaf, enabled: true });

    expect(p.isEdgeColumn('a')).toBe(true);
    expect(p.isEdgeColumn('b')).toBe(false);
  });

  it('divider off → the column next to the rail, exactly as before', () => {
    const visualOpen = painted(['a', 'b'], ['a', 'b']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['a'], isLeaf, enabled: false });
    expect(p.isEdgeColumn('a')).toBe(true);
    expect(p.isEdgeColumn('b')).toBe(false);
  });
});

describe('a drag actually moves a pinned column (regression)', () => {
  /** THE BUG: `partitionAtRail` re-sorted the static region by PIN order, discarding the drag. See DESIGN_NOTES.md § src/__tests__/railDivider.test.ts:294. */
  it('reorders the painted static sequence, not just the panel order', () => {
    const pinOrder = ['a', 'b', 'c'];
    // The user drags c to the front.
    const nextVisual = ['c', 'a', 'b'];

    const nextPins = repinToVisualOrder({ pinOrder, nextVisual });
    const p = partitionAtRail({
      visualOpen: nextVisual,
      pinOrder: nextPins,
      isLeaf,
      enabled: true,
    });

    expect(p.staticIds).toEqual(['c', 'a', 'b']);
    expect(p.orderOf('c')).toBeLessThan(p.orderOf('a'));
  });

  it('WITHOUT the repin, the partition would discard the drag — the bug itself', () => {
    // Pinned straight through the OLD pin order: the drag is silently undone.
    const stale = partitionAtRail({
      visualOpen: ['c', 'a', 'b'],
      pinOrder: ['a', 'b', 'c'],
      isLeaf,
      enabled: true,
    });
    expect(stale.staticIds).toEqual(['a', 'b', 'c']);
    // Which is exactly what the user saw: dragged c to the front, c stayed last.
    expect(stale.orderOf('c')).toBeGreaterThan(stale.orderOf('a'));
  });

  it('leaves pinned-but-CLOSED panels at the end, in their existing order', () => {
    // They are off screen, so a drag between visible columns says nothing about them.
    const next = repinToVisualOrder({
      pinOrder: ['a', 'closed1', 'b', 'closed2'],
      nextVisual: ['b', 'a'],
    });
    expect(next).toEqual(['b', 'a', 'closed1', 'closed2']);
  });

  it('is a no-op when the drag touched no pinned column', () => {
    // So the caller can apply it unconditionally instead of detecting the case.
    const next = repinToVisualOrder({
      pinOrder: ['a'],
      nextVisual: ['a', 'x', 'y'],
    });
    expect(next).toEqual(['a']);
  });
});

describe('partitionAtRail — the painted sequence', () => {
  it('is the static run in pin order, then the dynamic run, in flex-order order', () => {
    const visualOpen = painted(['a', 'b', 'c'], ['a', 'b', 'c']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['c', 'a'], isLeaf, enabled: true });
    expect(p.sequence).toEqual(['c', 'a', 'b']);
    const orders = p.sequence.map((id) => p.orderOf(id));
    expect(orders).toEqual([...orders].sort((x, y) => x - y));
  });

  it('is the input order when the divider is off', () => {
    const visualOpen = painted(['a', 'b', 'c'], ['a', 'b', 'c']);
    const p = partitionAtRail({ visualOpen, pinOrder: ['c'], isLeaf, enabled: false });
    expect(p.sequence).toEqual(visualOpen);
  });
});
