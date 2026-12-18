import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.goto('/#/pattern-workshop');
});

test('selecting a phrase creates editable alternatives and persists them through the dialog', async ({ page }) => {
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  const text = 'please tell me more';
  const field = page.getByLabel('Example message');
  await field.clear();
  await field.fill(text);
  await expect(page.locator('[data-piece]')).toHaveCount(1);
  await field.press('Home');
  for (const _ of 'please tell ') await field.press('ArrowRight');
  for (const _ of 'me') await field.press('Shift+ArrowRight');
  await button('Make block').click();
  const alternative = page.getByLabel('Add word or phrase');
  await expect(alternative).toBeFocused();
  await alternative.fill('us');
  await alternative.press('Enter');
  await expect(page.locator('[data-piece]')).toHaveCount(3);
  await expect(page.locator('svg g[data-tone]')).toHaveCount(3);
  await expect(button('Edit example 2').locator('mark').nth(1)).toHaveText('us');
  await button('Use pattern').click();
  const saved = page.getByLabel('Test the saved pattern');
  for (const word of ['me', 'us', 'them']) {
    await saved.fill(text.replace('me', word));
    await expect(page.getByRole('status')).toHaveText(word === 'them' ? 'No match' : 'Matches');
  }
  await button('Edit blocks').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(button('Remove us')).toBeVisible();
  await button('Remove us').click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await saved.fill('please tell us more');
  await expect(page.getByRole('status')).toHaveText('Matches');
});

test('the footer stays visible and text stays on its baseline at wide and narrow widths', async ({ page }) => {
  for (const width of [1152, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    const content = page.locator('.pw-content');
    const footer = page.locator('.pw-footer');
    const before = await footer.boundingBox();
    await content.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(footer).toBeInViewport({ ratio: 1 });
    expect(await footer.boundingBox()).toEqual(before);
    expect(await content.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0);
    const samples = await page.locator('.pw-tests-sample').evaluateAll((buttons) =>
      buttons.map((button) => {
        const range = document.createRange();
        range.selectNodeContents(button.querySelector('mark')?.firstChild ?? button);
        return { height: button.clientHeight, top: range.getBoundingClientRect().top - button.getBoundingClientRect().top };
      }));
    expect(samples).toHaveLength(3);
    expect(samples[0]).toEqual(samples[2]);
    expect(samples[1]).toEqual(samples[2]);
  }
});
