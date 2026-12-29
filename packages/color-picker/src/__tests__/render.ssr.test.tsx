import { renderToString } from 'solid-js/web';
import { expect, it } from 'vitest';
import { ColorSwatch, CompactColorPicker, HueSlider, SaturationCanvas, ShadeSlider } from '../index.js';

const picker = { value: '#336699', onChange: () => {}, onClose: () => {} };
const canvas = { width: 120, height: 80, hue: 210, saturation: 50, value: 60, onChange: () => {} };

it('renders the closed swatch and open picker without a document', () => {
  expect(renderToString(() => <ColorSwatch {...picker} />)).toContain('button');
  expect(renderToString(() => <CompactColorPicker {...picker} />)).toContain('dialog');
});

it('renders each canvas control on the server', () => {
  expect(renderToString(() => <SaturationCanvas {...canvas} />)).toContain('<canvas');
  expect(renderToString(() => <HueSlider {...canvas} />)).toContain('<canvas');
  expect(renderToString(() => <ShadeSlider {...canvas} />)).toContain('<canvas');
});
