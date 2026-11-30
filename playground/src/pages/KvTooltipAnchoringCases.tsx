import { createSignal, Show, type JSX } from 'solid-js';
import { KvTooltip, KvTooltipPanel } from '@cujuju/solidjs-kv-tooltip';
import { Code, Card, EdgeRight } from '../ui';
import { QUOTE, LONG } from './kvTooltipDemoQuotes.js';

export function KvTooltipAnchoringCases(): JSX.Element {
  const [portalBox, setPortalBox] = createSignal<HTMLElement>();
  const [pinned, setPinned] = createSignal(false);
  let pinButton: HTMLButtonElement | undefined;

  // ── 0.2.0 demos ───────────────────────────────────────────────────────────
  // Anchors are read through accessors, not captured once, so the rect stays
  // honest across resize and scroll.
  let anchorFieldA: HTMLDivElement | undefined;
  let anchorGapEl: HTMLDivElement | undefined;
  let anchorFieldB: HTMLDivElement | undefined;
  let anchorFieldC: HTMLDivElement | undefined;
  let fakeMenu: HTMLDivElement | undefined;

  /** The native popover is positioned under the field it belongs to, like a real select menu. */
  const [menuAt, setMenuAt] = createSignal({ top: 0, left: 0 });
  const menuTop = (): number => menuAt().top;
  const menuLeft = (): number => menuAt().left;
  const positionMenu = (): void => {
    const r = anchorFieldA?.getBoundingClientRect();
    if (r) setMenuAt({ top: r.bottom + 4, left: r.left });
  };

  return (
    <>
      <h2>Accessibility, wrapper, panel hooks</h2>
      <Code cap="more props">{`
<KvTooltip entries={quote} ariaLabel="Quote" description="Bid 412.18, ask 412.20">…</KvTooltip>
<KvTooltip entries={quote} describeTrigger={false}>…</KvTooltip>  // mouse-only, no aria-describedby
<KvTooltip entries={quote} focusable>…</KvTooltip>              // force tabindex=0 on the wrapper
<KvTooltip entries={quote} wrapperLayout="control">…</KvTooltip> // 'text' | 'control' | 'block' | 'contents'
<KvTooltip entries={quote} panelClass="my-panel" portalTarget={host} anchorGapPx={12}
  anchor={() => el.getBoundingClientRect()} placement="below-start">…</KvTooltip>
`}</Code>
      <div class="row">
        <Card cap="ariaLabel + description · describeTrigger={false} · focusable (Tab to it)">
          <KvTooltip entries={QUOTE} ariaLabel="Quote" description="Bid 412.18, ask 412.20">
            <span class="strike">described</span>
          </KvTooltip>
          <KvTooltip entries={QUOTE} describeTrigger={false}>
            <span class="strike">mouse-only</span>
          </KvTooltip>
          <KvTooltip entries={QUOTE} focusable>
            <span class="strike">focusable</span>
          </KvTooltip>
        </Card>
        <Card cap="wrapperLayout — text · control · block · contents">
          <div style={{ width: '90px' }}>
            <KvTooltip entries={QUOTE} wrapperLayout="text"><span>text: a label that ellipsises</span></KvTooltip>
          </div>
          <KvTooltip entries={QUOTE} wrapperLayout="control"><button class="demo-btn">control</button></KvTooltip>
          <div style={{ width: '90px', border: '1px dashed var(--line, #555)' }}>
            <KvTooltip entries={QUOTE} wrapperLayout="block"><span>block</span></KvTooltip>
          </div>
          <KvTooltip entries={QUOTE} wrapperLayout="contents"><button class="demo-btn">contents</button></KvTooltip>
        </Card>
        <Card cap="panelClass (dashed outline) · portalTarget (mounts in the box below) · anchorGapPx 12">
          <div ref={anchorGapEl} style={{ display: 'inline-block' }}>
            <KvTooltip
              entries={QUOTE}
              panelClass="demo-outlined"
              portalTarget={portalBox()}
              anchor={() => anchorGapEl?.getBoundingClientRect() ?? null}
              placement="below-start"
              anchorGapPx={12}
            >
              <span class="strike">hover</span>
            </KvTooltip>
          </div>
          <div ref={setPortalBox} data-portal-host class="readout">portal host</div>
        </Card>
        <Card cap="KvTooltipPanel: anchored, ariaLabel, panelClass, anchorGapPx, onPlatformDismiss (Escape)">
          <button ref={pinButton} class="demo-btn" onClick={() => setPinned((v) => !v)}>
            {pinned() ? 'unpin' : 'pin'} panel
          </button>
          <Show when={pinned()}>
            <KvTooltipPanel
              entries={QUOTE}
              x={0}
              y={0}
              anchor={() => pinButton?.getBoundingClientRect() ?? null}
              placement="below-start"
              anchorGapPx={10}
              ariaLabel="Pinned quote"
              panelClass="demo-outlined"
              portalTarget={portalBox()}
              onPlatformDismiss={() => setPinned(false)}
            />
          </Show>
          <span class="readout">pinned <b>{String(pinned())}</b></span>
        </Card>
      </div>

      <h2>Anchored placement <small>(0.2.0)</small></h2>
      <p class="note">
        The tooltip takes a SIDE OF THE TRIGGER'S RECT instead of following the cursor, so a
        menu can take the other side and neither covers the other. This is not a z-index
        problem: the anchored-popover menu paints in the browser TOP LAYER, which no
        stacking-context z-index can beat. Placement is the only fix.
      </p>
      <div class="row">
        <Card cap="tooltip ABOVE the field, menu BELOW it — hover, then click">
          <div ref={anchorFieldA} style={{ display: 'inline-block' }}>
            <KvTooltip
              entries={QUOTE}
              anchor={() => anchorFieldA?.getBoundingClientRect() ?? null}
              placement="above-start"
              hideOnPointerDown
              suppressWhileTopLayerOpen
            >
              <span class="strike" style={{ 'margin-left': '0' }}>
                SPY ▾
              </span>
            </KvTooltip>
          </div>
          <button
            class="demo-btn"
            onClick={() => {
              const el = fakeMenu;
              if (!el) return;
              if (el.matches(':popover-open')) {
                el.hidePopover();
              } else {
                positionMenu();
                el.showPopover();
              }
            }}
          >
            toggle the menu
          </button>
          {/* A real native popover — the actual top-layer surface the tooltip must dodge. */}
          <div
            ref={fakeMenu}
            popover="manual"
            style={{
              margin: '0',
              position: 'fixed',
              background: 'var(--panel, #1e293b)',
              border: '1px solid var(--border, #334155)',
              'border-radius': '5px',
              padding: '6px 10px',
              inset: 'auto',
              top: `${menuTop()}px`,
              left: `${menuLeft()}px`,
            }}
          >
            a native [popover] menu — top layer
          </div>
        </Card>

        <Card cap="near the TOP edge — above-start must flip BELOW, not slide onto the anchor">
          <div ref={anchorFieldB} style={{ display: 'inline-block' }}>
            <KvTooltip
              entries={QUOTE}
              anchor={() => anchorFieldB?.getBoundingClientRect() ?? null}
              placement="above-start"
            >
              <span class="strike" style={{ 'margin-left': '0' }}>
                TOP-EDGE
              </span>
            </KvTooltip>
          </div>
          <p class="note">
            Scroll this page so the trigger sits near the top of the window, then hover. The
            old clamp had no flip here — it slid the panel down onto its own anchor.
          </p>
        </Card>

        <Card cap="below-start at the RIGHT viewport edge — start-align switches to end-align" wide>
          <EdgeRight>
            <div ref={anchorFieldC} style={{ display: 'inline-block' }}>
              <KvTooltip
                entries={LONG}
                maxWidth={260}
                anchor={() => anchorFieldC?.getBoundingClientRect() ?? null}
                placement="below-start"
              >
                <span class="strike" style={{ 'margin-left': '0' }}>
                  RIGHT-EDGE
                </span>
              </KvTooltip>
            </div>
          </EdgeRight>
        </Card>
      </div>
    </>
  );
}
