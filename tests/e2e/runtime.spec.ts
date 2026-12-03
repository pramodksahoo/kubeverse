import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { capture, command, mission, open } from './support';

test('atlas and direct mission load only project assets', async ({ page, baseURL }, info) => {
  const failures: string[] = [];
  const root = new URL(baseURL!);
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.protocol === 'data:' || url.protocol === 'blob:') return;
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) failures.push(request.url());
  });
  await page.goto('#/atlas');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Operate a living platform');
  await capture(page, info, 'atlas');
  await open(page, mission);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'mission');
  expect(failures).toEqual([]);
});

for (const theme of ['dark', 'light'] as const) {
  for (const [name, path] of [['atlas', '#/atlas'], ['mission stage', mission], ['practice', '#/practice']]) {
    test(`${name} meets automated WCAG A and AA checks in the ${theme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: theme });
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      if (path === mission) await expect(page.getByText(/state #[0-9a-f]{8}/)).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
      expect(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
    });
  }
}

test('theme toggle overrides the system preference and survives reload', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();
});

test('storage write failure keeps the mission interactive with a warning', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
  });
  await open(page, mission);
  await command(page, 'kubectl get nodes');
  await expect(page.getByRole('alert').filter({ hasText: /storage is unavailable/i })).toBeVisible();
});

test('invalid saved data is preserved for explicit recovery', async ({ page }) => {
  await page.addInitScript(() => {
    if (!sessionStorage.getItem('seeded')) {
      sessionStorage.setItem('seeded', '1');
      sessionStorage.setItem('kubeverse:v2:session', 'broken snapshot');
      sessionStorage.setItem('unrelated-site', 'keep');
    }
  });
  await open(page, mission);
  await expect(page.getByRole('alert').filter({ hasText: /could not be restored/i })).toBeVisible();
  await command(page, 'kubectl get nodes');
  expect(await page.evaluate(() => sessionStorage.getItem('kubeverse:v2:session'))).toBe('broken snapshot');
  expect(await page.evaluate(() => sessionStorage.getItem('unrelated-site'))).toBe('keep');
});

test('map objects are keyboard-inspectable and the inspector runs a real command', async ({ page }) => {
  await open(page, mission);
  const node = page.getByRole('group', { name: 'Kubernetes City map' }).getByRole('button', { name: /^Node worker-01 / });
  await node.focus();
  await page.keyboard.press('Enter');
  const inspector = page.getByRole('region', { name: /Inspector/ });
  await expect(inspector).toContainText('kubectl describe node worker-01');
  await expect(inspector).toContainText(/cpu:\s+1000m/);
  await page.keyboard.press('Escape');
  await expect(inspector).toBeHidden();
});

test('3D view falls back to the 2.5D city when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        if (type.includes('webgl')) return null;
        return Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await open(page, mission);
  await page.getByRole('tab', { name: '3D city' }).click();
  await expect(page.getByText(/WebGL is unavailable here/)).toBeVisible();
  await expect(page.getByRole('group', { name: 'Kubernetes City map' })).toBeVisible();
});
