import { render } from '@solidjs/testing-library';
import type { JSX } from 'solid-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cssHeightPx } from '../boxSizing.js';
import { TilingWorkspace, type TilingWorkspaceProps } from '../TilingWorkspace.js';
import type { TileNode } from '../tileTree.js';
import { GAP, HEIGHT, MIN, mockWorkspaceViewport, t } from './tilingWorkspaceFixture.js';

mockWorkspaceViewport();
afterEach(() => vi.unstubAllGlobals());

const stack: TileNode = { kind: 'split', dir: 'column', sizes: [1, 1], children: [t('a'), t('b')] };
/** The tiles' minimum height: two stacked minimums and the gap between them. */
const MINIMUM_PX = 2 * MIN + GAP;
const BORDER_TOP = 3;
const BORDER_BOTTOM = 4;
const PADDING_TOP = 5;
const PADDING_BOTTOM = 6;
type BoxSizing = 'border-box' | 'content-box';
const edges = (boxSizing: BoxSizing): JSX.CSSProperties => ({
  'box-sizing': boxSizing,
  'border-top-style': 'solid', 'border-bottom-style': 'solid',
  'border-top-width': `${BORDER_TOP}px`, 'border-bottom-width': `${BORDER_BOTTOM}px`,
  'padding-top': `${PADDING_TOP}px`, 'padding-bottom': `${PADDING_BOTTOM}px`,
});
/** Each box-sizing, and what its CSS height adds to the padding box tiles lay out in. */
const BOXES = [
  ['border-box', BORDER_TOP + BORDER_BOTTOM],
  ['content-box', -(PADDING_TOP + PADDING_BOTTOM)],
] as const;

function workspace(boxSizing: BoxSizing,props: Partial<TilingWorkspaceProps>): HTMLElement {
  const { container } = render(() => (
    <TilingWorkspace layout={stack} onLayoutChange={() => {}} gapPx={GAP} minSize={() => ({ width: MIN, height: MIN })}
      style={edges(boxSizing)} {...props}>
      {(tile) => <div>{tile.id}</div>}
    </TilingWorkspace>
  ));
  return container.firstElementChild as HTMLElement;
}

describe('TilingWorkspace emitted heights size its padding box, whatever its box-sizing, border and padding', () => {
  it.each(BOXES)('growHeight min-height under %s', (boxSizing, offset) => {
    expect(workspace(boxSizing, { growHeight: true }).style.minHeight).toBe(`${MINIMUM_PX + offset}px`);
  });

  it.each(BOXES)('push mode’s default min-height under %s', (boxSizing, offset) => {
    expect(workspace(boxSizing, { verticalResize: 'push' }).style.getPropertyValue('--twm-min-height')).toBe(`${MINIMUM_PX + offset}px`);
  });

  it.each(BOXES)('push mode’s set height under %s', (boxSizing, offset) => {
    expect(workspace(boxSizing, { verticalResize: 'push', heightPx: HEIGHT }).style.height).toBe(`${HEIGHT + offset}px`);
  });

  it('re-measures its edges on a resize, observing both boxes a ResizeObserver can watch', () => {
    const observed: { box: string | undefined; fire: () => void }[] = [];
    vi.stubGlobal('ResizeObserver', class {
      readonly callback: ResizeObserverCallback;
      constructor(callback: ResizeObserverCallback) { this.callback = callback; }
      observe(_target: Element, options?: ResizeObserverOptions) {
        observed.push({ box: options?.box, fire: () => this.callback([], this as unknown as ResizeObserver) });
      }
      unobserve() {}
      disconnect() {}
    });
    const el = workspace('border-box', { growHeight: true });
    expect(observed.map((entry) => entry.box).sort()).toEqual(['border-box', 'content-box']);
    // A thicker top border shrinks a border-box host's content box.
    el.style.borderTopWidth = `${2 * BORDER_TOP}px`;
    observed.find((entry) => entry.box === 'content-box')?.fire();
    expect(el.style.minHeight).toBe(`${MINIMUM_PX + 2 * BORDER_TOP + BORDER_BOTTOM}px`);
  });

  it('never emits a negative height when the padding exceeds the padding box', () => {
    expect(cssHeightPx(PADDING_TOP, -(PADDING_TOP + PADDING_BOTTOM))).toBe('0px');
  });
});
