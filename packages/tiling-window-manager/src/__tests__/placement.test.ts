import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_COLLAPSED_PX, planPlacementAt, TOO_SMALL, type DropZone, type TileLeaf, type TileSplit } from '../model.js';

const tile = (id: string): TileLeaf => ({ kind: 'tile', id });
const GAP = 10;
const SIZE = { width: 200, height: 200 };
const CENTER = { x: SIZE.width / 2, y: SIZE.height / 2 };
const RIGHT = { x: SIZE.width - 1, y: CENTER.y };
const BOX = { x: 0, y: 0, ...SIZE };
const OPTIONS = { gapPx: GAP, minSizes: new Map<string, { width: number; height: number }>() };
const CENTER_ZONE = ['center'] as const;
const FOLDED: TileLeaf = { ...tile('a'), collapsed: { edge: 'top' } };
const FOLDED_COLUMN: TileSplit = { kind: 'split', dir: 'column', sizes: [1, 1], children: [FOLDED, tile('b')] };

describe('planPlacementAt', () => {
  it('has no target in gaps, outside the workspace, or with no zones', () => {
    const root: TileSplit = { kind: 'split', dir: 'row', sizes: [1, 1], children: [tile('a'), tile('b')] };
    const prepare = vi.fn(() => ({ root, size: SIZE }));
    expect(planPlacementAt(root, 'n', SIZE, OPTIONS, CENTER, CENTER_ZONE, { prepare })).toBeNull();
    expect(planPlacementAt(root, 'n', SIZE, OPTIONS, { x: -1, y: CENTER.y }, CENTER_ZONE, { prepare })).toBeNull();
    expect(planPlacementAt(root, 'n', SIZE, OPTIONS, RIGHT, [], { prepare })).toBeNull();
    expect(prepare).not.toHaveBeenCalled();
  });

  it('hits the active tab and returns center and edge plans with zones in input order', () => {
    const root = { kind: 'tabs', children: [tile('inactive'), tile('active')], active: 1 } as const;
    const zones = ['bottom', 'center', 'right', 'left'] as const;
    const center = planPlacementAt({ ...root, children: [...root.children] }, 'n', SIZE, OPTIONS, CENTER, zones);
    expect(center).toMatchObject({
      targetId: 'active', zone: 'center', rect: BOX, plan: { valid: true, rect: BOX, targetRect: BOX },
    });
    expect([...(center?.available ?? [])]).toEqual(zones);

    const edge = planPlacementAt({ ...root, children: [...root.children] }, 'n', SIZE, OPTIONS, RIGHT, zones);
    const halfWidth = (SIZE.width - GAP) / 2;
    expect(edge).toMatchObject({
      targetId: 'active', zone: 'right', rect: BOX,
      plan: { valid: true, rect: { ...BOX, x: halfWidth + GAP, width: halfWidth }, shares: expect.any(Array) },
    });
  });

  it('keeps a blocked selected zone and reports valid alternatives', () => {
    const size = { ...SIZE, width: 100 };
    const minimum = { width: 60, height: 60 };
    const options = { ...OPTIONS, minSizes: new Map([['a', minimum], ['n', minimum]]) };
    const zones = ['right', 'center', 'top'] as const;
    const hit = planPlacementAt(tile('a'), 'n', size, options, { ...RIGHT, x: size.width - 1 }, zones);
    expect(hit).toMatchObject({ zone: 'right', plan: { valid: false, reason: TOO_SMALL, rect: { ...BOX, ...size } } });
    expect([...(hit?.available ?? [])]).toEqual(['center', 'top']);
  });

  it('refuses a folded target across all zones', () => {
    const strip = { ...BOX, height: DEFAULT_COLLAPSED_PX };
    const point = { x: CENTER.x, y: strip.height / 2 };
    const hit = planPlacementAt(FOLDED_COLUMN, 'n', SIZE, OPTIONS, point, ['center', 'bottom']);
    expect(hit).toEqual({
      targetId: 'a', zone: 'center', rect: strip, available: new Set(),
      plan: { valid: false, reason: 'Expand this panel before placing here', rect: strip },
    });
  });

  it('allows a slot whose persisted fold is ignored by the layout', () => {
    const hit = planPlacementAt(FOLDED, 'n', SIZE, OPTIONS, CENTER, CENTER_ZONE);
    expect(hit?.plan.valid).toBe(true);
    expect(hit?.available).toEqual(new Set(CENTER_ZONE));
  });

  it('prepares a folded target once and keeps the shown hit rectangle', () => {
    const openHeight = SIZE.height / 2;
    const size = { ...SIZE, height: DEFAULT_COLLAPSED_PX + GAP + openHeight };
    const options = { ...OPTIONS, columnCollapseShrinks: true };
    const opened = { ...FOLDED_COLUMN, children: [tile('a'), tile('b')] };
    const prepare = vi.fn(() => ({ root: opened, size: { ...size, height: 2 * openHeight + GAP } }));
    const zones = ['center', 'bottom'] as const;
    const point = { x: CENTER.x, y: DEFAULT_COLLAPSED_PX / 2 };
    const hit = planPlacementAt(FOLDED_COLUMN, 'n', size, options, point, zones, { prepare });
    expect(prepare).toHaveBeenCalledExactlyOnceWith('a');
    expect(hit).toMatchObject({
      targetId: 'a', zone: 'center', rect: { ...BOX, height: DEFAULT_COLLAPSED_PX },
      plan: { valid: true, rect: { ...BOX, height: openHeight } },
    });
    expect([...(hit?.available ?? [])]).toEqual(zones);
  });

  it('lets reflow exceed the current height when growth is allowed', () => {
    const minimum = { width: SIZE.width, height: SIZE.height };
    const options = { ...OPTIONS, minSizes: new Map([['a', minimum], ['n', minimum]]) };
    const point = { x: CENTER.x, y: SIZE.height - 1 };
    const zones: readonly DropZone[] = ['bottom'];
    const root = tile('a');
    const hit = planPlacementAt(root, 'n', SIZE, options, point, zones, { mode: 'reflow' });
    expect(hit?.plan).toEqual({ valid: false, reason: TOO_SMALL, rect: BOX });
    const grown = planPlacementAt(root, 'n', SIZE, options, point, zones, { mode: 'reflow', growHeight: true });
    expect(grown?.plan).toEqual({ valid: true, rect: { ...BOX, y: SIZE.height + GAP }, targetRect: BOX });
    expect(grown?.available).toEqual(new Set(zones));
  });
});
