/** A missing index or field violates a model invariant. */
export function required<T>(value: T | null | undefined, message = 'Missing pattern data.'): T {
  if (value == null) throw new Error(message);
  return value;
}
