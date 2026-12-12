import { expect, test } from '@playwright/test';

test('showing Clear keeps the source under the pointer with a large panel title', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 560 });
  await page.goto('/#/chip-flyout');
  await page.addStyleTag({ content: ':root { --font-size-base: 2rem }' });
  await page.getByRole('button', { name: 'Broker', exact: true }).click();
  const source = page.locator('.cujuju-cf-tabpanel').getByRole('button').first();
  await source.hover();
  const before = await source.boundingBox();
  await source.click();
  await expect(page.getByRole('button', { name: 'Clear', exact: true })).toBeVisible();
  await source.hover();
  expect(await source.boundingBox()).toEqual(before);
});

test('Active has one tab stop and moves focus to a neighbor on removal', async ({ page }) => {
  await page.goto('/#/chip-flyout');
  await page.getByRole('button', { name: 'Broker', exact: true }).click();
  const catalog = page.locator('.cujuju-cf-tabpanel');
  await catalog.getByRole('button', { name: /Schwab/ }).click();
  await catalog.getByRole('button', { name: /Kalshi/ }).click();
  const active = page.getByRole('toolbar').getByRole('button');
  await page.getByRole('searchbox', { name: 'Find active options' }).focus();
  await page.keyboard.press('Tab');
  await expect(active.first()).toBeFocused();
  expect(await active.evaluateAll(chips => chips.map(chip => chip.tabIndex))).toEqual([0, -1]);
  await page.keyboard.press('Space');
  await page.keyboard.press('Space');
  await expect(active).toHaveCount(1);
  await expect(active).toBeFocused();
});

test('fits a near-miss pair, justifies it and keeps the source still while cycling', async ({ page }) => {
  await page.goto('/#/chip-flyout');
  await page.getByRole('button', { name: 'Broker', exact: true }).click();
  const group = page.locator('.cujuju-cf-tabpanel .cujuju-cf-chips').first();
  const chips = group.getByRole('button');

  // Leave room for 8px per side. The original 10px wraps the second chip.
  await group.evaluate(row => {
    const gap = parseFloat(getComputedStyle(row).columnGap);
    const pair = Array.from(row.querySelectorAll('button')).slice(0, 2);
    const sidePadding = 8;
    let width = gap;
    for (const chip of pair) {
      const clone = chip.cloneNode(true) as HTMLButtonElement;
      clone.style.cssText = `position:absolute; width:max-content; padding-inline:${sidePadding}px`;
      row.append(clone);
      width += clone.getBoundingClientRect().width;
      clone.remove();
    }
    row.style.width = `${width}px`;
  });

  const [first, second, last] = await chips.evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().toJSON()));
  expect(second.top).toBe(first.top);
  expect(last.top).toBeGreaterThan(first.top);
  expect(last.width).toBeLessThan(second.right - first.left);
  expect(second.right - first.left).toBeCloseTo(await group.evaluate(row => row.getBoundingClientRect().width));

  const source = chips.first();
  const original = await source.boundingBox();
  const active = page.getByRole('toolbar').getByRole('button');
  await source.click();
  await expect(active).toHaveAccessibleName('Schwab · Equities, included');
  expect(await source.boundingBox()).toEqual(original);
  await active.click();
  await expect(source).toHaveAttribute('data-state', 'excluded');
  expect(await source.boundingBox()).toEqual(original);
  await source.click();
  await expect(active).toHaveCount(0);
  expect(await source.boundingBox()).toEqual(original);
});
