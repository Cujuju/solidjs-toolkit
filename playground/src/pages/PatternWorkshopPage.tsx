import { Show, createSignal } from 'solid-js';
import { PatternBuilder, PatternWorkshop, type TextMatch } from '@cujuju/solidjs-pattern-workshop';
import { prepareText } from '@cujuju/solidjs-pattern-workshop/engine';
import './pattern-workshop.css';

export default function PatternWorkshopPage() {
  const [value, setValue] = createSignal<TextMatch>({ pattern: '', spec: null });
  const [editing, setEditing] = createSignal(true);
  const [sample, setSample] = createSignal('please tell us more');
  const [compact, setCompact] = createSignal(false);
  const check = () => {
    try {
      const pattern = prepareText(value());
      const result = pattern.check(sample());
      if (result.reason) return result.reason;
      if (pattern.intent) return 'Local match · needs a meaning check';
      return result.alert ?? 'Matches';
    } catch (error) {
      return error instanceof Error ? error.message : String(error);
    }
  };
  return (
    <section class="workshop-demo" data-narrow={compact()}>
      <div class="workshop-demo-bar">
        <h1>Pattern workshop</h1>
        <label><input type="checkbox" checked={compact()} onChange={(e) => setCompact(e.currentTarget.checked)} /> Narrow</label>
      </div>
      <Show when={editing()} fallback={
        <>
          <PatternBuilder value={value()} onChange={setValue} />
          <label>Test the saved pattern
            <input value={sample()} onInput={(e) => setSample(e.currentTarget.value)} />
          </label>
          <output aria-live="polite">{check()}</output>
          <button type="button" onClick={() => setEditing(true)}>Open inline editor</button>
        </>
      }>
        <PatternWorkshop
          value={value()}
          onCancel={() => setEditing(false)}
          onApply={(next) => {
            setValue(next);
            setEditing(false);
          }}
        />
      </Show>
    </section>
  );
}
