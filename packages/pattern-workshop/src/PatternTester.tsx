import { For, Show, createMemo, createSignal } from 'solid-js';
import { matchRanges } from './engine/keywordPattern.js';
import type { TextMatch, PreparedText } from './engine.js';
import { Preview, type PatternHost } from './Preview.js';

/** Highlights drawn per text at most; beyond it the rest shows plain. */
const MAX_HIGHLIGHTS = 50;

/** `text` with each match of `re` marked. */
function Highlighted(props: { ranges: [number, number][]; text: string }) {
  const parts = () => {
    const out: { text: string; hit: boolean }[] = [];
    let at = 0;
    for (const [start, end] of props.ranges) {
      if (start > at) out.push({ text: props.text.slice(at, start), hit: false });
      out.push({ text: props.text.slice(start, end), hit: true });
      at = end;
    }
    if (at < props.text.length) out.push({ text: props.text.slice(at), hit: false });
    return out;
  };
  return <For each={parts()}>{(p) => (p.hit ? <mark class="pw-builder-hit">{p.text}</mark> : p.text)}</For>;
}

export function PatternTester(props: PatternHost & { value: TextMatch; prepared?: PreparedText }) {
  const [open, setOpen] = createSignal(false);
  const [sample, setSample] = createSignal('');
  const ranges = createMemo(() => {
    const re = props.prepared?.re;
    return re ? matchRanges(re, sample(), MAX_HIGHLIGHTS) : [];
  });
  const summary = () => {
    if (!props.prepared) return 'Nothing to test yet.';
    const count = ranges().length;
    if (!count) return props.prepared.re.test(sample()) ? 'Matches empty text.' : 'No match.';
    return 'Matches (' + count + (count === 1 ? ' hit' : ' hits') + ' marked).';
  };
  return (
    <Show
      when={open()}
      fallback={
        <button type="button" class="pw-builder-link-button" onClick={() => setOpen(true)}>
          Test it
        </button>
      }
    >
      <div class="pw-builder-tester">
        <label class="pw-field">
          <span class="pw-label">Try it</span>
          <textarea
            class="pw-builder-input"
            rows={2}
            placeholder="Paste or type a message to test"
            value={sample()}
            onInput={(e) => setSample(e.currentTarget.value)}
          />
        </label>
        <Show when={sample()}>
          <p class="pw-builder-sample" aria-live="polite">
            <Highlighted ranges={ranges()} text={sample()} />
          </p>
          <p class="pw-hint">{summary()}</p>
        </Show>
        <Preview component={props.preview} value={props.value} prepared={props.prepared} />
      </div>
    </Show>
  );
}
