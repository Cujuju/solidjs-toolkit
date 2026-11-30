/// <reference types="vite/client" />
import { expandStylesheets } from '../../../_shared/testing.js';

export const workspaceStylesheetCss = expandStylesheets(
  import.meta.glob<string>(['../styles.css', '../styles/*.css'], {
    query: '?raw', import: 'default', eager: true,
  }),
  ['../styles.css'],
).css;
