import type { JSX } from 'solid-js';
import { Icon } from './Icon.js';

/** A chip in a `.terms` row with a remove button: a keyword, a file, a chosen emoji. `children` go before the label. */
export function RemovableChip(props: {
  label: string;
  /** Names the chip in the remove button's label; defaults to `label`. */
  removeName?: string;
  onRemove: () => void;
  children?: JSX.Element;
}) {
  return (
    <span class="pw-chips-term">
      {props.children}
      <span class="pw-chips-term-label">{props.label}</span>
      <button type="button" class="pw-chips-term-remove" aria-label={`Remove ${props.removeName ?? props.label}`} onClick={() => props.onRemove()}>
        <Icon name="close" />
      </button>
    </span>
  );
}
