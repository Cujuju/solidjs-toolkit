import { createSignal, For } from 'solid-js';
import { createReorderGrid, createReorderList } from '@cujuju/solidjs-reorder-list';
import '@cujuju/solidjs-reorder-list/css';
import { Card } from '../ui';

function Sortable(props: { grid: boolean }) {
  const [ids, setIds] = createSignal(['Mercury', 'Venus', 'Earth', 'Mars', 'Jupiter', 'Saturn']);
  const createReorder = props.grid ? createReorderGrid : createReorderList;
  const drag = createReorder({
    ids,
    onReorder(from, to) {
      const next = ids().slice();
      const [moved] = next.splice(from, 1);
      if (moved === undefined) return;
      next.splice(to, 0, moved);
      setIds(next);
    },
  });
  return (
    <div style={{ display: 'grid', 'grid-template-columns': props.grid ? 'repeat(3, 1fr)' : '1fr' }}>
      <For each={ids()}>{id =>
        <div {...drag.itemProps(id)} class="card" style={{ cursor: 'grab', 'touch-action': 'none' }}>{id}</div>
      }</For>
    </div>
  );
}

export function ReorderListPage() {
  return (
    <>
      <h1>@cujuju/solidjs-reorder-list</h1>
      <p class="note">Drag a planet to move it. On touch screens, hold before dragging.</p>
      <Card cap="List"><Sortable grid={false} /></Card>
      <Card cap="Grid"><Sortable grid /></Card>
    </>
  );
}
