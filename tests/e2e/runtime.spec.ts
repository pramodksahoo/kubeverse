import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mission, capture } from './support';

test('project entry and direct mission load only project assets', async ({ page, baseURL }, info) => {
  const failures: string[] = [];
  const root = new URL(baseURL!);
  page.on('pageerror', error => failures.push(error.message));
  page.on('console', message => { if (message.type() === 'error') failures.push(message.text()); });
  page.on('response', response => { if (response.status() >= 400) failures.push(response.url()); });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.origin !== root.origin || !url.pathname.startsWith(root.pathname)) failures.push(request.url());
  });
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await capture(page, info, 'entry');
  await page.goto(mission);
  await expect(page.getByRole('button', { name: /terminal/i }).first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await capture(page, info, 'mission');
  expect(failures).toEqual([]);
});

test('project entry meets automated WCAG A and AA checks', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(violations.map(v => ({ id: v.id, targets: v.nodes.map(n => n.target) }))).toEqual([]);
});

test('storage write failure keeps the mission interactive with a warning', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Quota exceeded', 'QuotaExceededError'); };
  });
  await page.goto(mission);
  await expect(page.getByRole('button', { name: /terminal/i }).first()).toBeEnabled();
  await expect(page.getByText(/storage|refresh could lose|memory.only/i).first()).toBeVisible();
});

test('SVG resource can be inspected with the keyboard when WebGL is unavailable', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      value: function (type: string, ...args: unknown[]) {
        if (type === 'webgl' || type === 'webgl2' || type === 'experimental-webgl') return null;
        return Reflect.apply(original, this, [type, ...args]);
      },
    });
  });
  await page.goto(mission);
  const node = page.getByRole('group', { name: 'Interactive isometric Kubernetes City' })
    .getByRole('button', { name: /worker-01/i });
  await node.focus();
  await expect(node).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByText(/2000m|2000 m|2 CPU/).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(node).toBeVisible();
});

test('invalid saved data is preserved for explicit recovery', async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem('kubeverse:v1:session', 'broken snapshot');
    sessionStorage.setItem('unrelated-site', 'keep');
  });
  await page.goto(mission);
  await expect(page.getByText(/could not be restored/i).first()).toBeVisible();
  expect(await page.evaluate(() => sessionStorage.getItem('kubeverse:v1:session'))).toBe('broken snapshot');
  expect(await page.evaluate(() => sessionStorage.getItem('unrelated-site'))).toBe('keep');
});

test('3D view falls back to the city after a context loss', async ({ page }, info) => {
  test.skip(info.project.name !== 'chromium', 'WebGL context-loss exercise runs in Chromium.');
  await page.goto(mission);
  await page.getByRole('button', { name: '3D view' }).click();
  const canvas = page.locator('.scene canvas');
  await expect(canvas).toBeVisible();
  await page.waitForFunction(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.scene canvas');
    return canvas?.getContext('webgl2')?.getParameter(WebGL2RenderingContext.CURRENT_PROGRAM) != null;
  });
  await capture(page, info, 'mission-3d');
  await canvas.evaluate(element => {
    const gl = (element as HTMLCanvasElement).getContext('webgl2');
    const extension = gl?.getExtension('WEBGL_lose_context');
    if (!extension) throw new Error('WEBGL_lose_context is unavailable');
    extension.loseContext();
  });
  await expect(page.getByText(/Isometric view active/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Inspect worker-01' })).toBeVisible();
});
