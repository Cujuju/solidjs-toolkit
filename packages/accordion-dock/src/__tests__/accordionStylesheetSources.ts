/// <reference types="vite/client" />
import { defined, expandStylesheets, valueAt } from '../../../_shared/testing.js';

export const CSS_SOURCES = import.meta.glob<string>(['../**/*.css', '!../__tests__/**'], {
  query: '?raw', import: 'default', eager: true,
});

const INDEX_SOURCE = import.meta.glob<string>('../index.ts', {
  query: '?raw', import: 'default', eager: true,
});

const entry = defined(INDEX_SOURCE['../index.ts'], 'index.ts');
const imports = Array.from(entry.matchAll(/^import ['"](\.\/[^'"]+\.css)['"];?$/gm), (m) => valueAt(m, 1));
export const accordionStyles = expandStylesheets(CSS_SOURCES, imports);

export function stripCssComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '');
}
