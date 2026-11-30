/** Test lookup by index: fails with the index and length instead of passing `undefined` on. */
export function valueAt<T extends {} | null>(list: ArrayLike<T>, index: number): T {
  const value = list[index];
  if (value === undefined) throw new RangeError(`Expected an element at index ${index} of ${list.length}`);
  return value;
}

/** Test lookup by key or optional read: fails naming `what` instead of passing `undefined` on. */
export function defined<T extends {} | null>(value: T | undefined, what = 'value'): T {
  if (value === undefined) throw new TypeError(`Expected ${what} to be defined`);
  return value;
}

/** Find side-effect stylesheet imports relative to their raw-glob module paths. */
export function stylesheetImports(modules: Record<string, string>): string[] {
  return Object.entries(modules).flatMap(([path, source]) => {
    const directory = path.slice(0, path.lastIndexOf('/') + 1);
    return Array.from(source.matchAll(/^import ['"](\.{1,2}\/[^'"]+\.css)['"];?$/gm),
      (match) => directory + valueAt(match, 1));
  });
}

/** Expand local quoted CSS imports from Vite raw-glob sources in cascade order. */
export function expandStylesheets(sources: Record<string, string>, entries: readonly string[]) {
  const resolve = (path: string, from = 'file:///__tests__/') => new URL(path, from).href;
  const byPath = new Map(Object.entries(sources).map(([path, css]) => [resolve(path), css]));
  const visited = new Set<string>();
  const expand = (path: string, parents: readonly string[]): string => {
    if (parents.includes(path)) throw new Error(`Circular CSS import: ${path}`);
    visited.add(path);
    return defined(byPath.get(path), path).replace(
      /\/\*[\s\S]*?\*\/|^[ \t]*@import\s+(['"])(\.[^'"\n]+\.css)\1[ \t]*;/gm,
      (match, _quote: string | undefined, imported: string | undefined) =>
        imported ? expand(resolve(imported, path), [...parents, path]) : match,
    );
  };
  return {
    css: entries.map((entry) => expand(resolve(entry), [])).join('\n'),
    unloaded: Object.keys(sources).filter((path) => !visited.has(resolve(path))),
  };
}
