import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const WIN = ['kubectl get pods -o wide', 'curl http://web', 'curl http://web', 'kubectl scale deployment web --replicas=4', 'curl http://web', 'curl http://web',
  'kubectl get nodes', 'kubectl drain worker-01', 'curl http://web', 'curl http://web', 'curl http://web'];

async function run(page: Page, cmd: string) {
  const term = page.getByRole('region', { name: 'Terminal' });
  const call = page.getByRole('group', { name: 'Call it' });
  await page.getByRole('textbox', { name: 'Command' }).fill(cmd);
  await page.getByRole('textbox', { name: 'Command' }).press('Enter');
  await expect.poll(async () => await call.isVisible() || await term.getAttribute('aria-busy') === 'false', { timeout: 30_000 }).toBe(true);
  if (await call.isVisible()) {
    await call.getByRole('button').first().click();
    await expect(term).toHaveAttribute('aria-busy', 'false', { timeout: 30_000 });
  }
}

test('campaign to a won night shift earns XP and badges that survive reload', async ({ page }) => {
  test.setTimeout(120_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pick a line. Ride to the next stop.');
  await page.getByRole('button', { name: 'Start the shift' }).first().click();
  await expect(page).toHaveURL(/#\/play$/);
  await page.getByRole('button', { name: '2×' }).click();
  for (const cmd of WIN.slice(0, 4)) await run(page, cmd);
  await expect(page.getByRole('alert').filter({ hasText: 'Pager' })).toBeVisible();

  // The shift lives in this tab: reload mid-incident and carry on.
  await page.reload();
  await expect(page.getByRole('log', { name: 'Terminal output' })).toContainText('Shift restored');
  for (const cmd of WIN.slice(4)) await run(page, cmd);

  const won = page.getByRole('dialog', { name: 'Shift complete' });
  await expect(won).toBeVisible();
  await expect(won.getByRole('img', { name: '3 of 3 stars' })).toBeVisible();
  const xp = Number((await page.locator('.me .xpnum').first().textContent())!.replace(/\D/g, ''));
  expect(xp).toBeGreaterThan(100);

  await page.reload();
  await expect(page.getByRole('dialog', { name: 'Shift complete' })).toBeVisible();
  await won.getByRole('link', { name: 'Review traces' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trace Lab');
  await expect(page.getByRole('navigation', { name: 'Traces' }).getByRole('button', { name: /^Request \d+ / })).toHaveCount(7);
  await page.getByRole('button', { name: /Station 4: kube-proxy/ }).click();
  await expect(page.getByRole('heading', { name: 'Station 4: kube-proxy' })).toBeVisible();

  await page.getByRole('link', { name: 'Campaign' }).click();
  await expect(page.locator('.bd.on')).not.toHaveCount(0);
  await expect(page.getByRole('img', { name: '3 of 3 stars' }).first()).toBeVisible();
  // Progress is profile-wide: a fresh tab in the same browser keeps it.
  const other = await page.context().newPage();
  await other.goto('./');
  await expect(other.locator('.me .xpnum')).toHaveText(`${xp} XP`);
});

test('a risky drain during the incident costs a heart and is explained', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('#/play');
  await page.getByRole('button', { name: '2×' }).click();
  for (const cmd of WIN.slice(0, 4)) await run(page, cmd);
  await run(page, 'kubectl drain worker-02');
  await expect(page.getByRole('img', { name: '2 of 3 hearts left' })).toBeVisible();
  await run(page, 'kubectl exec web -- sh');
  await expect(page.getByRole('log', { name: 'Terminal output' })).toContainText('does not support');
});

test('pager rush is keyboard playable and scores honestly', async ({ page }) => {
  await page.goto('#/rush');
  await page.getByRole('button', { name: 'Start the rush' }).click();
  for (let i = 0; i < 6; i++) {
    const group = page.getByRole('group', { name: 'Your first command' });
    await expect(group).toBeVisible();
    await page.keyboard.press('1');
    await expect(page.getByRole('status').locator('.why')).toBeVisible();
    const next = page.getByRole('button', { name: /Next alert|See results/ });
    await expect(next).toBeFocused();
    const last = (await next.textContent()) === 'See results';
    await next.click();
    if (last) break;
  }
  await expect(page.getByRole('heading', { name: /Rush complete|Out of error budget/ })).toBeVisible();
  await expect(page.getByText(/\d of 6 correct/)).toBeVisible();
});

for (const theme of ['dark', 'light'] as const) {
  for (const [name, path] of [['campaign', './'], ['play', '#/play'], ['trace lab', '#/trace'], ['pager rush', '#/rush'], ['architecture', '#/architecture']]) {
    test(`${name} meets automated WCAG A and AA checks in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
    });
  }
}

for (const width of [1440, 1024, 768, 390]) {
  test(`game screens have no horizontal scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of ['./', '#/play', '#/trace', '#/rush', '#/architecture']) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), { message: path }).toBe(true);
    }
  });
}

test('every route loads with a clean console and only project requests', async ({ page, baseURL }) => {
  test.setTimeout(60_000);
  const failures: string[] = [];
  const root = new URL(baseURL!);
  page.on('pageerror', e => failures.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') failures.push(`${m.type()}: ${m.text()}`) });
  page.on('response', r => { if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`) });
  page.on('request', r => {
    const u = new URL(r.url());
    if (u.protocol !== 'data:' && u.protocol !== 'blob:' && (u.origin !== root.origin || !u.pathname.startsWith(root.pathname))) failures.push('third party: ' + r.url());
  });
  for (const path of ['./', '#/play', '#/trace', '#/architecture', '#/rush', '#/atlas', '#/missions', '#/world/kubernetes', '#/mission/living-cluster', '#/practice', '#/tokens', '#/nowhere']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeAttached();
  }
  await page.goto('#/architecture');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByRole('link', { name: /Trace Lab/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trace Lab');
  expect(failures).toEqual([]);
});
