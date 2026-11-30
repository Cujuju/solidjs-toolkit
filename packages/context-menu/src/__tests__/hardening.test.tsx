import { describe, it, expect, vi } from 'vitest';
import { createSignal, Show } from 'solid-js';
import { render } from 'solid-js/web';
import { ContextMenu } from '../ContextMenu.js';
import type { ContextMenuEntry } from '../types.js';
import { valueAt } from '../../../_shared/testing.js';
import { flyouts, hover, nextFrame, rootMenu, setupContextMenu, wrappers } from './hardeningFixture.js';

let dispose: (() => void) | null = null;
const { renderMenu } = setupContextMenu(() => dispose, (next) => { dispose = next; });

describe('ContextMenu — slider', () => {
  it('passes a fractional value through when step < 1', () => {
    const onChange = vi.fn();
    renderMenu([
      { slider: true, label: 'Opacity', min: 0, max: 1, step: 0.1, value: () => 0, onChange },
    ]);

    const input = document.querySelector('.cujuju-context-menu-slider') as HTMLInputElement;
    input.value = '0.7';
    input.dispatchEvent(new Event('input', { bubbles: true }));

    expect(onChange).toHaveBeenCalledWith(0.7);
  });
});

describe('ContextMenu — scrollable submenu search', () => {
  it('filters children whose label is JSX by their rendered text', () => {
    renderMenu([
      {
        submenu: true,
        scrollable: true,
        label: 'Series',
        children: [
          { label: <span>AAPL</span>, onClick: () => {} },
          { label: 'MSFT', onClick: () => {} },
        ],
      },
    ]);

    hover(valueAt(wrappers(), 0));
    const search = document.querySelector('.cujuju-context-menu-flyout-search input') as HTMLInputElement;
    search.value = 'aa';
    search.dispatchEvent(new Event('input', { bubbles: true }));

    const labels = Array.from(valueAt(flyouts(), 0).querySelectorAll('.cujuju-context-menu-label')).map(
      (l) => l.textContent,
    );
    expect(labels).toEqual(['AAPL']);
  });

  it('matches number labels and accessor labels (<Show>) by their rendered text', () => {
    dispose = render(() => {
      const items: ContextMenuEntry[] = [
        {
          submenu: true,
          scrollable: true,
          label: 'Series',
          children: [
            { label: 42, onClick: () => {} },
            { label: <Show when={true}>AAPL</Show>, onClick: () => {} },
            { label: 'MSFT', onClick: () => {} },
          ],
        },
      ];
      return <ContextMenu x={10} y={10} onClose={() => {}} items={items} />;
    }, document.body);

    hover(valueAt(wrappers(), 0));
    const search = document.querySelector('.cujuju-context-menu-flyout-search input') as HTMLInputElement;
    const query = (q: string) => {
      search.value = q;
      search.dispatchEvent(new Event('input', { bubbles: true }));
      return Array.from(valueAt(flyouts(), 0).querySelectorAll('.cujuju-context-menu-label')).map(
        (l) => l.textContent,
      );
    };

    expect(query('42')).toEqual(['42']);
    expect(query('aap')).toEqual(['AAPL']);
  });
});

describe('ContextMenu — root positioning', () => {
  it('re-anchors when x/y change without a remount', async () => {
    const [at, setAt] = createSignal({ x: 100, y: 100 });
    dispose = render(
      () => (
        <ContextMenu
          x={at().x}
          y={at().y}
          onClose={() => {}}
          items={[{ label: 'Item', onClick: () => {} }]}
        />
      ),
      document.body,
    );
    await nextFrame();
    expect(rootMenu().style.left).toBe('100px');

    setAt({ x: 700, y: 500 });
    await nextFrame();

    expect(rootMenu().style.left).toBe('700px');
    expect(rootMenu().style.top).toBe('500px');
  });

  it('caps the root menu height so a menu taller than the viewport scrolls', () => {
    renderMenu([{ label: 'Item', onClick: () => {} }]);

    expect(rootMenu().style.maxHeight).not.toBe('');
  });
});

describe('ContextMenu — checked state a11y', () => {
  it('exposes `checked` to assistive tech via aria-pressed', () => {
    renderMenu([
      { label: 'On', onClick: () => {}, checked: true },
      { label: 'Off', onClick: () => {}, checked: false },
      { label: 'Plain', onClick: () => {} },
    ]);

    const items = document.querySelectorAll('.cujuju-context-menu-item');
    expect(valueAt(items, 0).getAttribute('aria-pressed')).toBe('true');
    expect(valueAt(items, 1).getAttribute('aria-pressed')).toBe('false');
    expect(valueAt(items, 2).hasAttribute('aria-pressed')).toBe(false);
  });
});

describe('ContextMenu — slider name', () => {
  it('labels the range input with its visible label', () => {
    renderMenu([{ slider: true, label: 'Opacity', min: 0, max: 100, value: () => 50, onChange: () => {} }]);
    const input = document.querySelector<HTMLInputElement>('input[type="range"]')!;
    const labelId = input.getAttribute('aria-labelledby')!;
    expect(document.getElementById(labelId)?.textContent).toBe('Opacity');
  });
});
