import { createSignal, type JSX } from 'solid-js';
import { KvTooltip } from '@cujuju/solidjs-kv-tooltip';
import AnchoredPopover from '@cujuju/solidjs-anchored-popover';
import { Card } from '../ui';

/**
 * TOP LAYER — the case a tooltip must win. A Portal-rendered panel cannot reach the top layer
 * at ANY z-index, so a tooltip inside an open popover renders underneath it.
 */
export function TopLayerCase(): JSX.Element {
  const [open, setOpen] = createSignal(false);
  const [anchor, setAnchor] = createSignal<HTMLElement | null>(null);
  return (
    <Card cap="Tooltip over an open popover (top layer)">
      <button
        ref={(el) => setAnchor(el)}
        data-testid="tl-open"
        onClick={() => setOpen((o) => !o)}
        style={{ padding: '6px 10px' }}
      >
        {open() ? 'Close menu' : 'Open menu'}
      </button>
      <AnchoredPopover open={open} anchor={anchor} onDismiss={() => setOpen(false)} placement="below-start">
        <div
          data-testid="tl-popover"
          style={{
            width: '280px',
            height: '160px',
            background: 'rgb(0, 0, 255)',
            padding: '10px',
            color: 'white',
            'font-size': '12px',
          }}
        >
          <span>popover body (blue)</span>
          {/* INTERACTIVE variant: `pointer-events: auto`, so this one must also
              win HIT-TESTING inside the top layer, not merely paint above. */}
          <div style={{ 'margin-top': '40px' }}>
            <KvTooltip
              entries={{}}
              interactive
              extraContent={
                <div data-testid="tl-tip-body-i" style={{ background: 'rgb(200, 0, 200)', padding: '10px' }}>
                  interactive tooltip (magenta)
                </div>
              }
              // Far enough ABOVE the trigger that the panel lands on the popover body without
              // covering the trigger: an interactive panel would intercept the hover that
              // opened it.
              mouseOffsetY={-70}
              mouseOffsetX={0}
            >
              <span data-testid="tl-trigger-i" style={{ background: 'rgb(255,255,255)', color: 'black', padding: '2px 6px' }}>
                hover me (interactive)
              </span>
            </KvTooltip>
          </div>
          <div style={{ 'margin-top': '40px' }}>
            <KvTooltip
              entries={{}}
              extraContent={
                <div data-testid="tl-tip-body" style={{ background: 'rgb(0, 200, 0)', padding: '10px' }}>
                  tooltip panel (green)
                </div>
              }
              // Straight up from the trigger, so the panel lands ON the popover
              // body above it rather than below the popover's bottom edge.
              mouseOffsetY={-90}
              mouseOffsetX={0}
            >
              <span data-testid="tl-trigger" style={{ background: 'rgb(255,255,255)', color: 'black', padding: '2px 6px' }}>
                hover me
              </span>
            </KvTooltip>
          </div>
        </div>
      </AnchoredPopover>
    </Card>
  );
}

/**
 * Hide-debounce far longer than any assertion window in `e2e/topLayer.spec.ts`: with a 5s
 * debounce, a panel that vanishes within 2s cannot have been our timer.
 */
const PLATFORM_CASE_HIDE_DELAY_MS = 5000;

/**
 * The panel sits BELOW the trigger row so the path between triggers never crosses an open
 * panel — these are `interactive`, so a panel on that path would swallow the hover.
 */
const PLATFORM_CASE_PANEL_OFFSET_Y = 50;

/**
 * PLATFORM DISMISSAL — what `popover="hint"` buys (0.7.0): one hint at a time, an `auto`
 * popover closing a visible tooltip, and a tooltip never deferring to another tooltip.
 */
export function PlatformDismissalCase(): JSX.Element {
  let autoPopover: HTMLDivElement | undefined;
  const tipBody = (testid: string, label: string): JSX.Element => (
    <div data-testid={testid} style={{ background: 'rgb(0, 200, 0)', padding: '8px' }}>
      {label}
    </div>
  );
  return (
    <Card cap="platform dismissal (hint): one-at-a-time, yield to auto, tooltip-excluded suppression">
      <div class="row" style={{ gap: '48px', 'align-items': 'center' }}>
        <KvTooltip
          entries={{}}
          interactive
          hideDelayMs={PLATFORM_CASE_HIDE_DELAY_MS}
          mouseOffsetX={0}
          mouseOffsetY={PLATFORM_CASE_PANEL_OFFSET_Y}
          extraContent={tipBody('pd-tip-a', 'tooltip A')}
        >
          <span data-testid="pd-trigger-a" class="strike" style={{ 'margin-left': '0' }}>
            trigger A
          </span>
        </KvTooltip>
        <KvTooltip
          entries={{}}
          interactive
          hideDelayMs={PLATFORM_CASE_HIDE_DELAY_MS}
          mouseOffsetX={0}
          mouseOffsetY={PLATFORM_CASE_PANEL_OFFSET_Y}
          extraContent={tipBody('pd-tip-b', 'tooltip B')}
        >
          <span data-testid="pd-trigger-b" class="strike" style={{ 'margin-left': '0' }}>
            trigger B
          </span>
        </KvTooltip>
        {/* The one that opts into deference. It must still show while another
            TOOLTIP is up, and must still refuse while a real popover is up. */}
        <KvTooltip
          entries={{}}
          interactive
          suppressWhileTopLayerOpen
          hideDelayMs={PLATFORM_CASE_HIDE_DELAY_MS}
          mouseOffsetX={0}
          mouseOffsetY={PLATFORM_CASE_PANEL_OFFSET_Y}
          extraContent={tipBody('pd-tip-s', 'tooltip S (suppressWhileTopLayerOpen)')}
        >
          <span data-testid="pd-trigger-s" class="strike" style={{ 'margin-left': '0' }}>
            trigger S
          </span>
        </KvTooltip>
        <button
          class="demo-btn"
          data-testid="pd-auto-open"
          onClick={() => autoPopover?.showPopover()}
        >
          open an auto popover
        </button>
      </div>
      {/* Pinned to the top-right corner rather than the UA's centred default: centred, it
          would cover the triggers above and make them unhoverable — which T8's suppression
          half needs. */}
      <div
        ref={autoPopover}
        id="pd-auto"
        data-testid="pd-auto"
        popover="auto"
        style={{
          inset: 'auto',
          top: '8px',
          right: '8px',
          background: 'rgb(0, 0, 255)',
          color: 'white',
          padding: '10px',
          'font-size': '12px',
        }}
      >
        auto popover (blue)
      </div>
    </Card>
  );
}
