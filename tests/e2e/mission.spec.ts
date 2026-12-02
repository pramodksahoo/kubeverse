import { expect, test } from '@playwright/test';
import { capture, command, drawer, mission, open, step } from './support';

test('living cluster: deploy, break a worker, recover and resume after reload', async ({ page }, info) => {
  await open(page, mission);
  await command(page, 'kubectl get nodes');
  await command(page, 'kubectl create deployment web --image=nginx:1.27 --replicas=3');
  await step(page, 6);
  await command(page, 'kubectl expose deployment web --port=80');
  await command(page, 'curl http://web');
  const log = page.getByRole('log', { name: 'Terminal transcript' });
  await expect(log).toContainText('HTTP/1.1 200 OK');
  await capture(page, info, 'ready');
  await drawer(page, 'Faults');
  await page.getByRole('button', { name: 'Inject' }).click();
  await expect(page.getByText('active', { exact: true })).toBeVisible();
  await step(page, 2);
  await command(page, 'kubectl get nodes');
  await expect(log).toContainText(/worker-01\s+NotReady/);
  await step(page, 6);
  await command(page, 'curl http://web');
  await expect(page.getByRole('heading', { name: 'Mission complete' })).toBeVisible();
  await expect(page.getByText('8/8 objectives')).toBeVisible();
  await capture(page, info, 'recovered');
  const hash = await page.getByText(/state #[0-9a-f]{8}/).textContent();
  await page.reload();
  await expect(page.getByText('8/8 objectives')).toBeVisible();
  await expect(page.getByText(/state #[0-9a-f]{8}/)).toHaveText(hash!);
});

test('alternate valid command satisfies the same objective', async ({ page }) => {
  await open(page, mission);
  await command(page, 'kubectl get nodes');
  await command(page, 'kubectl apply -f deployment.yaml');
  await step(page, 6);
  await expect(page.getByText('2/8 objectives')).toBeVisible();
  await command(page, 'kubectl apply -f service.yaml');
  await expect(page.getByText('3/8 objectives')).toBeVisible();
});

test('unsupported commands fail explicitly and change nothing', async ({ page }) => {
  await open(page, mission);
  const state = async () => (await page.getByText(/state #[0-9a-f]{8}/).textContent())!.match(/#[0-9a-f]{8}/)![0];
  const before = await state();
  await command(page, 'rm -rf /');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText(/not (available|supported)|unknown command|command not found/i);
  expect(await state()).toBe(before);
});

test('rewinding and acting asks before discarding later operations', async ({ page }) => {
  await open(page, mission);
  await command(page, 'kubectl create deployment web --image=nginx:1.27 --replicas=3');
  const timeline = page.getByRole('slider', { name: 'Timeline position (operations)' });
  await timeline.focus();
  await page.keyboard.press('Home');
  await expect(timeline).toHaveValue('0');
  page.once('dialog', d => d.dismiss());
  await page.getByRole('button', { name: 'Step tick' }).click();
  await expect(timeline).toHaveAttribute('max', '1');
  page.once('dialog', d => d.accept());
  await page.getByRole('button', { name: 'Step tick' }).click();
  await expect(timeline).toHaveValue('1');
  await command(page, 'kubectl get deploy');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText('No resources found');
});

test('what-if compares a branch without touching the live world', async ({ page }) => {
  await open(page, '#/mission/scale-out');
  const before = await page.getByText(/state #[0-9a-f]{8}/).textContent();
  await drawer(page, 'What-if');
  await page.getByRole('textbox', { name: /commands/i }).fill('kubectl scale deployment web --replicas=5');
  await page.getByRole('button', { name: 'Compare branches' }).click();
  const table = page.getByRole('table');
  await expect(table).toContainText(/difference/);
  await expect(table.locator('tr.changed').first()).toBeVisible();
  await expect(page.getByText(/state #[0-9a-f]{8}/)).toHaveText(before!);
});

test('editor saves a file into the virtual workspace and kubectl applies it', async ({ page }) => {
  await open(page, '#/mission/sandbox');
  await drawer(page, 'Files');
  await page.getByRole('combobox', { name: 'File' }).selectOption('/workspace/deployment.yaml');
  const editor = page.getByRole('textbox', { name: /Editing .*deployment\.yaml/ });
  await editor.click();
  await page.keyboard.press('ControlOrMeta+End');
  await page.keyboard.type('\n# edited in KubeVerse');
  await page.getByRole('button', { name: 'Save file' }).click();
  await page.getByRole('button', { name: 'Apply with kubectl' }).click();
  const input = page.getByRole('textbox', { name: 'Command' });
  await expect(input).toHaveValue('kubectl apply -f deployment.yaml');
  await input.press('Enter');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText(/deployment\.apps\/web (created|configured)/);
  await command(page, 'cat deployment.yaml');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText('# edited in KubeVerse');
});

test('gitops railway reports drift and self-heal reverts it', async ({ page }, info) => {
  await open(page, '#/mission/drift-self-heal');
  await command(page, 'kubectl scale deployment web --replicas=5');
  await step(page, 1);
  const map = page.getByRole('group', { name: 'GitOps Railway map' });
  await expect(map.getByText('OutOfSync')).toBeVisible();
  await command(page, 'argocd app set shop --self-heal');
  await step(page, 8);
  await expect(map.getByText('Synced').first()).toBeVisible();
  await command(page, 'kubectl get deploy web');
  await expect(page.getByRole('log', { name: 'Terminal transcript' })).toContainText(/web\s+2\/2/);
  await capture(page, info, 'railway');
});

test('helm factory shows value provenance from a real render', async ({ page }, info) => {
  await open(page, '#/mission/render-values');
  await command(page, 'helm template web charts/web -f values-prod.yaml --set image.tag=1.28');
  const map = page.getByRole('group', { name: 'Helm Factory map' });
  await expect(map.getByText(/image\.tag = 1\.28/)).toBeVisible();
  await capture(page, info, 'factory');
});

test('practice grade is retained on reload and retry starts fresh', async ({ page }, info) => {
  await page.goto('#/practice');
  const submit = page.getByRole('button', { name: /Submit for grading/ });
  await page.getByRole('radio', { name: 'Only the Ready Pod' }).check();
  await expect(submit).toBeDisabled();
  for (const group of await page.locator('fieldset.question').all()) {
    const inputs = group.locator('input');
    if (!await group.locator('input:checked').count()) await inputs.first().check();
  }
  await submit.click();
  const result = page.getByRole('heading', { name: /^Score: \d+%$/ });
  await expect(result).toBeVisible();
  const text = await result.textContent();
  await capture(page, info, 'practice');
  await page.reload();
  await expect(page.getByRole('heading', { name: text! })).toBeVisible();
  await page.getByRole('button', { name: 'Retry' }).click();
  await expect(page.getByRole('button', { name: /Submit for grading \(0\// })).toBeDisabled();
});
