import { expect, test } from '@playwright/test';

test('head links the favicon set, manifest and social card, and every brand asset is served', async ({ page, request }) => {
  await page.goto('./');
  const head = page.locator('head');
  await expect(head.locator('link[rel=icon][type="image/svg+xml"]')).toHaveAttribute('href', /brand\/favicon\.svg$/);
  await expect(head.locator('link[rel=icon][sizes="48x48"]')).toHaveAttribute('href', /brand\/favicon\.ico$/);
  await expect(head.locator('link[rel=apple-touch-icon]')).toHaveAttribute('href', /brand\/apple-touch-icon\.png$/);
  await expect(head.locator('meta[property="og:image"]')).toHaveAttribute('content', 'https://pramodksahoo.github.io/kubeverse/brand/og-image.png');
  const manifestHref = await head.locator('link[rel=manifest]').getAttribute('href');
  const manifest = await (await request.get(new URL(manifestHref!, page.url()).href)).json();
  expect(manifest.icons.map((i: { src: string }) => i.src)).toContain('brand/icon-maskable-512.png');
  for (const file of ['favicon.svg', 'favicon.ico', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'og-image.png',
    'logo-mark.svg', 'logo-lockup-horizontal.svg', 'logo-lockup-stacked.svg', 'logo-mono.svg']) {
    expect((await request.get(new URL('brand/' + file, page.url()).href)).status(), file).toBe(200);
  }
  expect(await page.locator('img[src*="mark.svg"]').count()).toBe(0);
});

test('header logo is a named home link that follows the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('./#/practice');
  const home = page.getByRole('link', { name: 'KubeVerse home' });
  await expect(home).toBeVisible();
  const ink = () => home.locator('path').first().evaluate(el => getComputedStyle(el).stroke);
  const dark = await ink();
  await page.getByRole('button', { name: 'Use light theme' }).click();
  await expect.poll(ink).not.toBe(dark);
  await home.click();
  await expect(page).toHaveURL(/#\/$/);
});

test('logo stations do not animate with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./');
  const names = await page.locator('.kv-logo .kv-term').evaluateAll(els => els.map(el => getComputedStyle(el).animationName));
  expect(names.length).toBe(3);
  expect(names.every(n => n === 'none')).toBe(true);
});
