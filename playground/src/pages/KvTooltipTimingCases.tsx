import { createSignal, createMemo, onCleanup, For, type JSX } from 'solid-js';
import { KvTooltip, KvTooltipPanel } from '@cujuju/solidjs-kv-tooltip';
import { Card, ScrollBox } from '../ui';
import { QUOTE } from './kvTooltipDemoQuotes.js';

export function KvTooltipTimingCases(): JSX.Element {
  // Controlled mode: the caller owns visibility + coordinates. Useful when the trigger is not
  // a simple hover target (a virtualised table row, a canvas hit-test).
  const [at, setAt] = createSignal<{ x: number; y: number } | null>(null);

  /** A quote that ticks 10x/s — the exact source shape `freezeOnShow` exists for. */
  const [tick, setTick] = createSignal(0);
  const timer = setInterval(() => setTick((n) => n + 1), 100);
  onCleanup(() => clearInterval(timer));
  const ticking = createMemo(() => ({
    ...QUOTE,
    Last: (412.2 + (tick() % 20) / 100).toFixed(2),
    Tick: String(tick()),
  }));

  return (
    <>
      <h2>Delay, freeze, dismissal <small>(0.2.0)</small></h2>
      <div class="row">
        <Card cap="showDelayMs — sweep across the row; nothing flashes">
          {/* Labels are unique across the whole page on purpose — a duplicate
              symbol makes a "hover the first match" check silently target the
              wrong card. */}
          <For each={['SW-1', 'SW-2', 'SW-3', 'SW-4', 'SW-5']}>
            {(sym) => (
              <KvTooltip entries={QUOTE} showDelayMs={350}>
                <span class="strike">{sym}</span>
              </KvTooltip>
            )}
          </For>
          <p class="note">
            Pass the cursor straight through and no panel appears. Rest on one for 350ms and it
            does. Compare with the un-delayed row above, which flashes five panels.
          </p>
        </Card>

        <Card cap="freezeOnShow — the Last value ticks 10x/s">
          <KvTooltip entries={ticking()} freezeOnShow>
            <span class="strike" style={{ 'margin-left': '0' }}>
              FROZEN
            </span>
          </KvTooltip>
          <KvTooltip entries={ticking()}>
            <span class="strike">LIVE</span>
          </KvTooltip>
          <p class="note">
            FROZEN captures the quote at hover and holds it — no re-measure, no twitch. LIVE is
            the 0.1.0 behaviour: the panel re-measures and repositions on every tick.
          </p>
        </Card>

        <Card cap="hideOnScroll — inside a real scroll container">
          <ScrollBox fill={14}>
            <KvTooltip entries={QUOTE} hideOnScroll>
              <span class="strike" style={{ 'margin-left': '0' }}>
                ROW-1
              </span>
            </KvTooltip>
            <KvTooltip entries={QUOTE}>
              <span class="strike">ROW-2 (stays)</span>
            </KvTooltip>
          </ScrollBox>
          <p class="note">
            Open ROW-1's tooltip and scroll: it dismisses. ROW-2's is stranded mid-air over
            unrelated rows — the 0.1.0 behaviour.
          </p>
        </Card>
      </div>

      <h2>
        Controlled panel <small>(caller owns x/y + visibility)</small>
      </h2>
      <p class="note">
        There is no DOM element under the cursor to attach a hover to — the "rows" are painted
        pixels. So the caller hit-tests, and drives the panel directly. This is the shape a canvas
        chart or a virtualised table needs; <code>role="status"</code> because the content changes
        under a stationary cursor.
      </p>
      <div class="row">
        <Card cap="move the cursor over the canvas">
          <div
            class="canvas"
            onMouseMove={(e) => setAt({ x: e.clientX, y: e.clientY })}
            onMouseLeave={() => setAt(null)}
          >
            hit-test surface — no hover wrapper, no DOM trigger
          </div>
          {at() && (
            <KvTooltipPanel
              entries={{ ...QUOTE, X: String(Math.round(at()!.x)), Y: String(Math.round(at()!.y)) }}
              x={at()!.x}
              y={at()!.y}
              role="status"
              minWidth={160}
            />
          )}
        </Card>
      </div>
    </>
  );
}
