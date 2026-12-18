import { required } from './_internal/required.js';
import { regexLiteral } from './_internal/regexLiteral.js';
import { batch, createMemo, createSignal } from 'solid-js';
import { guidedSource, textOf, workshop, workshopRegex, type Block, type Workshop } from './engine/guidedPattern.js';
import { prepareCompiled } from './engine/patternMatch.js';
import { compileKeywordPattern, textPattern, type TextMatch } from './engine/keywordPattern.js';
import { errorText } from './_internal/dom.js';
import { spliceCopy, reorder, replaceText } from './engine/editing.js';
import { preset, suggestions, type Panel, type Example } from './engine/examples.js';

const undoLimit = 50;
type Draft = {
  pattern: Workshop;
  previous?: Workshop['manual'];
  selected: number;
  panel: Panel;
  examples?: Example[];
  customExamples?: boolean;
  demo?: number;
  message: string;
};

function start(value: TextMatch, manual: boolean): Draft {
  const s = value.workshop ? { ...value.workshop } : workshop();
  if (!value.workshop && (value.spec || value.pattern.trim())) {
    const literal = !value.spec && regexLiteral(value.pattern);
    if (literal) {
      s.manual = literal;
    } else if (manual || value.spec) {
      let re: RegExp;
      try {
        re = compileKeywordPattern(textPattern(value));
      } catch {
        return { pattern: { ...s, manual: { body: value.pattern, flags: 'iu' } }, message: '', selected: 0, panel: 'captures' };
      }
      s.manual = { body: re.source, flags: re.flags };
    } else {
      const words = value.pattern
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
      if (words.length) s.parts = [{ kind: 'list', text: required(words[0]), words, gap: '' }];
      s.whole = true;
    }
  }
  const previous = s.manual;
  if (!manual) delete s.manual;
  if (!manual && !s.parts.length && !s.manual) return { ...preset(0), previous, demo: 0, message: 'please tell me more' };
  if (manual && !s.manual) s.manual = { body: s.parts.length ? guidedSource(s) : '', flags: s.flags };
  return {
    pattern: s,
    previous,
    selected: Math.max(
      0,
      s.parts.findIndex((p) => p.kind !== 'fixed'),
    ),
    panel: manual ? 'captures' : 'block',
    message: textOf(s.parts),
  };
}

export function createWorkshopDraft(value: TextMatch, manual: boolean) {
  const original = start(value, manual);
  const [draft, setDraft] = createSignal(original);
  const [history, setHistory] = createSignal<Draft[]>([]);
  const [panel, setPanel] = createSignal<Panel>(original.panel);
  const [hover, point] = createSignal(-1);
  const [selection, setSelection] = createSignal<[number, number]>([0, 0]);
  const [full, setFull] = createSignal(false);
  const [notice, setNotice] = createSignal('');
  const s = () => draft().pattern;
  const index = () => draft().selected;
  const examples = createMemo(() => draft().examples ?? suggestions(s().parts));
  const result = createMemo(() => {
    try {
      const re = workshopRegex(s());
      const value = { pattern: re.toString(), spec: null, workshop: s() };
      try {
        return { re, value, prepared: prepareCompiled(re, s()), error: '' };
      } catch (e) {
        return { re, error: errorText(e) };
      }
    } catch (e) {
      return { error: errorText(e) };
    }
  });
  const save = (next: Draft) =>
    batch(() => {
      setHistory((h) => [...h.slice(1 - undoLimit), { ...draft(), panel: panel() }]);
      setDraft(next);
      setNotice('');
      point(-1);
    });
  const change = (patch: Partial<Workshop>) => {
    const pattern = { ...s(), ...patch };
    save({ ...draft(), pattern, message: patch.parts ? textOf(pattern.parts) : draft().message });
  };
  const select = (i: number) => setDraft((d) => ({ ...d, selected: i }));
  const patch = (v: Partial<Block>) => change({ parts: spliceCopy(s().parts, index(), 1, { ...required(s().parts[index()]), ...v }) });
  const replace = (parts: Block[], selected: number) =>
    batch(() => {
      change({ parts });
      select(selected);
      setPanel('block');
      setSelection([0, 0]);
    });
  const move = (from: number, to: number) => replace(reorder(s().parts, from, to), to);
  const setMode = (mode: 'guided' | 'manual') => {
    if ((mode === 'manual') === !!s().manual) return;
    const previous = s().manual ?? draft().previous;
    const manual = mode === 'guided' ? undefined : previous ?? { body: result().re?.source ?? '', flags: s().flags };
    save({ ...draft(), previous, pattern: { ...s(), manual } });
    setPanel(mode === 'manual' ? 'captures' : 'block');
  };
  const load = (n: number) => {
    const demo = preset(n);
    save({ ...demo, demo: n, message: textOf(demo.pattern.parts) });
    setPanel(demo.panel);
    setSelection([0, 0]);
  };
  const update = (message: string) => {
    const parts = replaceText(s().parts, message);
    const editingPreset = draft().demo !== undefined && !parts.some((b) => b.cap || b.kind !== 'fixed');
    const source = editingPreset ? workshop() : s();
    save({
      message,
      pattern: { ...source, parts },
      previous: draft().previous,
      ...(draft().customExamples ? { customExamples: true, examples: draft().examples } : {}),
      selected: Math.max(
        0,
        parts.findIndex((b) => b.kind !== 'fixed'),
      ),
      panel: 'block',
    });
    setPanel('block');
    setSelection([0, 0]);
  };
  const restore = (d: Draft) => {
    setDraft(d);
    setPanel(d.panel);
    setSelection([0, 0]);
    setNotice('');
    point(-1);
  };

  const undo = () => {
    const last = history().at(-1);
    if (!last) return;
    restore(last);
    setHistory((h) => h.slice(0, -1));
  };
  const reset = () => {
    save(original);
    restore(original);
  };
  return {
    draft,
    history,
    panel,
    setPanel,
    hover,
    point,
    selection,
    setSelection,
    full,
    setFull,
    notice,
    setNotice,
    s,
    index,
    examples,
    result,
    save,
    change,
    select,
    patch,
    replace,
    move,
    setMode,
    load,
    update,
    reset,
    undo,
  };
}
