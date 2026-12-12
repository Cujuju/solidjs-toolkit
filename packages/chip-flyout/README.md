# @cujuju/solidjs-chip-flyout

A filter **flyout** primitive for SolidJS: a secondary-button-sized
trigger that opens a Portal'd [glass menu](../glass-menu) of selectable
chips. Two selection modes, optional server-backed typeahead, and the
positioning / dismiss lifecycle handled for you.

- **`tri-state`** — each chip cycles unselected → included → excluded.
- **`multi`** — each chip toggles unselected ↔ included.

The panel follows the trigger via `getBoundingClientRect`, clamps
inside the viewport, and dismisses on outside click, Escape, viewport
resize, and page scroll (in-panel scroll is preserved).

By default, each group lists its included and excluded chips first when
the panel opens. That order stays fixed until the next open. For large
catalogs, `showActive` pins a live copy of every selection above all groups.

Opening moves focus into the panel: the search input (skipped on a coarse
pointer, where it would raise the soft keyboard), else the active tab, else
the panel itself. Closing returns focus to the trigger if it was inside the
panel, except on outside click. Parent-driven `open` changes behave the
same; a flyout mounted with `open={true}` does not take focus.

## Install

```sh
pnpm add @cujuju/solidjs-chip-flyout \
  @cujuju/solidjs-glass-menu @cujuju/solidjs-tri-state-chip @cujuju/solidjs-hooks
```

## Usage

```tsx
import { ChipFlyout, EMPTY_TRI_STATE, type TriStateValue } from '@cujuju/solidjs-chip-flyout';

const [tags, setTags] = createSignal<TriStateValue>({ ...EMPTY_TRI_STATE });

<ChipFlyout
  mode="tri-state"
  label="Tags"
  options={[{ value: 'action', label: 'Action' }, { value: 'drama', label: 'Drama' }]}
  value={tags()}
  onChange={setTags}
/>;
```

Multi-select:

```tsx
<ChipFlyout mode="multi" label="Genres" options={opts} value={genres()} onChange={setGenres} />
```

## Props

| Prop | Type | Notes |
|------|------|-------|
| `mode` | `'tri-state' \| 'multi'` | Selection model. |
| `label` | `string` | Trigger text + default panel title. |
| `options` | `ChipOption[]` | `{ value, label, group? }`. Options sharing a `group` render under a header. |
| `showActive` | `boolean?` | Reserve a scrollable Active section and keep the catalog in its original or sorted order. |
| `selectedOptions` | `readonly ChipOption[]?` | Labels and groups for selected values outside the current results. Used with `showActive`. |
| `value` / `onChange` | `TriStateValue` / `string[]` | Shape depends on `mode`. |
| `panelTitle` | `string?` | Overrides the panel header text. |
| `sort` | `boolean?` | Sort options alphabetically. |
| `disabled` | `boolean?` | |
| `placement` | `'bottom-start' \| 'bottom-end'` | Default `bottom-start`. |
| `panelMinWidth` / `panelMaxWidth` | `number?` | Default 280 / 480. |
| `open` / `onOpenChange` | `boolean?` / `(b) => void` | Optional controlled open state. |
| `loading`, `hasMore`, `onLoadMore`, `searchValue`, `onSearchInput`, `topSlot` | — | Server-backed typeahead extensions; each is independent. |
| `tabs` | `readonly ChipFlyoutTab[]?` | `{ id, label }` per tab. Renders a tab strip above the search input; empty/omitted renders nothing. |
| `activeTab` / `onTabChange` | `string?` / `(id) => void` | Controlled tab selection. Falls back to the first tab when `activeTab` is unset **or names no tab in `tabs`**. `onTabChange` fires on click and on Enter/Space — not on arrow keys. |

### Active selections

```tsx
<ChipFlyout
  label="Tags"
  mode="tri-state"
  showActive
  options={page()}
  selectedOptions={selectedTags()}
  value={tags()}
  onChange={setTags}
/>
```

Both copies cycle the same controlled value. A new selection appears first
in Active. Switching from included to excluded leaves both copies in place.
Active reserves space even when empty so the first click leaves the catalog
under the pointer.

Both sections fit chips using 7px of minimum side padding. Full rows divide
the remaining space evenly, keeping the gaps fixed. The last row stays
start-aligned so a lone chip keeps its natural width.

Use a unique `value` across groups and tabs. Active shows the group alongside
the label. Current `options` take precedence over `selectedOptions`, then the
raw value is the fallback. Supplying metadata alone never selects a chip or
adds it to the catalog.

**Find active** filters labels and groups locally across pages and tabs.
Adding a selection clears this filter and scrolls Active to the top.
Catalog search and pagination stay under caller control.

Tab enters the active chips once. Left, Right, Home and End move focus.
Space or Enter cycles a chip. Removing it moves focus to a neighbor or
the empty list.

### Tabs

The panel can carry a **tab strip** above the search input, splitting one
option pool into caller-defined slices (e.g. one per content source).
It is fully controlled: `ChipFlyout` renders `activeTab` and reports
selection through `onTabChange`; the caller re-supplies `options` for the
newly active tab.

```tsx
const [source, setSource] = createSignal('mangadex');

<ChipFlyout
  mode="tri-state"
  label="Tags"
  tabs={[{ id: 'mangadex', label: 'MangaDex' }, { id: 'local', label: 'Local' }]}
  activeTab={source()}
  onTabChange={setSource}
  options={tagsFor(source())}
  value={tags()}
  onChange={setTags}
/>;
```

Selection (`value`) is global — it is not scoped to a tab, so chips
selected under one tab stay selected when the user switches away.

`activeTab` is validated against `tabs` rather than trusted: an id that
matches no tab resolves to the first one. A caller feeding `tabs` from an
async query can therefore hold a stale id without the strip ending up
with no selected tab (and, because the tab stop follows the selection, no
keyboard entry point).

#### Keyboard and ARIA

Activation is **manual**, per the WAI-ARIA APG: Left/Right/Home/End move
focus along the strip, and only click or Enter/Space fires `onTabChange`.
Automatic activation would emit one change per keypress, which for a
catalog-backed caller is one fetch per keypress.

What the component provides, in full:

| | |
| --- | --- |
| Strip | `role="tablist"`, `aria-label="<panelTitle ?? label> tabs"` |
| Each tab | `role="tab"`, unique `id`, `aria-selected`, `aria-controls` → the option list, roving `tabindex` (`0` on the active tab, `-1` on the rest) |
| Option list | `role="tabpanel"`, `id`, `aria-labelledby` → the active tab |

The option list keeps its wrapper element when `tabs` is empty, but
without the `tabpanel` role — so an untabbed panel exposes no orphan
panel, and the layout is identical either way. The panel itself is
focusable only programmatically (`tabindex="-1"`), as the last-resort focus
target.

## Styling

`ChipFlyout` registers its own stylesheet and pulls the glass surface +
menu chrome transitively through `@cujuju/solidjs-glass-menu`. Chip
colors are themed via the `--ctc-*` variables (see
`@cujuju/solidjs-tri-state-chip`), pre-mapped to the host palette.

It references host theme tokens directly — `--color-*`, `--font-size-*`
(`xs`, `2xs`, `sm`, `base`), `--radius-*` (`sm`, `md`, `btn`),
`--height-btn`, `--spacing-xs`, `--spacing-sm`, `--transition-speed`,
and the alpha scales `--color-primary-alpha-10`,
`--color-success-alpha-{15,20,25}`, `--color-danger-alpha-{15,25}`.
`--z-flyout` has an inline fallback (`1000`).

## License

MIT
