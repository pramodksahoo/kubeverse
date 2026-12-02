import { expect, type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export const mission = '#/mission/living-cluster';

export async function capture(page: Page, info: TestInfo, name: string) {
  const dir = process.env.KUBEVERSE_SCREENSHOTS;
  if (!dir || !['chromium', 'mobile'].includes(info.project.name)) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, info.project.name + '-' + name + '.png'), fullPage: true });
}

export async function open(page: Page, hash: string) {
  await page.goto(hash);
  await expect(page.getByText(/state #[0-9a-f]{8}/)).toBeVisible();
  const pause = page.getByRole('button', { name: 'Pause clock' });
  if (await pause.isVisible()) await pause.click();
}

export async function command(page: Page, value: string) {
  const input = page.getByRole('textbox', { name: 'Command' });
  if (!await input.isVisible()) await page.getByRole('button', { name: 'Terminal', exact: true }).click();
  await input.fill(value);
  await input.press('Enter');
  await expect(input).toHaveValue('');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText(value);
}

export async function step(page: Page, count: number) {
  const button = page.getByRole('button', { name: 'Step tick' });
  for (let i = 0; i < count; i++) {
    const before = await page.getByText(/tick \d+/).first().textContent();
    await button.click();
    await expect(page.getByText(/tick \d+/).first()).not.toHaveText(before!);
  }
}

export async function drawer(page: Page, name: string) {
  await page.getByRole('navigation', { name: 'Tools' }).getByRole('button', { name, exact: true }).click();
}
