/** Snapshot lookup by index: fails with the index and length instead of passing `undefined` on. */
export function valueAt<T>(list: ArrayLike<T>, index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`Expected an element at index ${index} of ${list.length}`);
  return value;
}
