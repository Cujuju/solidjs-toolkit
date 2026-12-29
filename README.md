# solidjs-toolkit

Monorepo for Cujuju's SolidJS UI primitives. Each package publishes to npm under the `@cujuju/` scope.

## Packages

| Package | Summary |
|---|---|
| [`@cujuju/solidjs-color-picker`](packages/color-picker) | Color swatch, palette, HSV controls and color conversion utilities. |
| [`@cujuju/solidjs-reorder-list`](packages/reorder-list) | Pointer and touch reordering for lists and grids. |
| [`@cujuju/solidjs-hooks`](packages/hooks) | General-purpose Solid hooks — `createClickOutside`, `createEscapeKey`, `createHotkey`, `createLocalStorage`, `createMediaQuery`, `createDebounce`, `createAfterPaint`, `createOutsideScrollDismiss`, observers, persisted Set/Map, async status. **v2.0.0**: renamed all hooks `use*` → `create*` to match SolidJS idiom. |
| [`@cujuju/solidjs-anchored-popover`](packages/anchored-popover) | Anchored popover primitive — HTML Popover API in manual mode, 8 placements, viewport clamping, parent/child popover coordination, wireable dismiss-skip predicate — `AnchoredPopover`. |
| [`@cujuju/solidjs-glass`](packages/glass) | Glassmorphism surface system — the `.glass-panel` / `.glass-menu` global surface classes + design tokens, a menu-tint engine, and a drop-in `MenuTintSection` settings panel. |
| [`@cujuju/solidjs-glass-menu`](packages/glass-menu) | Glass-surfaced menu shell — optional header (title + action slot + close button) over a scrollable body; purely presentational, the caller owns positioning/Portal/dismiss — `GlassMenu`. |
| [`@cujuju/solidjs-alert-dialog`](packages/alert-dialog) | Destructive-action confirmation on a native modal `<dialog>` — `role="alertdialog"`, initial focus on Cancel, focus return, Esc closes but a backdrop click does not, async confirm with pending state, glass surface — `AlertDialog`. |
| [`@cujuju/solidjs-editable-list-row`](packages/editable-list-row) | Editable list row primitive — inline rename, delete-with-confirm, selection variants, drag-reorder pass-through, leading icon/control slot — `EditableListRow`. |
| [`@cujuju/solidjs-editable-list-flyout`](packages/editable-list-flyout) | Composed flyout primitive — anchored popover wrapping editable rows with built-in inline-add affordance + per-row rename/delete opt-out — `EditableListFlyout`. |
| [`@cujuju/solidjs-chip-flyout`](packages/chip-flyout) | Filter chip flyout — a trigger that opens a Portal'd glass menu of selectable chips; `tri-state` / `multi` modes, optional server-backed typeahead, positioning + dismiss handled — `ChipFlyout`. |
| [`@cujuju/solidjs-context-menu`](packages/context-menu) | Cursor-positioned context menu — nested submenus, slider / button-row / checkbox entries, viewport clamping, top-layer popover; caller-driven open state — `ContextMenu`. |
| [`@cujuju/solidjs-select-flyout`](packages/select-flyout) | Keyboard-accessible `<select>` replacement — roving focus, type-ahead, ARIA combobox/listbox, rendered through an anchored glass-menu panel so `backdrop-filter` applies — `Flyout`. |
| [`@cujuju/solidjs-seg-buttons`](packages/seg-buttons) | Segmented button group — `SegGroup`, `SegButton`. |
| [`@cujuju/solidjs-pattern-workshop`](packages/pattern-workshop) | Guided pattern builder, regex editor, live examples and a standalone matching engine. |
| [`@cujuju/solidjs-pill-toggle`](packages/pill-toggle) | iOS-style pill toggle — `PillToggle`. |
| [`@cujuju/solidjs-pill-number-picker`](packages/pill-number-picker) | Pill-shaped numeric input — `PillNumberPicker`. |
| [`@cujuju/solidjs-pill-date-picker`](packages/pill-date-picker) | Compact expiration / DTE picker — collapsed pill with a hover DTE tooltip over a portalled pop-out ladder of caller-supplied dates — `PillDatePicker`. |
| [`@cujuju/solidjs-kv-tooltip`](packages/kv-tooltip) | Key/value tooltip with hover-intent — `KvTooltip`, `KvTooltipPanel`. |
| [`@cujuju/solidjs-hold-action`](packages/hold-action) | Press-and-hold primitive — `useHoldAction`, `HoldIndicator`. |
| [`@cujuju/solidjs-collapsible`](packages/collapsible) | Animated collapse/expand — `Collapsible`. |
| [`@cujuju/solidjs-accordion-dock`](packages/accordion-dock) | Accordion + dock — vertical disclosure or a horizontal VS-style column dock with a rail, splitters, auto-hide flyouts, pin-to-dock, chained leaves and tear-off windows — `AccordionGroup`, `AccordionPanel`, `AccordionLeaf`. |
| [`@cujuju/solidjs-tri-state-chip`](packages/tri-state-chip) | Tri-state filter chip — include/exclude/neutral cycling + pure state helpers (`TriStateChip`, `cycleTriState`, `applyTriState`, `tristateOf`, `EMPTY_TRI_STATE`). |
| [`@cujuju/solidjs-virtual-log`](packages/virtual-log) | Bottom-anchored virtual log (chat, feeds) — `createVirtualLog`, `VirtualLog`. Never writes the scroll offset mid-scroll (iOS-safe); older-row paging with a runway. |

## Install (consumer)

```sh
pnpm add @cujuju/solidjs-pill-toggle
```

Each package declares `solid-js >=1.7.0` as a peer dependency. `anchored-popover` and `editable-list-row` additionally peer-depend on `@cujuju/solidjs-hooks ^2.0.0`; `editable-list-flyout` peer-depends on `@cujuju/solidjs-anchored-popover`, `@cujuju/solidjs-editable-list-row`, and `@cujuju/solidjs-hooks`. `glass-menu` and `alert-dialog` peer-depend on `@cujuju/solidjs-glass`; `chip-flyout` peer-depends on `@cujuju/solidjs-glass-menu`, `@cujuju/solidjs-tri-state-chip`, and `@cujuju/solidjs-hooks`; `context-menu` peer-depends on `@cujuju/solidjs-glass-menu` and `@cujuju/solidjs-hooks`; `select-flyout` peer-depends on `@cujuju/solidjs-anchored-popover`, `@cujuju/solidjs-glass-menu`, and `@cujuju/solidjs-hooks`; `pill-date-picker` peer-depends on `@cujuju/solidjs-kv-tooltip`; `accordion-dock` peer-depends on `@cujuju/solidjs-anchored-popover`, `@cujuju/solidjs-context-menu`, `@cujuju/solidjs-hooks`, and `@cujuju/solidjs-reorder-list ^0.5.0`.

## Styles

Every package that ships CSS registers it as an import side effect, so `import { X } from
'@cujuju/solidjs-<pkg>'` is enough — under the `solid` condition through `src/index.ts`, under the
`import` condition through `dist/index.js`, which imports the extracted `dist/style.css`.

That makes the published entry a CSS-importing module: load it with a bundler or another CSS-aware
loader. Plain Node and SSR runtimes throw `ERR_UNKNOWN_FILE_EXTENSION` on `.css` — build the server
entry with a bundler that inlines this package, or externalize `.css` in that build.

Each sheet is also exported on its own subpath for hosts that order CSS explicitly: each source sheet
under its own file name (see the package's `exports`) and the built aggregate
(`@cujuju/solidjs-<pkg>/style.css`). The aggregate resolves only after that package has been built — published tarballs
ship `dist/`, but a workspace consumer must run `pnpm -r build` first. It also merges every sheet the
package contains, including ones whose component the consumer tree-shakes away, so it is larger than
what the `solid` condition emits.

## Develop

```sh
pnpm install
pnpm -r build
pnpm -r test
pnpm typecheck   # tsc --noEmit in every package and the playground
```

Types inside the repo: every package's `.` export lists a `cujuju-source` condition (its `src/index.ts`)
ahead of `types`, and the shared tsconfig sets `customConditions: ["cujuju-source"]`. Sibling packages and
the playground therefore typecheck against source, with no build first.

Apps linking a package from outside (`link:`) resolve `types` to the gitignored `dist/`, since their compiler
flags may be stricter than the toolkit's. They must rebuild linked packages before `tsc`; spillway's
`scripts/build-linked.mjs` does this.

Tests: every `packages/*/vitest.config.ts` is `libTest(__dirname, overrides?)` from
[`packages/_shared/vitest.base.config.ts`](packages/_shared/vitest.base.config.ts).

See [`packages/_shared/CONTRIBUTING.md`](packages/_shared/CONTRIBUTING.md) for package conventions.

## License

MIT
