import { createSignal } from 'solid-js';
import { ColorSwatch, CompactColorPicker, HueSlider, SaturationCanvas, ShadeSlider, hexToHsv, hsvToHex } from '@cujuju/solidjs-color-picker';
import { Card } from '../ui';

export function ColorPickerPage() {
  const [color, setColor] = createSignal('#4285f4');
  const [open, setOpen] = createSignal(true);
  const hsv = () => hexToHsv(color());
  const width = 220;
  const sliderHeight = 16;
  return (
    <>
      <h1>@cujuju/solidjs-color-picker</h1>
      <p class="note">The swatch and inline palette share the same color.</p>
      <Card cap="Popover">
        <ColorSwatch value={color()} onChange={setColor} />
        <code>{color()}</code>
      </Card>
      <Card cap="Inline">
        {open()
          ? <CompactColorPicker value={color()} onChange={setColor} onClose={() => setOpen(false)} />
          : <button onClick={() => setOpen(true)}>Open palette</button>}
      </Card>
      <Card cap="HSV controls">
        <SaturationCanvas width={width} height={120} hue={hsv().h} saturation={hsv().s} value={hsv().v}
          onChange={(s, v) => setColor(hsvToHex({ ...hsv(), s, v }))} />
        <HueSlider width={width} height={sliderHeight} hue={hsv().h}
          onChange={h => setColor(hsvToHex({ ...hsv(), h }))} />
        <ShadeSlider width={width} height={sliderHeight} hue={hsv().h} saturation={hsv().s} value={hsv().v}
          onChange={v => setColor(hsvToHex({ ...hsv(), v }))} />
      </Card>
    </>
  );
}
