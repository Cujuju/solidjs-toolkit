import { For, Show, createEffect, createSignal, type JSX } from 'solid-js';
import {
  AccordionGroup,
  AccordionLeaf,
  AccordionPanel,
  Breadcrumb,
  type AccordionGroupApi,
} from '@cujuju/solidjs-accordion-dock';
import { Card, type EventLogApi } from '../ui';

/** Fake tree for the Miller-column demo. */
const FOLDERS = [
  { name: 'components', files: ['AppShell.tsx', 'Panel.tsx', 'Rail.tsx'] },
  { name: 'hooks', files: ['useDock.ts', 'useResize.ts'] },
  { name: 'utils', files: ['format.ts', 'clamp.ts', 'ids.ts', 'dates.ts'] },
];

/**
 * Symbols per file, for the CHAINED-leaf demo. Deliberately not every file: a chain that always
 * continues never shows where it ENDS.
 */
const SYMBOLS: Record<string, string[]> = {
  'AppShell.tsx': ['<AppShell>', 'useShellLayout', 'SHELL_MIN_WIDTH'],
  'Panel.tsx': ['<Panel>', '<PanelHeader>'],
  'useDock.ts': ['useDock', 'DockState'],
  'format.ts': ['formatPrice', 'formatQty'],
};

const symbolsFor = (file: string | null): string[] =>
  file === null ? [] : (SYMBOLS[file] ?? []);

/** Selectable row list — the "folder contents" of a Miller column. */
function PickList(props: {
  items: string[];
  selected: string | null;
  onPick: (name: string) => void;
}): JSX.Element {
  return (
    <div style={{ display: 'flex', 'flex-direction': 'column', gap: '1px' }}>
      <For each={props.items}>
        {(name) => (
          <button
            class="demo-btn"
            data-active={props.selected === name ? '' : undefined}
            style={{ 'text-align': 'left', 'justify-content': 'flex-start' }}
            onClick={() => props.onPick(name)}
          >
            {name}
          </button>
        )}
      </For>
    </div>
  );
}

export function AccordionDockMillerColumns({ log }: { log: EventLogApi }): JSX.Element {
  const [folder, setFolder] = createSignal<string | null>(null);
  const [file, setFile] = createSignal<string | null>(null);
  const [symbol, setSymbol] = createSignal<string | null>(null);
  const files = (): string[] => FOLDERS.find((f) => f.name === folder())?.files ?? [];

  /**
   * A SIGNAL, not a `let`: the breadcrumb renders from this group's API, and a plain variable
   * assigned in `apiRef` would never notify the JSX.
   */
  const [millerApi, setMillerApi] = createSignal<AccordionGroupApi>();

  /** The files column has no leaf-style controlled `open`, so the selection drives it
   *  through the group API — this is the wiring a real Miller browser owns. */
  createEffect(() => {
    millerApi()?.setOpen('mc-files', folder() !== null);
  });

  /**
   * Truncating the path closes columns; the signal-owned ones must be cleared here, since
   * `<AccordionLeaf>` is controlled and the breadcrumb cannot close a leaf behind the
   * consumer's back.
   */
  const truncateMiller = (closedIds: readonly string[]): void => {
    if (closedIds.includes('mc-symbol')) setSymbol(null);
    if (closedIds.includes('mc-detail')) {
      setFile(null);
      setSymbol(null);
    }
    if (closedIds.includes('mc-files')) {
      setFolder(null);
      setFile(null);
      setSymbol(null);
    }
  };

  return (
    <>
      <h2>Miller columns — folders, then a headless leaf</h2>
      <p class="note">
        The dock used as a <b>browser</b>: pick a row in one column and the next column
        opens to its side; pick a FILE at the end and an <code>&lt;AccordionLeaf&gt;</code>
        opens — a terminal detail pane with no rail button, not reorderable, and exempt
        from the accordion's auto-collapse (it is the result of the selection, so
        collapsing it on the next click would destroy what the click produced). It still
        resizes and persists its width like any column.
      </p>
      <p class="note">
        A leaf is terminal, but terminal is not the same as LAST: give one a
        <code> parentId</code> and it becomes a link in a <b>chain</b> — file → symbol —
        while keeping everything that makes it a leaf. The dependency runs one way, so a
        child is open only when its parent is: close the file and the symbol pane goes
        with it, because a "references" column describing a file that is no longer open
        is the UI asserting something false.
      </p>
      <div class="row">
        <Card cap="click a folder → a file → a symbol → the chained leaves" wide>
          <div style={{ width: '100%' }}>
            {/* Above the group, not inside it: in `horizontal` orientation anything inside IS a
                column. The <Show> is load-bearing — `apiRef` fires after this sibling, and
                <Breadcrumb> throws on an unreachable group. */}
            <Show when={millerApi()}>
              {(api) => <Breadcrumb group={api()} onTruncate={truncateMiller} />}
            </Show>
            <AccordionGroup
              orientation="horizontal"
              mode="natural"
              policy="multi"
              height="330px"
              reorderable={false}
              apiRef={setMillerApi}
              ariaLabel="Miller column browser"
              onChange={(id, open) => log.log(open ? 'open' : 'close', `miller:${id}`)}
            >
              <AccordionPanel id="mc-root" title="src" icon="📁" count={FOLDERS.length} defaultOpen>
                <PickList
                  items={FOLDERS.map((f) => f.name)}
                  selected={folder()}
                  onPick={(name) => {
                    setFolder(name);
                    setFile(null);
                  }}
                />
              </AccordionPanel>

              <AccordionPanel
                id="mc-files"
                title={folder() ?? 'files'}
                icon="📁"
                count={files().length}
                accent="#f59e0b"
              >
                <PickList
                  items={files()}
                  selected={file()}
                  onPick={(name) => {
                    setFile(name);
                    setSymbol(null);
                  }}
                />
              </AccordionPanel>

              <AccordionLeaf
                id="mc-detail"
                open={file() !== null}
                title={file() ?? ''}
                icon="📄"
                accent="#10b981"
                defaultSize={260}
                onClose={() => {
                  setFile(null);
                  setSymbol(null);
                }}
              >
                <div class="readout" style={{ padding: '6px 8px', 'line-height': '1.7' }}>
                  <div><b>{file()}</b></div>
                  <div>path — src/{folder()}/{file()}</div>
                  <div>size — 4.2 kB</div>
                </div>
                <PickList items={symbolsFor(file())} selected={symbol()} onPick={setSymbol} />
              </AccordionLeaf>

              {/* The CHAINED leaf. `parentId` makes it a waypoint rather than a second terminal
                  pane: it orders the columns and makes the cascade structural. */}
              <AccordionLeaf
                id="mc-symbol"
                parentId="mc-detail"
                open={symbol() !== null}
                title={symbol() ?? ''}
                icon="🔗"
                accent="#a78bfa"
                defaultSize={220}
                onClose={() => setSymbol(null)}
              >
                <div class="readout" style={{ padding: '6px 8px', 'line-height': '1.7' }}>
                  <div><b>{symbol()}</b></div>
                  <div>declared in — {file()}</div>
                  <div>references — 3</div>
                  <div>this pane is a CHAINED leaf: parentId="mc-detail"</div>
                </div>
              </AccordionLeaf>
            </AccordionGroup>
            <p class="note">
              Selecting a folder opens the files column; a file opens the detail leaf; a
              symbol inside it opens a second leaf beside the first. Close the detail leaf
              and the symbol leaf goes with it — you never have to close the chain by
              hand. (Only some files carry symbols, so the chain also visibly ENDS.)
            </p>
            <p class="note">
              <b>Breadcrumb</b> — the bar above is the same open sequence read as a path.
              Click a crumb to <b>truncate</b> the chain: every column after it closes.
              The current location is plain text, not a button, because there is nothing
              after it to truncate. A long path collapses its middle into a
              <code> ⋯</code> you can click to expand rather than wrapping or scrolling,
              since a bar that wraps changes the height of the chrome around it.
            </p>
          </div>
        </Card>
      </div>

      <p class="note">
        The breadcrumb's rendering is yours: <code>renderCrumb</code> supplies each
        crumb's content and <code>separator</code> replaces the divider. The wrapper —
        the tab stop, <code>aria-current</code>, the click-to-truncate, the arrow-key
        handler — stays with the component, so a custom look cannot cost the keyboard
        story. Both bars below are bound to the SAME group as the browser above, so they
        track it live.
      </p>
      <div class="row">
        <Card cap="renderCrumb + separator — same path, different clothes" wide>
          <div style={{ width: '100%' }}>
            {/* Same deferral as the bar above — see the note there. */}
            <Show when={millerApi()}>
              {(api) => (
                <Breadcrumb
                  group={api()}
                  onTruncate={truncateMiller}
                  ariaLabel="Breadcrumb with custom crumbs"
                  /* Inline expressions, not stored nodes: Solid wraps a prop expression in a
                                       getter, so each separator slot gets its own node. */
                  separator={<span style={{ opacity: 0.4 }}>/</span>}
                  renderCrumb={(crumb) => (
                    <span style={{ display: 'inline-flex', gap: '4px', 'align-items': 'center' }}>
                      <span aria-hidden="true">{crumb.isLeaf ? '📄' : '📁'}</span>
                      <span>{crumb.label}</span>
                    </span>
                  )}
                />
              )}
            </Show>
            <p class="note">
              Pick a folder and a file above, then compare this bar with the default one.
              Same path, same truncation, same keyboard behaviour — only the content of
              each crumb and the divider differ. With nothing open both bars render
              nothing at all rather than an empty strip.
            </p>
          </div>
        </Card>
      </div>
    </>
  );
}
