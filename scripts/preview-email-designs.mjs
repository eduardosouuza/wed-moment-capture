// JavaScript · preview-email-designs.mjs · email visual QA · Windows · Node.js/Playwright
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
import { emailTypes } from '../emails/lume-templates.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/eduar/AppData/Roaming/npm/node_modules/rea-agents/node_modules/playwright-core');
const names = Object.keys(emailTypes);
const output = resolve('.cakto-runtime/email-review');
await mkdir(output, { recursive: true });
const server = createServer(async (req, res) => {
  const name = new URL(req.url, 'http://localhost').pathname.slice(1).replace(/\.html$/, '');
  if (!names.includes(name)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(await readFile(`emails/previews/${name}.html`));
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
let browser;
try {
  browser = await chromium.launch({ headless: true, executablePath: 'C:/Users/eduar/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe' });
  const page = await browser.newPage({ viewport: { width: 700, height: 1000 } });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  const results = [];
  for (const name of names) {
    await page.goto(`${origin}/${name}.html`);
    assert.equal(await page.locator('h1').count(), 1);
    assert.equal(await page.locator('script,form,input,button,img').count(), 0);
    assert.equal(await page.locator('a[href=""]').count(), 0);
    await page.screenshot({ path: resolve(output, `${name}-desktop.png`), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: mobile overflow`);
    await page.screenshot({ path: resolve(output, `${name}-mobile.png`), fullPage: true });
    await page.setViewportSize({ width: 700, height: 1000 });
    if (emailTypes[name].auth) {
      const html = await readFile(`config/emails/supabase/templates/${name}.html`, 'utf8');
      assert(html.includes('href="{{ .ConfirmationURL }}"'));
      assert(!html.includes('{{{ACTION_URL}}}'));
    }
    results.push({ name, desktop: true, mobile: true, overflow: false });
  }
  await writeFile(resolve(output, 'result.json'), JSON.stringify(results, null, 2));
  console.log(JSON.stringify(results));
} finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
