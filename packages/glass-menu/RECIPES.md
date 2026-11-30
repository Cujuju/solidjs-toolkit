# @cujuju/solidjs-glass-menu

[Package README](README.md)

## Recipes

### Titled panel

The full shell: header with a title, an action slot, and a close
button, above a scrollable body.

```tsx
<GlassMenu
  title="Downloads"
  headerAction={<button onClick={cancelAll}>Cancel all</button>}
  onClose={() => setOpen(false)}
>
  <DownloadList />
</GlassMenu>
```

### Headerless surface (option list / context menu / info panel)

Omit `title`, `headerAction`, and `onClose` (or pass `null`/`''`) — no header is rendered and
`GlassMenu` is a bare glass container. This is the right shape for a
dropdown option list, a context menu, or a **purely visual information
panel**.

```tsx
// Option list
<GlassMenu role="listbox" aria-label="Sort by">
  <Option ... />
</GlassMenu>

// Purely visual info panel — no menu/listbox semantics
<GlassMenu role="region" aria-label="Sync status">
  <SyncStats />
</GlassMenu>
```

For a non-interactive panel use `role="region"` (or `role="note"`) with
an `aria-label` — do **not** reach for a menu/listbox role, which would
announce interactive semantics the panel does not have.

### As the positioned popover element

`GlassMenu` owns no positioning, so the caller positions the root.
Because the root carries the surface class, there is no wrapper to
position separately. The HTML Popover API (`popover="manual"`) promotes
the menu into the browser's top layer so it paints above every normal
stacking context:

```tsx
let panelEl: HTMLDivElement | undefined;

<GlassMenu
  ref={(el) => {
    panelEl = el;
    // Solid's JSX types don't yet include the `popover` global
    // attribute — set it via the ref. Manual mode: the UA does NOT
    // light-dismiss; the caller owns dismiss.
    el.setAttribute('popover', 'manual');
  }}
  style={{
    position: 'fixed',
    top: `${y}px`,
    left: `${x}px`,
    // Neutralize UA [popover] defaults: `inset: 0; margin: auto`
    // would otherwise center an unsized popover.
    right: 'auto',
    bottom: 'auto',
    margin: '0',
  }}
  role="dialog"
  aria-modal="false"
  aria-label="Filter dialog"
  title="Filters"
  onClose={close}
>
  …
</GlassMenu>;
```

Do **not** set `border: 0` (or override `background` / `border-radius`)
inline to neutralize UA `[popover]` styling — the `.glass-menu` surface
rule already wins that cascade and supplies the correct chrome. An
inline override would erase it.

For a placement engine (anchoring to a trigger, viewport clamping,
outside-click + Escape dismiss) compose
[`@cujuju/solidjs-anchored-popover`](../anchored-popover) **around**
`GlassMenu`: the popover owns placement + dismiss, `GlassMenu` owns the
surface.

### Scrollable body with a constrained height

The body scrolls only when the root's height is constrained. Give the
root a `max-height` (or a fixed `height`) and the body's `overflow-y:
auto` engages — the header stays pinned, the body scrolls.

```tsx
<GlassMenu title="Tags" onClose={close} style={{ 'max-height': '420px' }}>
  <LongTagList />
</GlassMenu>
```

### Block-content title

`title` renders inside a `<div>`, so it accepts block content — e.g. a
stacked stats cluster, not just a string.

```tsx
<GlassMenu
  title={
    <div style={{ display: 'flex', 'flex-direction': 'column' }}>
      <span>3 active</span>
      <span>ETA 2m</span>
    </div>
  }
  onClose={close}
>
  …
</GlassMenu>
```

### Internal scroll region with a pinned footer

The body is itself a flex column, so a child can take `flex: 1` to
become the scroll region while a sibling stays pinned.

```tsx
<GlassMenu title="Results" onClose={close} style={{ 'max-height': '60vh' }}>
  <div style={{ flex: 1, 'overflow-y': 'auto' }}>
    <ResultRows />
  </div>
  <footer>{count()} results</footer>
</GlassMenu>
```

### Edge-escaping children — `overflow="visible"`

By default the root clips to its rounded corners. `overflow="visible"`
lifts that clip for the root's own content (the header and its actions):

```tsx
<GlassMenu overflow="visible" ref={setPopoverAttr} class="context-menu">
  <MenuItems />
</GlassMenu>
```

It does not unclip the body. The body scrolls when the root's height is
constrained, and a scroll container clips on both axes (`overflow-y: auto`
forces `overflow-x: auto`). Children that must paint past the edge, such as
submenus, need a `Portal` (as `@cujuju/solidjs-context-menu` does).

Note: an element's **own** box-shadow is not clipped by its `overflow`,
so a menu does not need `overflow="visible"` merely to cast its shadow.
Use it when *descendant* content must paint past the edge.

### Plain surface — `surface="plain"`

The same header and body without the glass: a solid panel painted from
the host's `--color-surface`, `--color-border` and `--color-text`. Use it
where a translucent menu reads poorly, e.g. over busy content or in a
light theme.

```tsx
<GlassMenu surface="plain" title="Filters" onClose={close}>
  <FilterChips />
</GlassMenu>
```

The body scrollbar follows the text colour, so it stays visible on light
and dark hosts. `--glass-menu-scrollbar-thumb` still overrides it.
