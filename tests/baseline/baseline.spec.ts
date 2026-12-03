import { expect, test } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const missions = ['living-cluster', 'scale-out', 'packet-patrol', 'rolling-update', 'selector-mismatch', 'first-sync', 'drift-self-heal', 'git-change-prune', 'render-values', 'upgrade-rollback', 'chart-to-cluster', 'sandbox'];
const routes: [string, string][] = [
  ['home', '/'], ['missions', '/missions'], ['practice', '/practice'],
  ...['kubernetes', 'gitops', 'helm', 'integrated'].map(w => ['world-' + w, '/world/' + w] as [string, string]),
  ...missions.map(m => ['mission-' + m, '/mission/' + m] as [string, string]),
];
const sizes = [[1440, 900], [390, 844]] as const;

for (const [name, route] of routes) {
  test(`baseline ${name} loads with HTTP 200 and no console errors`, async ({ page }, info) => {
    const errors: string[] = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    const res = await page.goto('./');
    expect(res?.status()).toBe(200);
    await page.goto('./#' + route);
    await expect(page.locator('main, [role=main]').first()).toBeVisible();
    if (route.startsWith('/mission/')) await expect(page.getByText(/state #[0-9a-f]{8}/)).toBeVisible();
    await page.waitForLoadState('networkidle');
    // Baseline images are a Phase 0 record; regenerate only on purpose with KUBEVERSE_BASELINE_SHOTS=1.
    if (info.project.name === 'chromium' && process.env.KUBEVERSE_BASELINE_SHOTS === '1') {
      const dir = join('tests', 'baseline', 'screenshots');
      await mkdir(dir, { recursive: true });
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(150);
        await page.screenshot({ path: join(dir, `${name}-${width}x${height}.png`), fullPage: true });
      }
    }
    expect(errors).toEqual([]);
  });
}
