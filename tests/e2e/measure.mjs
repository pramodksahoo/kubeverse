// Run against a production preview, with the Playwright Chromium build installed.
import { chromium } from 'playwright';

const browser = await chromium.launch();
const samples = [];
try {
  for (let run = 0; run < 10; run++) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    try {
      const page = await context.newPage();
      const session = await context.newCDPSession(page);
      await session.send('Network.enable');
      await session.send('Network.emulateNetworkConditions', {
        offline: false, latency: 100, downloadThroughput: 1_250_000, uploadThroughput: 1_250_000,
      });
      await page.goto(process.env.KUBEVERSE_PREVIEW_URL ?? 'http://127.0.0.1:4173/kubeverse/');
      await page.getByRole('heading', { level: 1 }).first().waitFor();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      samples.push(Math.round(await page.evaluate(() => performance.now())));
    } finally {
      await context.close();
    }
  }
  samples.sort((a, b) => a - b);
  console.log(JSON.stringify({ browser: browser.version(), samples, medianMs: (samples[4] + samples[5]) / 2, p95Ms: samples[9] }));
} finally {
  await browser.close();
}
