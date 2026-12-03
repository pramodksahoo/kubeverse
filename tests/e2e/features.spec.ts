import { expect, test, type Page } from '@playwright/test';

const ROUTES = ['./', '#/play', '#/trace', '#/architecture', '#/rush', '#/atlas', '#/missions', '#/mission/living-cluster', '#/practice'];
const RIGHT = ['kubectl describe pod web-7f9c', 'kubectl logs web-2k4n --previous', 'kubectl describe svc api', 'kubectl set image deployment/web web=nginx:1.27',
  'kubectl rollout undo deployment/web', 'kubectl drain worker-03 --ignore-daemonsets', 'kubectl set resources deployment/web --limits=memory=512Mi', 'argocd app sync shop'];

const bg = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
const themeAttr = (page: Page) => page.evaluate(() => document.documentElement.getAttribute('data-theme'));

test('the theme toggle works on every route and the choice survives reload', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ROUTES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeAttached();
    const from = await themeAttr(page) ?? 'dark', before = await bg(page);
    await page.getByRole('button', { name: from === 'light' ? 'Use dark theme' : 'Use light theme' }).click();
    expect(await themeAttr(page), path).toBe(from === 'light' ? 'dark' : 'light');
    await expect.poll(() => bg(page), { message: path }).not.toBe(before);
  }
  const chosen = await themeAttr(page);
  await page.reload();
  expect(await themeAttr(page)).toBe(chosen);
});

test('a saved theme is applied before the body exists, so it never flashes', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.addInitScript(() => {
    localStorage.setItem('kv-theme', 'light');
    new MutationObserver((_, o) => {
      if (!document.body) return;
      (window as unknown as { firstTheme: string | null }).firstTheme = document.documentElement.getAttribute('data-theme');
      o.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.goto('#/architecture');
  expect(await page.evaluate(() => (window as unknown as { firstTheme: string | null }).firstTheme)).toBe('light');
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();
});

test('with nothing saved the app follows a live system theme change', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('#/trace');
  await expect(page.getByRole('button', { name: 'Use light theme' })).toBeVisible();
  const dark = await bg(page);
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible();
  await expect.poll(() => bg(page)).not.toBe(dark);
  expect(await themeAttr(page)).toBeNull();
});

test('deep links, reload and the back and forward buttons work under the base path', async ({ page, baseURL }) => {
  await page.goto('#/trace');
  expect(page.url()).toBe(new URL('#/trace', baseURL).href);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trace Lab');
  await page.getByRole('link', { name: /Architecture/ }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inside the cluster');
  await page.getByRole('link', { name: /Pager Rush/ }).click();
  await expect(page.getByRole('button', { name: 'Start the rush' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inside the cluster');
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trace Lab');
  await page.goForward();
  await expect(page).toHaveURL(/#\/architecture$/);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inside the cluster');
  await page.getByRole('link', { name: 'KubeVerse home' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pick a line. Ride to the next stop.');
  await page.goto('#/no-such-stop');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Unknown stop');
  await page.getByRole('link', { name: 'Back to the campaign map' }).click();
  await expect(page).toHaveURL(/#\/$/);
});

test('trace lab: pick a sample, replay it to the end and open a station', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('#/trace');
  const list = page.getByRole('navigation', { name: 'Traces' });
  await expect(list).toContainText('None yet.');
  const detail = page.getByRole('region', { name: 'Trace detail' });
  await list.getByRole('button', { name: /^Sample request 4 / }).click();
  await expect(list.getByRole('button', { name: /^Sample request 4 / })).toHaveAttribute('aria-pressed', 'true');
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText('Sample Request #4 · timed out');
  await list.getByRole('button', { name: /^Sample request 3 / }).click();
  await expect(detail.getByRole('heading', { level: 2 })).toHaveText(/^Sample Request #3 · 200 OK$/);
  const scrub = page.getByRole('slider', { name: 'Scrub through the request' });
  await scrub.fill('0');
  await expect(scrub).toHaveAttribute('aria-valuetext', 'hop 1 of 6');
  await detail.getByRole('button', { name: 'Play' }).click();
  await expect(scrub).toHaveAttribute('aria-valuetext', 'end', { timeout: 10_000 });
  await detail.getByRole('button', { name: /^Station 2: / }).click();
  await expect(detail.getByRole('heading', { level: 3, name: /^Station 2: / })).toBeVisible();
  await expect(detail).toContainText('Look for it yourself');
});

test('pager rush: a right answer, a wrong answer, a timeout and running out of error budget', async ({ page }) => {
  await page.clock.install();
  await page.goto('#/rush');
  await page.getByRole('button', { name: 'Start the rush' }).click();
  const opts = page.getByRole('group', { name: 'Your first command' });
  const hearts = (n: number) => expect(page.getByRole('img', { name: `${n} of 3 hearts left` })).toBeVisible();
  const status = page.getByRole('status').locator('.why');
  const pick = async (right: boolean) => {
    const names = await opts.getByRole('button').allInnerTexts();
    const k = names.findIndex(t => RIGHT.some(r => t.includes(r)) === right);
    await opts.getByRole('button').nth(k).click();
  };

  await pick(true);
  await expect(status).toContainText('Right.');
  await hearts(3);
  await expect(opts.locator('.od.ok')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next alert' }).click();

  await pick(false);
  await expect(status).toContainText('Not that one.');
  await hearts(2);
  await expect(opts.locator('.od.no')).toHaveCount(1);
  await expect(opts.locator('.od.ok')).toHaveCount(1);
  await page.getByRole('button', { name: 'Next alert' }).click();

  await expect(page.getByText('12s left')).toBeVisible();
  await page.clock.runFor(5_000);
  await expect(page.getByText('7s left')).toBeVisible();
  await page.clock.runFor(7_000);
  await expect(status).toContainText('Time is up.');
  await hearts(1);
  await page.getByRole('button', { name: 'Next alert' }).click();

  await pick(false);
  await hearts(0);
  await page.getByRole('button', { name: 'See results' }).click();
  await expect(page.getByRole('heading', { name: 'Out of error budget' })).toBeVisible();
  await expect(page.getByText('1 of 6 correct')).toBeVisible();
  await expect(page.getByText('+10 XP')).toBeVisible();
  await expect(page.getByRole('img', { name: '1 of 3 stars' })).toBeVisible();
  await expect(page.locator('.me .xpnum')).toHaveText('10 XP');
});

test('with reduced motion no packet travels; flows show as short static highlights', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.addInitScript(() => {
    const w = window as unknown as { travelled: number };
    w.travelled = 0;
    new MutationObserver(list => { for (const m of list) m.addedNodes.forEach(n => { if (n instanceof Element && n.classList.contains('pkt-glow')) w.travelled++ }) })
      .observe(document, { childList: true, subtree: true });
  });
  await page.goto('#/architecture');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.locator('.pk-chip').first()).toBeAttached({ timeout: 10_000 });
  await expect(page.locator('.ar-count')).toHaveText(/^[4-9] \/ 17$/, { timeout: 20_000 });
  await page.getByRole('link', { name: 'Play', exact: true }).click();
  const box = page.getByRole('textbox', { name: 'Command', exact: true });
  await box.fill('curl http://web');
  await box.press('Enter');
  await expect(page.getByRole('log', { name: 'Terminal output' })).toContainText('$ curl http://web');
  const call = page.getByRole('group', { name: 'Call it' }), term = page.getByRole('region', { name: 'Terminal' });
  await expect.poll(async () => await call.isVisible() || await term.getAttribute('aria-busy') === 'false', { timeout: 20_000 }).toBe(true);
  if (await call.isVisible()) await call.getByRole('button').first().click();
  await expect(term).toHaveAttribute('aria-busy', 'false', { timeout: 20_000 });
  await expect(page.getByRole('log', { name: 'Terminal output' })).toContainText('200');
  expect(await page.evaluate(() => (window as unknown as { travelled: number }).travelled)).toBe(0);
});

test('the app keeps working when localStorage is blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('blocked', 'SecurityError') } });
  });
  await page.emulateMedia({ colorScheme: 'dark' });
  for (const path of ROUTES) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 }).first(), path).toBeAttached();
  }
  await page.goto('#/rush');
  await page.getByRole('button', { name: 'Use light theme' }).click();
  expect(await themeAttr(page)).toBe('light');
  await page.getByRole('button', { name: 'Start the rush' }).click();
  await page.keyboard.press('1');
  await expect(page.getByRole('status').locator('.why')).toBeVisible();
  await page.goto('#/architecture');
  await page.getByRole('group', { name: 'Scenarios' }).getByRole('button', { name: /^Read the cluster/ }).click();
  await expect(page.locator('.ar-dots button')).toHaveCount(4);
  expect(errors).toEqual([]);
});
