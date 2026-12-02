import { type Page, type TestInfo } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

export const mission = '#/world/kubernetes/mission/living-cluster';

export async function capture(page: Page, info: TestInfo, name: string) {
  const dir = process.env.KUBEVERSE_SCREENSHOTS;
  if (!dir || !['chromium', 'mobile'].includes(info.project.name)) return;
  await mkdir(dir, { recursive: true });
  await page.screenshot({ path: join(dir, info.project.name + '-' + name + '.png'), fullPage: true });
}
