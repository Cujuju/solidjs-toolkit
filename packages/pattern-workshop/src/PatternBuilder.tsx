import type { PatternHost } from './Preview.js';
import { prepareText, type PreparedText } from './engine.js';
import { For, Match, Show, Switch, batch, createMemo, createSignal, onMount, onCleanup } from 'solid-js';
import { Icon } from './Icon.js';
import { EMPTY_PATTERN_SPEC, buildPattern, specProblem, textPatternOrEmpty, type PatternSpec, type TextMatch } from './engine/keywordPattern.js';
import { errorText } from './_internal/dom.js';
import { regexLiteral } from './_internal/regexLiteral.js';
import { PatternWorkshop, type PatternWorkshopProps } from './Workshop.js';
import { PatternTester } from './PatternTester.js';
import { RemovableChip } from './TermChips.js';

export interface PatternBuilderProps extends PatternHost {
  value: TextMatch;
  onChange: (value: TextMatch) => void;
  /** False hides the inline Test it, for a host that tests the pattern alongside its other conditions. Default true. */
  tester?: boolean;
}

type Mode = 'keywords' | 'builder' | 'guided' | 'regex';
const splitKeywords = (text: string): string[] =>
  text
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

function EditorDialog(props: PatternWorkshopProps) {
  let dialog!: HTMLDialogElement;
  onMount(() => {
    dialog.showModal();
    onCleanup(() => dialog.close());
  });
  return (
    <dialog ref={dialog} class="pw-dialog" aria-label="Build a pattern" onCancel={props.onCancel}>
      <PatternWorkshop {...props} />
    </dialog>
  );
}

export function PatternBuilder(props: PatternBuilderProps) {
  // Recognize controlled input echoes by text, including hosts that clone the value.
  const [keywordDraft, setKeywordDraft] = createSignal<string>();
  const mode = (): Mode => {
    const { workshop, spec, pattern } = props.value;
    if (workshop) return workshop.manual ? 'regex' : 'guided';
    if (spec) return 'builder';
    return keywordDraft() === pattern || !regexLiteral(pattern) ? 'keywords' : 'regex';
  };
  const editKeywords = (pattern: string) => batch(() => {
    setKeywordDraft(pattern);
    props.onChange({ spec: null, pattern });
  });
  const [editing, setEditing] = createSignal<'guided' | 'regex' | null>(null);
  const drafts = new Map<Mode, TextMatch>();
  const spec = (): PatternSpec => props.value.spec ?? EMPTY_PATTERN_SPEC;
  const pattern = createMemo(() => textPatternOrEmpty(props.value));
  const compiled = createMemo((): { prepared?: PreparedText; error: string | null } => {
    if (mode() === 'builder') {
      const problem = specProblem(spec());
      if (problem) return { error: problem };
    }
    try {
      return { prepared: props.value.workshop || pattern().trim() ? prepareText(props.value) : undefined, error: null };
    } catch (err) {
      return { error: errorText(err) };
    }
  });

  /** Errors wait for input: an untouched builder or empty regex isn't a mistake yet. */
  const shownError = (): string | null => {
    const e = compiled().error;
    if (!e) return null;
    const started = mode() === 'builder' ? [...spec().anyOf, ...spec().allOf, ...spec().noneOf].length > 0 : props.value.pattern.trim() !== '';
    return started ? e : null;
  };

  const setSpec = (patch: Partial<PatternSpec>): void => {
    const next = { ...spec(), ...patch };
    props.onChange({ spec: next, pattern: specProblem(next) ? '' : buildPattern(next) });
  };
  const switchMode = (next: Mode) => {
    if (next === 'keywords' && !props.value.workshop && !props.value.spec) {
      setKeywordDraft(props.value.pattern);
      return;
    }
    drafts.set(mode(), props.value);
    if (next === 'guided' || next === 'regex') {
      setEditing(next);
      return;
    }
    if (next === mode()) return;
    const existing = drafts.get(next);
    if (existing) {
      props.onChange(existing);
      return;
    }
    if (next === 'keywords') editKeywords(spec().anyOf.join(', '));
    else setSpec({ anyOf: mode() === 'keywords' ? splitKeywords(props.value.pattern) : [] });
  };

  return (
    <div class="pw-builder">
      <div class="pw-builder-methods" role="group" aria-label="How to match text">
        <button type="button" aria-pressed={mode() === 'keywords'} onClick={() => switchMode('keywords')}>
          Keywords
        </button>
        <button type="button" aria-pressed={mode() === 'builder'} onClick={() => switchMode('builder')}>
          Word lists
        </button>
        <button type="button" aria-pressed={mode() === 'guided'} onClick={() => switchMode('guided')}>
          <Icon name="apps" />
          {mode() === 'guided' ? 'Edit blocks' : 'Build a pattern'}
        </button>
        <button type="button" aria-pressed={mode() === 'regex'} onClick={() => switchMode('regex')}>
          <Icon name="edit" />
          Edit regex
        </button>
      </div>
      <Show when={editing()}>
        {(editor) => (
          <EditorDialog
            preview={props.preview}
            meaningHint={props.meaningHint}
            meaningBlocked={props.meaningBlocked}
            value={drafts.get(editor()) ?? props.value}
            manual={editor() === 'regex'}
            onCancel={() => setEditing(null)}
            onApply={(v) => {
              drafts.delete('guided');
              drafts.delete('regex');
              props.onChange(v);
              setEditing(null);
            }}
          />
        )}
      </Show>
      <Switch>
        <Match when={mode() === 'keywords'}>
          <input
            class="pw-builder-input"
            type="text"
            aria-label="Keywords"
            placeholder="restock, group buy, gb"
            value={props.value.pattern}
            onInput={(e) => editKeywords(e.currentTarget.value)}
          />
          <p class="pw-hint">Comma-separated whole words, any case.</p>
        </Match>
        <Match when={mode() === 'builder'}>
          <TermList label="Contains any of" terms={spec().anyOf} onChange={(anyOf) => setSpec({ anyOf })} placeholder="gb, group buy" />
          <TermList label="…and all of" terms={spec().allOf} onChange={(allOf) => setSpec({ allOf })} placeholder="keyboard" />
          <TermList label="…and none of" terms={spec().noneOf} onChange={(noneOf) => setSpec({ noneOf })} placeholder="sold out, closed" />
          <label class="pw-check">
            <input type="checkbox" checked={spec().wholeWords} onChange={(e) => setSpec({ wholeWords: e.currentTarget.checked })} />
            Whole words only
          </label>
          <label class="pw-check">
            <input type="checkbox" checked={spec().matchCase} onChange={(e) => setSpec({ matchCase: e.currentTarget.checked })} />
            Match case
          </label>
          <p class="pw-hint">Enter or comma adds. * is any letters, ? exactly one.</p>
          <Show when={pattern()}>
            <div class="pw-field">
              <span class="pw-label">Regex</span>
              <code class="pw-builder-code">{pattern()}</code>
              <button type="button" class="pw-builder-link-button" onClick={() => switchMode('regex')}>
                Edit as regex
              </button>
            </div>
          </Show>
        </Match>
        <Match when={mode() === 'guided' || mode() === 'regex'}>
          <code class="pw-builder-code">{compiled().prepared?.re.toString() ?? pattern()}</code>
          <Show when={props.value.workshop?.filter && props.value.workshop.filter !== 'off'}>
            <span class="pw-hint">Additional filter · {props.value.workshop?.filter}</span>
          </Show>
        </Match>
      </Switch>
      <Show when={shownError()}>
        {(e) => (
          <p class="pw-error" role="alert">
            {e()}
          </p>
        )}
      </Show>
      <Show when={props.tester !== false && !props.value.workshop}>
        <PatternTester value={props.value} prepared={compiled().prepared} preview={props.preview} />
      </Show>
    </div>
  );
}

/** Words or phrases as removable chips, with an input that adds on Enter or a comma (Backspace in an empty input removes the last). */
function TermList(props: { label: string; terms: string[]; onChange: (terms: string[]) => void; placeholder: string }) {
  const [draft, setDraft] = createSignal('');
  const commit = (): void => {
    const added = splitKeywords(draft()).filter((t) => !props.terms.includes(t));
    setDraft('');
    if (added.length) props.onChange([...props.terms, ...added]);
  };
  return (
    <div class="pw-field">
      <span class="pw-label">{props.label}</span>
      <div class="pw-chips-terms">
        <For each={props.terms}>{(t) => <RemovableChip label={t} onRemove={() => props.onChange(props.terms.filter((x) => x !== t))} />}</For>
        <input
          class="pw-chips-term-input"
          type="text"
          aria-label={props.label}
          placeholder={props.terms.length ? '' : props.placeholder}
          value={draft()}
          onInput={(e) => {
            setDraft(e.currentTarget.value);
            if (e.currentTarget.value.includes(',')) commit();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.isComposing) {
              e.preventDefault(); // Enter adds a term; it must not submit the rule form
              commit();
            } else if (e.key === 'Backspace' && !draft() && props.terms.length) props.onChange(props.terms.slice(0, -1));
          }}
          onBlur={commit}
        />
      </div>
    </div>
  );
}
