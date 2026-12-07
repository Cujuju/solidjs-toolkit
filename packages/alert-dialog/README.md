# @cujuju/solidjs-alert-dialog

A glass-surfaced **alert dialog** for SolidJS: a modal confirmation for destructive or
irreversible actions, built on native `<dialog>` + `showModal()`.

The platform supplies the top layer (no `z-index`, escapes `overflow: hidden`), the inert
background, focus containment and Esc. The component adds the alert-dialog contract on top:

- `role="alertdialog"`, `aria-labelledby` → title, `aria-describedby` → description.
- Initial focus on **Cancel**, the safe action; focus returns to the trigger on close or unmount.
- **Esc** and **Cancel** close it. A **backdrop click does not**, so an alert can't be dismissed
  by accident.
- Optional async `onConfirm`: confirm shows a pending spinner and the dialog stays open until the
  promise settles. Resolve closes; reject keeps it open. While pending, Esc and Cancel are ignored.

## Install

```sh
pnpm add @cujuju/solidjs-alert-dialog @cujuju/solidjs-glass
```

`@cujuju/solidjs-glass` is a peer dependency (the `.glass-menu` surface and tokens).
`solid-js >=1.7.0` is also a peer dependency.

## Quick start

```tsx
import { AlertDialog } from '@cujuju/solidjs-alert-dialog';

const [open, setOpen] = createSignal(false);

<button onClick={() => setOpen(true)}>Delete project</button>
<AlertDialog
  open={open()}
  onOpenChange={setOpen}
  title="Delete project?"
  description="This permanently removes the project and its files."
  confirmLabel="Delete"
  destructive
  onConfirm={() => api.deleteProject(id)}
  onConfirmError={(error) => setError(String(error))}
/>;
```

Stylesheets register themselves on import.

## API

| Prop | Type | Default | Notes |
|---|---|---|---|
| `open` | `boolean` | — | Caller-controlled. |
| `onOpenChange` | `(open: boolean) => void` | — | Called with `false` on Esc, Cancel, a settled confirm, or a close the platform forced. Set `open` from it. |
| `title` | `JSX.Element` | — | Heading; the dialog's accessible name. |
| `description` | `JSX.Element` | — | The consequence; the dialog's accessible description when rendered. |
| `confirmLabel` | `JSX.Element` | `'Confirm'` | |
| `cancelLabel` | `JSX.Element` | `'Cancel'` | |
| `destructive` | `boolean` | `false` | Paints confirm with the danger token. |
| `onConfirm` | `() => void \| PromiseLike<unknown>` | — | Omitted, confirm just closes. A promise holds the dialog open and pending. |
| `onConfirmError` | `(error: unknown) => void` | — | Receives an `onConfirm` rejection: the handler passed when confirm was clicked, even if the dialog has since closed or switched items. Omitted, the rejection is rethrown (an unhandled rejection), never swallowed. |
| `class` | `string` | — | Extra classes on the `<dialog>`. |

A confirm that resolves after the dialog was closed (by the caller, by `onConfirm` itself, or a
forced close) neither closes nor un-pends a later opening. Mounting the dialog only while open
(`<Show when={target()}>`) is supported: unmounting closes it and returns focus to the trigger.

### SSR

The dialog renders on the server without the `open` attribute: `showModal()` throws on a dialog
that is already open, so the client opens it on hydration.

## Anatomy

```
<dialog class="glass-menu cujuju-alert-dialog [class]" role="alertdialog" aria-modal="true"
        aria-labelledby aria-describedby? aria-busy?>
  ├─ <h2 class="cujuju-alert-dialog-title"> {title} </h2>
  ├─ <div class="cujuju-alert-dialog-description"> {description} </div>        ← only when given
  └─ <div class="cujuju-alert-dialog-actions">
       ├─ <button class="cujuju-alert-dialog-button cujuju-alert-dialog-cancel" aria-disabled?>
       └─ <button class="cujuju-alert-dialog-button cujuju-alert-dialog-confirm"
                  data-destructive? data-pending? aria-disabled?>
```

While pending, both buttons carry `aria-disabled="true"` rather than `disabled`: a disabled
button would drop focus out of the dialog.

## Styling

Defaults live in `@layer cujuju-defaults` on `:root`, so any unlayered host rule wins.

| Token | Default |
|---|---|
| `--cujuju-alert-dialog-width` | `min(420px, calc(100vw - 32px))` |
| `--cujuju-alert-dialog-padding` | `20px` |
| `--cujuju-alert-dialog-backdrop` | `rgba(0, 0, 0, 0.45)` |
| `--cujuju-alert-dialog-confirm-bg` | `var(--color-primary, #6366f1)` |
| `--cujuju-alert-dialog-danger-bg` | `var(--color-danger, #dc2626)` |
| `--cujuju-alert-dialog-on-fill` | `#fff` |

Text, border and raised-surface colours come from the `.glass-menu` token rebinding in
`@cujuju/solidjs-glass`, so the dialog matches `GlassMenu`.
