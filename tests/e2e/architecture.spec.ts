import { expect, test, type Page } from '@playwright/test';

const map = (page: Page) => page.getByRole('group', { name: 'Kubernetes architecture map' });
const count = (page: Page) => page.locator('.ar-count');
const state = (page: Page) => page.getByRole('region', { name: 'Cluster state' });
const narrator = (page: Page) => page.getByRole('region', { name: 'Narrator' });
const stepDone = (page: Page) => page.locator('.ar-dots button[aria-current="step"].on');
const rows = async (page: Page) => (await state(page).locator('tbody tr').allInnerTexts()).map(r => r.replace(/\s+/g, ' ').trim());

async function open(page: Page) {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('#/architecture');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Inside the cluster');
  await page.getByRole('group', { name: 'Speed' }).getByRole('button', { name: '2×' }).click();
}

async function finish(page: Page, title: RegExp, steps: number) {
  await page.getByRole('group', { name: 'Scenarios' }).getByRole('button', { name: title }).click();
  await expect(page.locator('.ar-dots button')).toHaveCount(steps);
  await page.getByRole('button', { name: new RegExp(`^Step ${steps}: `) }).click();
  await expect(count(page)).toHaveText(`${steps} / ${steps}`);
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible({ timeout: 20_000 });
}

test('Create a Deployment plays start to finish: three Pods Running on two nodes', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await expect(state(page)).toContainText('No Pods yet');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await expect(narrator(page)).toContainText('Step 1 of 17');
  await expect(narrator(page)).toContainText('Step 8 of 17', { timeout: 60_000 });
  await expect(page.getByRole('button', { name: 'Replay' })).toBeVisible({ timeout: 90_000 });
  await expect(count(page)).toHaveText('17 / 17');
  expect(await rows(page)).toEqual(['web-4glq worker-01 Running', 'web-x7m2 worker-01 Running', 'web-k9d3 worker-02 Running']);
  await expect(state(page)).toContainText('wants 3, ready 3');
  await expect(state(page)).toContainText('deployments/default/web');
  await expect(map(page).locator('.pod')).toHaveCount(3);
});

const ENDS: [RegExp, number, string[], string][] = [
  [/^Scale up/, 7, ['web-4glq worker-01 Running', 'web-x7m2 worker-01 Running', 'web-k9d3 worker-02 Running', 'web-t5hc worker-02 Running', 'web-r8vn worker-02 Running'], 'wants 5, ready 5'],
  [/^Delete a Pod/, 8, ['web-4glq worker-01 Running', 'web-k9d3 worker-02 Running', 'web-t5hc worker-02 Running'], 'wants 3, ready 3'],
  [/^Read the cluster/, 4, ['web-4glq worker-01 Running', 'web-x7m2 worker-01 Running', 'web-k9d3 worker-02 Running'], 'wants 3, ready 3'],
  [/^Read container logs/, 6, ['web-4glq worker-01 Running', 'web-x7m2 worker-01 Running', 'web-k9d3 worker-02 Running'], 'wants 3, ready 3'],
  [/^Traffic from the internet/, 9, ['web-4glq worker-01 Running', 'web-x7m2 worker-01 Running', 'web-k9d3 worker-02 Running'], 'wants 3, ready 3'],
  [/^Heartbeats and node failure/, 6, ['web-k9d3 worker-02 Running', 'web-t5hc worker-02 Running', 'web-r8vn worker-02 Running'], 'wants 3, ready 3'],
];

test('every other scenario ends in its expected cluster state', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  for (const [title, n, want, dep] of ENDS) {
    await finish(page, title, n);
    expect(await rows(page), String(title)).toEqual(want);
    await expect(state(page)).toContainText(dep);
  }
  await expect(map(page)).toHaveAccessibleDescription(/worker-01 not reporting/);
});

test('node failure shows Unknown before eviction, and stepping back replays the same state', async ({ page }) => {
  await open(page);
  await page.getByRole('group', { name: 'Scenarios' }).getByRole('button', { name: /^Heartbeats/ }).click();
  await page.getByRole('button', { name: /^Step 3: / }).click();
  await expect(stepDone(page)).toHaveCount(1, { timeout: 20_000 });
  const silent = await rows(page);
  expect(silent).toEqual(['web-4glq worker-01 Unknown', 'web-x7m2 worker-01 Unknown', 'web-k9d3 worker-02 Running']);
  await expect(map(page).locator('.pod.unk')).toHaveCount(2);
  await page.getByRole('button', { name: /^Step 5: / }).click();
  await expect(stepDone(page)).toHaveCount(1, { timeout: 20_000 });
  expect(await rows(page)).toEqual(['web-k9d3 worker-02 Running']);
  await page.getByRole('button', { name: /^Step 3: / }).click();
  await expect(stepDone(page)).toHaveCount(1, { timeout: 20_000 });
  expect(await rows(page)).toEqual(silent);
});

test('keyboard steps, plays and pauses; arrows in the command box do not step', async ({ page }) => {
  await open(page);
  await page.getByRole('heading', { level: 1 }).click();
  await page.keyboard.press('ArrowRight');
  await expect(count(page)).toHaveText('1 / 17');
  await expect(narrator(page)).toContainText('kubectl turns your YAML into a REST call');
  await page.keyboard.press('ArrowRight');
  await expect(count(page)).toHaveText('2 / 17');
  await page.keyboard.press('ArrowLeft');
  await expect(count(page)).toHaveText('1 / 17');
  await page.keyboard.press('ArrowLeft');
  await expect(count(page)).toHaveText('17 steps');
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();
  await page.keyboard.press(' ');
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  // Pause either cancels the pending first step or lets the running one finish; let it settle.
  await page.waitForTimeout(800);
  await page.getByRole('textbox', { name: 'kubectl command' }).focus();
  const before = await count(page).textContent();
  await page.keyboard.press('ArrowRight');
  await expect(count(page)).toHaveText(before!);
});

test('typed commands map to the nearest scenario and say what differs', async ({ page }) => {
  await open(page);
  const box = page.getByRole('textbox', { name: 'kubectl command' });
  const scen = page.getByRole('group', { name: 'Scenarios' });
  await box.fill('kubectl scale deploy web --replicas=7');
  await box.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'scales web from 3 to 5' })).toBeVisible();
  await expect(scen.getByRole('button', { name: /^Scale up/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(box).toHaveValue('kubectl scale deployment web --replicas=5');
  await box.fill('kubectl get pods');
  await box.press('Enter');
  await expect(scen.getByRole('button', { name: /^Read the cluster/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.ar-note')).toBeEmpty();
  await box.fill('helm install web ./chart');
  await box.press('Enter');
  await expect(page.getByRole('status').filter({ hasText: 'not part of this simulation' })).toBeVisible();
  await expect(scen.getByRole('button', { name: /^Read the cluster/ })).toHaveAttribute('aria-pressed', 'true');
});

test('inspector explains a component and lights its connections; lens and port toggles work', async ({ page }) => {
  await open(page);
  const api = map(page).getByRole('button', { name: /^kube-apiserver/ });
  await api.focus();
  await page.keyboard.press('Enter');
  await expect(api).toHaveAttribute('aria-pressed', 'true');
  const insp = page.getByRole('region', { name: 'Inspector' });
  await expect(insp).toContainText('6443 HTTPS');
  await expect(insp).toContainText('only component that reads and writes etcd');
  expect(await map(page).locator('path.ae.hl').count()).toBeGreaterThan(5);
  await insp.getByRole('button', { name: 'etcd' }).click();
  await expect(insp).toContainText('2379 clients, 2380 peers');
  expect(await map(page).locator('path.ae.hl').count()).toBe(1);
  await insp.getByRole('button', { name: 'Clear' }).click();
  await expect(map(page).locator('path.ae.hl')).toHaveCount(0);

  await page.getByRole('group', { name: 'Connection lens' }).getByRole('button', { name: 'Network' }).click();
  await expect(map(page)).toHaveClass(/lens-n/);
  const ports = page.getByRole('button', { name: 'Ports and protocols' });
  await ports.click();
  await expect(ports).toHaveAttribute('aria-pressed', 'false');
  await expect(map(page)).toHaveClass(/no-lab/);
  await expect(map(page).locator('.el').first()).toBeHidden();
});

test('switching scenario or leaving the route cancels every running animation', async ({ page }) => {
  await page.goto('#/architecture');
  await page.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(map(page).locator('.pkts > *').first()).toBeAttached({ timeout: 10_000 });
  await page.getByRole('group', { name: 'Scenarios' }).getByRole('button', { name: /^Read the cluster/ }).click();
  await expect(narrator(page)).toContainText('Read the cluster');
  await expect(page.locator('.ar-dots button')).toHaveCount(4);
  await page.getByRole('link', { name: /Campaign/ }).click();
  await expect(page).toHaveURL(/#\/$/);
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.waitForTimeout(1500);
  expect(errors).toEqual([]);
  await expect(page.locator('.pkts')).toHaveCount(0);
});
