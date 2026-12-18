import { required } from './_internal/required.js';
import { Show, type Component } from 'solid-js';
import type { TextMatch, PreparedText } from './engine.js';

export interface PreviewProps {
  value: TextMatch;
  prepared: PreparedText;
}

export interface PatternHost {
  /** Optional host checks, mounted only for a valid draft. */
  preview?: Component<PreviewProps>;
  /** A reason to prevent applying a meaning filter in this context. */
  meaningBlocked?: string;
  /** Optional configuration guidance for meaning checks. */
  meaningHint?: string;
}

export function Preview(props: { component?: Component<PreviewProps>; value?: TextMatch; prepared?: PreparedText }) {
  return (
    <Show when={props.component} keyed>
      {(Slot) => (
        <Show when={props.value && props.prepared}>
          {(prepared) => <Slot value={required(props.value)} prepared={prepared()} />}
        </Show>
      )}
    </Show>
  );
}
