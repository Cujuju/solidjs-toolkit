export const valueCell = (c: ParentNode) => c.querySelector('[data-pos="value"]') as HTMLElement;

// ── Round 2 — defects found in the round-1 fixes ────────────────────────────

export const flush = () => new Promise<void>((r) => setTimeout(r, 0));
