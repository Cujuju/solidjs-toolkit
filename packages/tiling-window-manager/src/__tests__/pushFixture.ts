import { expect } from 'vitest';
import { computeTileLayout, type TileLayoutOptions } from '../layout.js';
import type { TileNode, TileSplit } from '../tileTree.js';
import { defined } from '../../../_shared/testing.js';

export const t = (id: string): TileNode => ({ kind: 'tile', id });
export const row = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'row', sizes, children });
export const col = (sizes: number[], ...children: TileNode[]): TileSplit => ({ kind: 'split', dir: 'column', sizes, children });
export const GAP = 10;
export const WIDTH = 400;
export const BAR = 32;
export const PX_DIGITS = 6;
export const options = (mins: Record<string, number> = {}) => ({
  gapPx: GAP, minSizes: new Map(Object.entries(mins).map(([id, px]) => [id, { width: 0, height: px }])),
});
export const collapseLayoutOptions = () => ({ ...options(), barPx: BAR, columnCollapseShrinks: true });

export function rectsAt(root: TileNode, height: number, opts: TileLayoutOptions) {
  const { tiles } = computeTileLayout(root, { width: WIDTH, height }, opts);
  return Object.fromEntries([...tiles].map(([id, rect]) => [id, { y: rect.y, height: rect.height }]));
}

export const expectRects = (actual: Record<string, { y: number; height: number }>, expected: Record<string, [y: number, height: number]>) =>
  Object.entries(expected).forEach(([id, [y, height]]) => {
    const rect = defined(actual[id], `rect ${id}`);
    expect(rect.y).toBeCloseTo(y, PX_DIGITS);
    expect(rect.height).toBeCloseTo(height, PX_DIGITS);
  });
