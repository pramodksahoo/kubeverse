import { expect, test, type Page } from '@playwright/test';
import { capture, mission } from './support';

async function command(page: Page, value: string) {
  const input = page.getByRole('textbox', { name: /command/i });
  if (!await input.isVisible()) await page.getByRole('button', { name: /terminal/i }).first().click();
  await input.fill(value);
  await input.press('Enter');
  await expect(input).toHaveValue('');
}

async function advance(page: Page, count: number) {
  const step = page.getByRole('button', { name: /step/i }).first();
  for (let i = 0; i < count; i++) await step.click();
}

test('deploy, recover the web service and resume the same cluster', async ({ page }, info) => {
  await page.goto(mission);
  page.on('dialog', dialog => dialog.accept());
  await command(page, 'kubectl get nodes');
  await command(page, 'kubectl create deployment web --image=nginx:1.27 --replicas=3');
  await command(page, 'kubectl expose deployment web --port=80 --target-port=80');
  await advance(page, 5);
  await command(page, 'curl http://web');
  await expect(page.getByRole('log')).toContainText(/200/);
  await capture(page, info, 'ready');
  await page.getByRole('button', { name: /disconnect|inject fault/i }).first().click();
  await expect(page.getByText(/offline/i).first()).toBeVisible();
  await capture(page, info, 'fault');
  await advance(page, 8);
  await command(page, 'curl http://web');
  await expect(page.getByText(/mission complete|6\s*\/\s*6/i).first()).toBeVisible();
  await capture(page, info, 'recovered');
  await page.reload();
  await expect(page.getByText(/mission complete|6\s*\/\s*6/i).first()).toBeVisible();
  await page.goto('./');
  await page.goto(mission);
  await expect(page.getByText(/mission complete|6\s*\/\s*6/i).first()).toBeVisible();
});

test('practice grade is retained on reload and a retry starts fresh', async ({ page }, info) => {
  page.on('dialog', dialog => dialog.accept());
  await page.goto('#/practice');
  await page.getByRole('radio', { name: 'Only the ready Pod' }).check();
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByRole('heading', { name: /100%/ })).toBeVisible();
  await capture(page, info, 'practice');
  await page.reload();
  await expect(page.getByRole('heading', { name: /100%/ })).toBeVisible();
  await page.getByRole('button', { name: /retry practice/i }).click();
  await expect(page.getByRole('button', { name: 'Submit answer' })).toBeDisabled();
  await page.getByRole('radio', { name: 'All three running Pods' }).check();
  await page.getByRole('button', { name: 'Submit answer' }).click();
  await expect(page.getByRole('heading', { name: /^score.*\b0%$/i })).toBeVisible();
});

test('saved YAML can create a workload in an independent sandbox', async ({ page, context }) => {
  await page.goto('#/world/kubernetes/sandbox');
  await page.getByRole('button', { name: /files|editor/i }).first().click();
  await expect(page.getByLabel('Deployment YAML')).toBeVisible();
  await page.getByRole('button', { name: 'Apply saved file' }).click();
  await command(page, 'kubectl get deploy');
  await expect(page.getByRole('log')).toContainText(/web/);
  const fresh = await context.newPage();
  await fresh.goto('#/world/kubernetes/sandbox');
  await command(fresh, 'kubectl get deploy');
  await expect(fresh.getByRole('log')).toContainText(/NAME/);
  await expect(fresh.getByRole('log')).not.toContainText(/\bweb\b/);
  await page.goto(mission);
  await command(page, 'kubectl get deploy');
  await expect(page.getByRole('log')).not.toContainText(/\bweb\b/);
});

test('rewinding before deployment branches after confirmation', async ({ page }) => {
  await page.goto(mission);
  await command(page, 'kubectl create deployment web --image=nginx:1.27 --replicas=3');
  await expect(page.getByRole('log')).toContainText('created');
  const timeline = page.getByRole('slider', { name: 'Timeline' });
  await timeline.focus();
  await page.keyboard.press('Home');
  await expect(timeline).toHaveValue('0');
  page.once('dialog', dialog => dialog.dismiss());
  await advance(page, 1);
  await expect(timeline).toHaveValue('0');
  page.once('dialog', dialog => dialog.accept());
  await advance(page, 1);
  await command(page, 'kubectl get deploy');
  const log = page.getByRole('log');
  await expect(log).toContainText('NAME');
  await expect(log).not.toContainText(/web|created/);
});

test('scale lab reconciles four replicas and restores its independent timeline', async ({page},info)=>{
  await page.goto('#/missions')
  await page.getByRole('link',{name:/Scale the web tier/}).click()
  await command(page,'kubectl scale deployment web --replicas=4')
  await expect(page.getByText('1/3 objectives')).toBeVisible()
  await advance(page,4)
  await command(page,'curl http://web')
  await expect(page.getByRole('heading',{name:'Mission complete'})).toBeVisible()
  await page.getByRole('button',{name:'Trace',exact:true}).click()
  await expect(page.locator('.trace')).toContainText(/web-rs-\d+ on worker-0[12] · HTTP 200 OK/)
  await capture(page,info,'scale-out')
  await page.reload()
  await expect(page.getByText('3/3 objectives')).toBeVisible()
  await page.goto(mission)
  await expect(page.getByText('0/6 objectives')).toBeVisible()
})

test('scaling reconciles automatically and get pod eventually lists the fourth ready replica',async({page})=>{
  await page.goto('#/world/kubernetes/mission/scale-out')
  await command(page,'kubectl get pod')
  await expect(page.getByRole('log')).toContainText('web-rs-1')
  await command(page,'kubectl scale deployment web --replicas=4')
  await expect(page.getByText('4 desired · 4 created · 4 ready')).toBeVisible({timeout:10000})
  await command(page,'kubectl get pod')
  await expect(page.getByRole('log')).toContainText(/web-rs-4\s+1\/1\s+Running/)
})

test('packet patrol traces real requests and avoids the detected failed worker',async({page},info)=>{
  await page.goto('#/world/kubernetes/mission/packet-patrol')
  await page.getByRole('button',{name:'Pause',exact:true}).click()
  const probe=page.getByRole('button',{name:'Send packet'})
  await probe.click()
  await expect(page.getByRole('img',{name:/Last packet to web-rs-1 on worker-01: delivered/})).toBeVisible()
  await command(page,'curl http://web')
  await expect(page.getByRole('img',{name:/web-rs-2 on worker-02: delivered/})).toBeVisible()
  page.once('dialog',d=>d.accept())
  await page.getByRole('button',{name:/Disconnect worker-01/}).click()
  await probe.click()
  await expect(page.getByRole('img',{name:/web-rs-1 on worker-01: worker offline/})).toBeVisible()
  await advance(page,2)
  await probe.click()
  await expect(page.getByRole('heading',{name:'Mission complete'})).toBeVisible()
  await expect(page.getByRole('img',{name:/web-rs-2 on worker-02: delivered/})).toBeVisible()
  await capture(page,info,'packet-patrol')
  await page.reload()
  await expect(page.getByText('3/3 objectives')).toBeVisible()
})
