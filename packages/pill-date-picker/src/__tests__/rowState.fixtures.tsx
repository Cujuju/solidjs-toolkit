import { createSignal } from 'solid-js';
import { PillDatePicker, type PillDateItemState, type PillDateRowContext } from '../PillDatePicker.js';
import { NOW, LADDER } from './picker.fixtures.js';

/** Marks the Jul 2 row adjusted and the Sep 18 row disabled — one of each, with
 *  available rows on both sides so cursor movement has somewhere to step. */
export const STATE_OF = (item: string): PillDateItemState =>
  item === '2026-07-02' ? 'adjusted' : item === '2026-09-18' ? 'disabled' : 'available';

export function Harness(props: {
  initial?: string | null;
  items?: readonly string[];
  itemState?: (item: string) => PillDateItemState;
  annotation?: (item: string) => string | undefined;
  renderRow?: (ctx: PillDateRowContext<string>) => any;
  onChange?: (item: string) => void;
}) {
  const [v, setV] = createSignal<string | null>(props.initial ?? null);
  return (
    <PillDatePicker
      items={props.items ?? LADDER}
      value={v()}
      onChange={(item) => {
        setV(item);
        props.onChange?.(item);
      }}
      now={NOW}
      itemState={props.itemState}
      annotation={props.annotation}
      renderRow={props.renderRow}
      ariaLabel="Expiration"
    />
  );
}
