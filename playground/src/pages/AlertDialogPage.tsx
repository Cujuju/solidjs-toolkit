import { Show, createSignal, type JSX } from 'solid-js';
import { AlertDialog } from '@cujuju/solidjs-alert-dialog';
import { Card, ClipBox, Code, EventLog, createEventLog, type EventLogApi } from '../ui';

/** Long enough to see the pending spinner and try Esc / Cancel against it. */
const SIMULATED_WORK_MS = 1500;

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** One trigger + dialog pair, logging every callback so a missing or extra emit is visible. */
function Demo(props: {
  log: EventLogApi;
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  onConfirm?: () => void | Promise<void>;
}): JSX.Element {
  const [open, setOpen] = createSignal(false);
  return (
    <>
      <button type="button" class="demo-btn" onClick={() => setOpen(true)}>
        {props.label}
      </button>
      <AlertDialog
        open={open()}
        onOpenChange={(next) => {
          props.log.log(`${props.label} · onOpenChange`, next);
          setOpen(next);
        }}
        title={props.title}
        description={props.description}
        confirmLabel={props.confirmLabel}
        destructive={props.destructive}
        onConfirm={props.onConfirm}
        onConfirmError={(error) => props.log.log(`${props.label} · onConfirmError`, String(error))}
      />
    </>
  );
}

/** Mounted only while open: unmounting must still return focus to the trigger. */
function ConditionalDemo(props: { log: EventLogApi }): JSX.Element {
  const [target, setTarget] = createSignal<string | null>(null);
  return (
    <>
      <button type="button" class="demo-btn" onClick={() => setTarget('report.pdf')}>
        Remove file
      </button>
      <Show when={target()}>
        {(name) => (
          <AlertDialog
            open
            onOpenChange={(next) => {
              props.log.log('Remove file · onOpenChange', next);
              if (!next) setTarget(null);
            }}
            title={`Remove ${name()}?`}
            description="The file moves to the trash."
            confirmLabel="Remove"
            destructive
          />
        )}
      </Show>
    </>
  );
}

export function AlertDialogPage(): JSX.Element {
  const log = createEventLog();

  return (
    <>
      <h1>@cujuju/solidjs-alert-dialog</h1>
      <p class="note">
        Confirmation for destructive or irreversible actions, on a native modal{' '}
        <code>&lt;dialog&gt;</code>. Focus lands on <b>Cancel</b> and returns to the trigger on
        close. <b>Esc</b> and Cancel close it; a backdrop click does <b>not</b>. An async{' '}
        <code>onConfirm</code> holds it open with a spinner; while pending, Esc and Cancel are
        ignored.
      </p>
      <Code cap="usage">{`
import { AlertDialog } from '@cujuju/solidjs-alert-dialog';

<AlertDialog
  open={open()}
  onOpenChange={setOpen}
  title="Delete project?"
  description="This permanently removes the project and its files."
  confirmLabel="Delete"
  destructive
  onConfirm={() => api.deleteProject(id)}   // resolve closes, reject stays open
  onConfirmError={(e) => setError(String(e))}
/>
`}</Code>

      <h2>Variants</h2>
      <div class="row">
        <Card cap="destructive, async confirm resolves">
          <Demo
            log={log}
            label="Delete project"
            title="Delete project?"
            description="This permanently removes the project and its 214 files."
            confirmLabel="Delete"
            destructive
            onConfirm={() => wait(SIMULATED_WORK_MS)}
          />
        </Card>
        <Card cap="async confirm rejects (stays open)">
          <Demo
            log={log}
            label="Revoke key"
            title="Revoke API key?"
            description="Apps using this key stop working immediately."
            confirmLabel="Revoke"
            destructive
            onConfirm={() => wait(SIMULATED_WORK_MS).then(() => Promise.reject(new Error('network down')))}
          />
        </Card>
        <Card cap="non-destructive, no onConfirm">
          <Demo
            log={log}
            label="Publish"
            title="Publish to production?"
            description="Visitors see the new version right away."
            confirmLabel="Publish"
          />
        </Card>
        <Card cap="mounted only while open">
          <ConditionalDemo log={log} />
        </Card>
        <Card cap="inside a clipping ancestor">
          <ClipBox>
            <Demo
              log={log}
              label="Discard draft"
              title="Discard draft?"
              description="The top layer escapes overflow: hidden."
              confirmLabel="Discard"
              destructive
            />
          </ClipBox>
        </Card>
      </div>

      <EventLog log={log} hint="A backdrop click must log nothing." />
    </>
  );
}
