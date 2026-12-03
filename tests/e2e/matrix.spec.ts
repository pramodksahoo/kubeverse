import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Phase 6 gate: every route × viewport × theme in each desktop engine.
// Screenshots land in test-results/matrix/ for manual review.
const ROUTES: [string, string][] = [
  ['campaign', './'], ['play', '#/play'], ['trace', '#/trace'], ['rush', '#/rush'], ['architecture', '#/architecture'],
  ['atlas', '#/atlas'], ['missions', '#/missions'], ['world', '#/world/kubernetes'], ['mission', '#/mission/living-cluster'],
  ['practice', '#/practice'], ['tokens', '#/tokens'],
];
const VIEWPORTS = [[1440, 900], [1024, 768], [390, 844]] as const;

for (const [w, h] of VIEWPORTS) for (const theme of ['dark', 'light'] as const) {
  test(`matrix ${w}x${h} ${theme}: no overflow, no serious axe issues`, async ({ page }, info) => {
    test.skip(info.project.name === 'mobile', 'the mobile project already runs at 390 px; the matrix covers desktop engines');
    test.setTimeout(180_000);
    await page.setViewportSize({ width: w, height: h });
    await page.addInitScript(t => { try { localStorage.setItem('kv-theme', t) } catch { /* blocked */ } }, theme);
    const problems: string[] = [];
    for (const [name, path] of ROUTES) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      await expect(page.locator('main[aria-busy="true"]')).toHaveCount(0);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      await page.waitForTimeout(400);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) problems.push(`${name}: horizontal overflow ${over}px`);
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      for (const v of violations) if (v.impact === 'serious' || v.impact === 'critical')
        problems.push(`${name}: ${v.id} (${v.impact}) ${v.nodes.slice(0, 3).map(n => n.target.join(' ')).join(' | ')}`);
      await page.screenshot({ path: `test-results/matrix/${info.project.name}-${w}-${theme}-${name}.png`, fullPage: true });
    }
    expect(problems).toEqual([]);
  });
}
