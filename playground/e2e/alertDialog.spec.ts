import { test, expect, type Page } from '@playwright/test';

/**
 * AlertDialog against the real platform `<dialog>`: Esc's `cancel` event, the top layer, and
 * native focus handling. The vitest suite runs on a jsdom stub of these.
 */

const DELETE_TRIGGER = 'Delete project';
const PUBLISH_TRIGGER = 'Publish';

test.beforeEach(async ({ page }) => {
  await page.goto('/#/alert-dialog');
});

function dialogNamed(page: Page, name: string) {
  return page.getByRole('alertdialog', { name });
}

test('opens modally with focus on Cancel, and Esc returns focus to the trigger', async ({ page }) => {
  const trigger = page.getByRole('button', { name: PUBLISH_TRIGGER, exact: true });
  await trigger.click();
  const dialog = dialogNamed(page, 'Publish to production?');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(':modal'))).toBe(true);
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
});

test('unmounting it while open returns focus to the trigger', async ({ page }) => {
  // Solid runs cleanup before detaching the node, while the modal still makes the trigger inert.
  const trigger = page.getByRole('button', { name: 'Remove file', exact: true });
  await trigger.focus();
  await page.keyboard.press('Enter');
  const dialog = dialogNamed(page, 'Remove report.pdf?');
  await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('a backdrop click does not close it', async ({ page }) => {
  await page.getByRole('button', { name: PUBLISH_TRIGGER, exact: true }).click();
  const dialog = dialogNamed(page, 'Publish to production?');
  await expect(dialog).toBeVisible();
  // Top-left corner of the viewport is backdrop, outside the centred dialog.
  await page.mouse.click(2, 2);
  await expect(dialog).toBeVisible();
});

test('an async confirm stays open while pending, then closes', async ({ page }) => {
  await page.getByRole('button', { name: DELETE_TRIGGER, exact: true }).click();
  const dialog = dialogNamed(page, 'Delete project?');
  const confirm = dialog.getByRole('button', { name: 'Delete' });
  await confirm.click();
  await expect(dialog).toHaveAttribute('aria-busy', 'true');
  await expect(confirm).toHaveAttribute('data-pending', '');
  await expect(confirm).toBeFocused();
  await expect(dialog).toBeHidden();
});
