/**
 * Tiles lay out in the workspace's padding box (`clientHeight`; tiles are absolute), while CSS `height` and
 * `min-height` size the box that `box-sizing` names. These convert between the two on the block axis.
 */

const px = (value: string) => Number.parseFloat(value) || 0;

/** Block-axis borders and padding of `el`, and whether its CSS heights size the border box. */
export function blockEdges(el: Element) {
  const style = getComputedStyle(el);
  return {
    borderTop: px(style.borderTopWidth), borderBottom: px(style.borderBottomWidth),
    paddingTop: px(style.paddingTop), paddingBottom: px(style.paddingBottom),
    borderBox: style.boxSizing === 'border-box',
  };
}

/** What a CSS height adds to the padding-box height it yields: the borders under border-box, less the padding otherwise. */
export function sizingOffsetPx(el: Element): number {
  const edges = blockEdges(el);
  return edges.borderBox ? edges.borderTop + edges.borderBottom : -(edges.paddingTop + edges.paddingBottom);
}

/** The CSS height that gives a padding box of `paddingBoxPx`; never negative, which CSS would reject. */
export function cssHeightPx(paddingBoxPx: number, offsetPx: number): string {
  return `${Math.max(0, paddingBoxPx + offsetPx)}px`;
}
