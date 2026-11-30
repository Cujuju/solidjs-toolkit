import { createSignal } from 'solid-js';
import { PillDatePicker } from '../PillDatePicker.js';
import { NOW, LADDER } from './picker.fixtures.js';

export function Harness(props: { initial?: string | null; items?: readonly string[] }) {
  const [v, setV] = createSignal<string | null>(props.initial ?? null);
  return (
    <PillDatePicker
      items={props.items ?? LADDER}
      value={v()}
      onChange={(item) => setV(item)}
      now={NOW}
      ariaLabel="Expiration"
    />
  );
}
