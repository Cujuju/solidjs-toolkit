/** The items row's members in DOM order, as their data-pos values. */
export const rowOrder = (scope: ParentNode): string[] =>
  [...scope.querySelectorAll('.cpnp-items > *')].map(
    (el) => el.getAttribute('data-pos') ?? el.getAttribute('data-placeholder') ?? '?',
  );

export const segBtn = (scope: ParentNode, key: string): HTMLButtonElement =>
  scope.querySelector(`[data-pos="seg-${key}"]`) as HTMLButtonElement;
