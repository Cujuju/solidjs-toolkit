# @cujuju/solidjs-pattern-workshop

Build a matcher from a message, edit a JavaScript regex, and check examples as you type. The standalone engine runs in a browser, worker or Node process. The only peer is `solid-js >=1.7.0`.

## Start with the compact builder

```tsx
import { createSignal } from 'solid-js';
import { PatternBuilder, type TextMatch } from '@cujuju/solidjs-pattern-workshop';

export function Editor() {
  const [value, setValue] = createSignal<TextMatch>({ pattern: '', spec: null });
  return <PatternBuilder value={value()} onChange={setValue} />;
}
```

`PatternBuilder` is controlled. Keywords and word lists call `onChange` during editing, including incomplete input. Update `value` synchronously so the field keeps focus while typing slash-delimited text. Debounce persistence separately and validate with `prepareText` before saving.

**Build a pattern** and **Edit regex** open a native dialog. **Use pattern** commits a valid draft. Cancel, close and Escape discard the dialog edits.

## Embed the workshop

```tsx
import { PatternWorkshop, type PatternWorkshopProps } from '@cujuju/solidjs-pattern-workshop';

export function Inline(props: PatternWorkshopProps) {
  return <PatternWorkshop {...props} />;
}
```

- `value: TextMatch` initializes one editing session. Mount a fresh instance when changing records. Reset restores the opening draft. Undo restores up to 50 edits.
- `onApply(value)` receives a valid pattern. `onCancel()` requests dismissal. The host decides when to unmount.
- `manual?: boolean` overrides the starting mode. A saved manual expression opens in regex mode. A blank guided session starts with the Word choices example.
- Both components accept `preview?: Component<PreviewProps>`. The slot receives reactive `value` and `prepared` props for valid patterns. Put an archive search button here and keep its data, permissions, and requests in your app.
- `PatternBuilder` accepts `tester={false}` to hide its inline **Test it**, for a host that tests the pattern together with its other conditions. The dialog keeps `preview`.
- Both accept `meaningHint?: string` for provider setup guidance and `meaningBlocked?: string` to explain why a meaning filter cannot be applied. Set the latter if the host has no meaning provider.

Highlight a word or phrase and choose **Make block**. Type an alternative and press Enter. Click a block to change its match type, set repetitions or add a lookaround. Drag blocks or use the arrows. Select the link between two blocks to edit spacing or order. **Full regex** shows the expression including message conditions. Copying it omits filters and templates.

Guided and manual drafts stay separate while editing. **Use guided version** replaces the manual expression. Examples and undo history are session state.

## Run the saved value

```ts
import { block, workshop, workshopRegex, prepareText } from '@cujuju/solidjs-pattern-workshop/engine';

const model = workshop([
  block('please tell'),
  block('me', 'list', ' ', ['me', 'us']),
  block('more', 'fixed', ' '),
]);
const value = { pattern: workshopRegex(model).toString(), spec: null, workshop: model };
const { check } = prepareText(value);

check('please tell me more').reason;   // null
check('please tell us more').reason;   // null
check('please tell them more').reason; // 'No match'
```

Persist the complete `TextMatch` as JSON. Its shape is `{ pattern: string, spec: PatternSpec | null, workshop?: Workshop }`. The engine prioritizes `workshop`, then `spec`, then raw `pattern`. Structured data is authoritative even when the stored display regex is stale. Keep `manual.flags: ''` for explicit case sensitivity. A standalone `/regex/` with omitted flags uses the legacy case-insensitive default.

`prepareText(value)` throws for invalid input. Prepare once per change and reuse the returned `PreparedText`.

- `re` supports highlighting. `check(text, now?)` returns `{ match, reason, alert }`. A non-null `reason` rejects the message, including a regex hit rejected by a filter. Date comparisons use local calendar days and an optional timestamp in milliseconds.
- A null reason and non-null `intent` require a host meaning check before accepting. The engine makes no network calls. `alert` contains interpolated text when a template is configured. The host owns delivery.
- `catalog` and `links` describe match types and connections. `block`, `workshop`, `makeChoice`, `splitWords`, `detect`, `merge`, `ungroup`, `split`, `reorder` and `replaceText` support programmatic editing. Selection offsets use UTF-16, as in a textarea.
- `buildPattern` compiles a `PatternSpec` with any/all/none lists and word wildcards. `compileKeywordPattern` handles comma-separated terms or slash-delimited regex. `matchRanges` returns nonempty highlight ranges. `templates` and `preset(index)` supply worked examples.
- `isPatternSpec` checks the shape of a saved list. `keywordRegex` returns null for blank input. `patternName` strips regex delimiters and flags for display. Use **Word lists** to match slash-delimited text literally.
- Manual expressions such as `.*` can match empty text. Guided patterns must require text.

Use a modern JavaScript runtime with Unicode properties, lookbehind and match indices. Uppercase, lowercase and custom character sets also require scoped regex modifiers. Regex evaluation is synchronous. Complex manual or additional expressions may take a long time on large inputs. Use trusted patterns and bounded examples.

## Theme and build

The UI entry loads CSS automatically. Use a Solid-aware bundler for the UI and SSR. The `/engine` entry has no CSS, Solid or DOM imports. `/styles.css` exposes source styles and `/style.css` exposes the built sheet.

Defaults live on `:root` in `@layer cujuju-defaults`. Override tokens on an ancestor, including for the dialog.

```css
.my-editor {
  --pw-font-sans: system-ui, sans-serif;
  --pw-surface-1: #111827;
  --pw-surface-3: #1e293b;
  --pw-accent: #fbbf24;
  --pw-workshop-violet: #c4b5fd;
  --pw-width: 760px;
  --pw-max-height: 85dvh;
}
```

See [all tokens](src/tokens.css). Run `pnpm dev` at the workspace root and visit `/#/pattern-workshop`. Toggle **Narrow** to try a constrained container. Apply a draft to test the saved value and reopen it from the compact builder.
