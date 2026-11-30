/// <reference types="vite/client" />
import { expandStylesheets, stylesheetImports } from '../../../_shared/testing.js';

export const CSS_SOURCES = import.meta.glob<string>(['../**/*.css', '!../__tests__/**'], {
  query: '?raw', import: 'default', eager: true,
});

const INDEX_SOURCE = import.meta.glob<string>('../index.ts', {
  query: '?raw', import: 'default', eager: true,
});

export const accordionStyles = expandStylesheets(CSS_SOURCES, stylesheetImports(INDEX_SOURCE));

export function stripCssComments(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, '');
}
