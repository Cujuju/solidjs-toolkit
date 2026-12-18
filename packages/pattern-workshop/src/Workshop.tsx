import { required } from './_internal/required.js';
import { regexLiteral } from './_internal/regexLiteral.js';
import { Preview, type PatternHost } from './Preview.js';
import { For, Match, Show, Switch } from 'solid-js';
import { createWorkshopDraft } from './draft.js';
import { guidedSource } from './engine/guidedPattern.js';
import type { TextMatch } from './engine/keywordPattern.js';
import { copyText, errorText } from './_internal/dom.js';
import { Icon, type IconName } from './Icon.js';
import { BlockPanel } from './BlockPanel.js';
import { CapturePanel, Connections, FilterPanel, MessagePanel } from './Panels.js';
import { Button, Check } from './controls.js';
import { detect, makeChoice, spans, splitWords } from './engine/editing.js';
import { templates, type Panel } from './engine/examples.js';
import { Flow, tone } from './Flow.js';
import { Manual } from './Manual.js';
import { Tests } from './Tests.js';

const tabs: [Panel, string, IconName][] = [
  ['block', 'Block', 'apps'],
  ['links', 'Connections', 'link'],
  ['message', 'Message', 'conversation'],
  ['captures', 'Captures', 'tag'],
  ['filters', 'Filters', 'filter'],
];

export interface PatternWorkshopProps extends PatternHost {
  /** Initial draft. Mount a new workshop to start a new session. */
  value: TextMatch;
  manual?: boolean;
  onCancel: () => void;
  onApply: (value: TextMatch) => void;
}

function isManual(value: TextMatch) {
  if (value.workshop) return !!value.workshop.manual;
  return !!value.spec || !!regexLiteral(value.pattern);
}

export function PatternWorkshop(p: PatternWorkshopProps) {
  const {
    draft, history, panel, setPanel, hover, point, selection, setSelection, full, setFull,
    notice, setNotice, s, index, examples, result, save, change, select, patch, replace,
    move, setMode, load, update, reset, undo,
  } = createWorkshopDraft(p.value, p.manual ?? isManual(p.value));
  let input!: HTMLTextAreaElement;
  let body!: HTMLDivElement;
  const highlighted = () => spans(s().parts)[hover()];
  const readSelection = () => setSelection([input.selectionStart, input.selectionEnd]);
  const make = () => {
    const range = makeChoice(s().parts, ...selection());
    if (!range) return;
    replace(range.parts, range.selected);
    queueMicrotask(() => {
      const field = body.querySelector<HTMLInputElement>('[aria-label="Add word or phrase"]');
      field?.focus({ preventScroll: true });
      field?.scrollIntoView?.({ block: 'nearest' });
    });
  };
  const auto = () => {
    const found = detect(s().parts);
    if (found.selected < 0) setNotice('No new patterns detected. Highlight a phrase to make a block.');
    else replace(found.parts, found.selected);
  };
  const copy = async () => {
    try {
      const re = result().re;
      if (!re) return;
      await copyText(re.toString());
      setNotice('Regex copied.');
    } catch (e) {
      setNotice(errorText(e));
    }
  };
  const blocked = () => !!p.meaningBlocked && s().filter === 'meaning';
  const preview = () =>
    examples()
      .map(([t]) => result().prepared?.check(t).alert)
      .find(Boolean);
  const count = (tab: Panel) =>
    ({
      block: 0,
      links: s().parts.filter((b) => b.link).length,
      message: [s().whole, s().scope !== 'any', s().other, s().require, s().exclude].filter(Boolean).length,
      captures: s().parts.filter((b) => b.cap || b.anon).length,
      filters: Number(s().filter !== 'off'),
    })[tab];
  return (
    <div ref={body} class="pw-workshop">
      <div class="pw-heading">
        Build a pattern
        <Button plain label="Close" icon="close" onClick={p.onCancel} />
      </div>
      <div class="pw-content">
        <div class="pw-editor">
          <div class="pw-between">
            <div class="pw-modes" role="group" aria-label="Pattern editor">
              <button type="button" aria-pressed={!s().manual} onClick={() => setMode('guided')}>Guided</button>
              <button type="button" aria-pressed={!!s().manual} onClick={() => setMode('manual')}>Edit regex</button>
            </div>
            <div class="pw-row">
              <Button plain icon="undo" disabled={!history().length} onClick={undo}>
                Undo
              </Button>
              <Button plain icon="refresh" onClick={reset}>
                Reset
              </Button>
            </div>
          </div>
          <Show
            when={!s().manual}
            fallback={
              <Manual
                value={required(s().manual)}
                change={(manual) => change({ manual })}
                hasGuided={!!s().parts.length}
                reload={() => {
                  try {
                    change({ manual: { body: guidedSource(s()), flags: s().flags } });
                  } catch (e) {
                    setNotice(errorText(e));
                  }
                }}
              />
            }
          >
            <div class="pw-presets">
              Try{' '}
              <For each={templates}>
                {(title, i) => (
                  <Button plain active={draft().demo === i()} onClick={() => load(i())}>
                    {title}
                  </Button>
                )}
              </For>
            </div>
            <div class="pw-entry">
              <Icon name="conversation" />
              <div class="pw-source">
                <Show when={highlighted()}>
                  {(span) => (
                    <div class="pw-mirror" aria-hidden="true">
                      {draft().message.slice(0, span().a)}
                      <mark data-tone={tone(span().p, span().i)}>{span().p.text}</mark>
                      {draft().message.slice(span().b)}
                    </div>
                  )}
                </Show>
                <textarea
                  ref={input}
                  rows={1}
                  aria-label="Example message"
                  placeholder="Paste a message here"
                  value={draft().message}
                  onInput={() => update(input.value)}
                  onSelect={readSelection}
                  onMouseUp={readSelection}
                  onKeyUp={readSelection}
                />
              </div>
              <Button
                icon="plus"
                disabled={
                  !draft()
                    .message.slice(...selection())
                    .trim()
                }
                onClick={make}
              >
                Make block
              </Button>
            </div>
            <div class="pw-between">
              <span>Highlight a word or phrase above, then choose Make block.</span>
              <div class="pw-row">
                <Button plain disabled={!s().parts.length} onClick={() => replace(splitWords(s().parts), 0)}>
                  Split words
                </Button>
                <Button plain icon="star" disabled={!s().parts.length} onClick={auto}>
                  Auto-detect
                </Button>
              </div>
            </div>
          </Show>
          <Show when={s().parts.length || s().manual}>
            <div class="pw-canvas">
              <Show when={!s().manual}>
                <Flow
                  s={s()}
                  index={index()}
                  hover={hover()}
                  point={point}
                  select={(i, link) => {
                    select(i);
                    setPanel(link ? 'links' : 'block');
                  }}
                  move={move}
                />
              </Show>
              <div class="pw-between">
                <span>{s().manual ? 'JavaScript regex. Guided edits stay separate.' : 'Click a link to set spacing or order.'}</span>
                <div class="pw-row">
                  <Button plain onClick={() => setFull(!full())}>
                    {full() ? 'Hide' : 'Full'} regex
                  </Button>
                  <Button plain icon="copy" disabled={!result().re} onClick={() => void copy()}>
                    Copy regex
                  </Button>
                </div>
              </div>
              <Show when={full()}>
                <code class="pw-code">{result().re?.toString()}</code>
              </Show>
            </div>
          </Show>
        </div>
        <Show when={s().parts.length || s().manual}>
          <div class="pw-tabs">
            <For each={tabs.filter(([t]) => !s().manual || ['captures', 'filters'].includes(t))}>
              {([t, title, icon]) => (
                <Button plain active={panel() === t} icon={icon} onClick={() => setPanel(t)}>
                  {title}
                  {count(t) ? ' · ' + count(t) : ''}
                </Button>
              )}
            </For>
          </div>
          <div class="pw-inspector">
            <Switch>
              <Match when={panel() === 'block' && !s().manual}>
                <Show keyed when={index() + 1}>
                  {(_key) => (
                    <BlockPanel parts={s().parts} index={index()} patch={patch} replace={replace} move={(to) => move(index(), to)} />
                  )}
                </Show>
              </Match>
              <Match when={panel() === 'links'}>
                <Connections s={s()} index={index()} select={select} patch={patch} replace={replace} change={change} />
              </Match>
              <Match when={panel() === 'message'}>
                <MessagePanel s={s()} change={change} />
              </Match>
              <Match when={panel() === 'captures'}>
                <CapturePanel s={s()} change={change} index={index()} select={select} patch={patch} re={result().re} preview={preview()} />
              </Match>
              <Match when={panel() === 'filters'}>
                <FilterPanel meaningHint={p.meaningHint} s={s()} change={change} re={result().re} />
              </Match>
            </Switch>
            <Show when={result().error}>
              <div class="pw-error" role="alert">
                {result().error}
              </div>
            </Show>
          </div>
        </Show>
        <div class="pw-checks">
          <Show when={blocked()}>
            <span class="pw-error" role="alert">
              {p.meaningBlocked}
            </span>
          </Show>
          <Show when={notice()}>
            <output class="pw-notice">{notice()}</output>
          </Show>
          <Tests
            s={s()}
            pattern={result().prepared}
            examples={examples()}
            set={(examples) => save({ ...draft(), examples, customExamples: true })}
          />
          <Preview component={p.preview} value={result().value} prepared={result().prepared} />
        </div>
      </div>
      <div class="pw-footer">
        <Show when={!s().manual}>
          <Check label="Match case" value={!s().flags.includes('i')} change={(v) => change({ flags: v ? 'u' : 'iu' })} />
        </Show>
        <div class="pw-row">
          <Button plain onClick={p.onCancel}>
            Cancel
          </Button>
          <button
            type="button"
            class="pw-primary"
            disabled={blocked() || !result().value}
            onClick={() => {
              const value = result().value;
              if (value && !blocked()) p.onApply(value);
            }}
          >
            Use pattern <Icon name="check" />
          </button>
        </div>
      </div>
    </div>
  );
}
