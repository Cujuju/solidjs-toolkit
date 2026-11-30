export function findChip(): HTMLButtonElement {
  const el = document.querySelector<HTMLButtonElement>('button.ctc-chip');
  if (!el) throw new Error('expected .ctc-chip');
  return el;
}
