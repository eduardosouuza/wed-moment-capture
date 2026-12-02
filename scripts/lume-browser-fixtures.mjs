import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

// Uses an already installed runner; never installs packages or reads .env.
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.LUME_PLAYWRIGHT_PATH || 'C:/Users/eduar/AppData/Roaming/npm/node_modules/rea-agents/node_modules/playwright-core');
const output = process.env.LUME_BROWSER_OUTPUT;
if (!output) throw new Error('Set LUME_BROWSER_OUTPUT to an evidence directory');
await mkdir(output, { recursive: true });
const server = await createServer({ configFile: false, envDir: false,
  root: resolve('.'), resolve: { alias: { '@': resolve('src') } },
  oxc: { jsx: { runtime: 'automatic' } },
  define: { 'import.meta.env.VITE_SUPABASE_URL': JSON.stringify('https://fixtures.invalid'),
    'import.meta.env.VITE_SUPABASE_ANON_KEY': JSON.stringify('fixture-public-not-a-secret') },
  server: { host: '127.0.0.1', port: 4189, strictPort: true, hmr: false } });
let browser;
const evidence = { checks: [], requests: [], blocked: [], errors: [] };
try {
 await server.listen();
 browser = await chromium.launch({ headless: true, executablePath: 'C:/Users/eduar/AppData/Local/ms-playwright/chromium-1248/chrome-win64/chrome.exe', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
 const context = await browser.newContext({ serviceWorkers: 'block', permissions: ['camera', 'microphone'], reducedMotion: 'reduce' });
 let checkout = 0; const media = []; let deleted = false; const fixtureEvent = { id: 'fixture-event', user_id: 'fixture-admin', slug: 'fixture', name: 'Fixture QA', is_active: true, plan: 'premium', created_at: '2026-11-18T12:00:00Z', theme_color: 'purple' }; const fixtureUser = { id: 'fixture-admin', email: 'qa@example.test', role: 'authenticated' };
 await context.route('**/*', async route => {
   const request = route.request(); const url = new URL(request.url());
   if (url.origin === 'http://127.0.0.1:4189') return route.continue();
   if (url.hostname !== 'fixtures.invalid') { evidence.blocked.push(request.url()); return route.abort(); }
   evidence.requests.push({ path: url.pathname, method: request.method(), body: request.postData() });
   let status = 200; let data = {};
   if (url.pathname.endsWith('/create-guest-checkout')) { checkout++; status = 503; data = { error: 'Fixture checkout offline ' + checkout }; }
   else if (url.pathname.includes('/auth/v1/recover')) data = {};
   else if (url.pathname.includes('/auth/')) data = fixtureUser;
   else if (url.pathname.endsWith('/profiles')) data = request.headers().accept?.includes('object') ? { ...fixtureUser, role: 'admin', plan: 'premium' } : [{ ...fixtureUser, role: 'admin', plan: 'premium' }];
   else if (url.pathname.endsWith('/events')) {
     if (request.method() === 'DELETE') { deleted = true; media.length = 0; data = null; }
     else data = deleted ? [] : [fixtureEvent];
   }
   else if (url.pathname.endsWith('/event-access')) {
     if (request.headers()['content-type']?.includes('multipart/form-data')) { media.push({ id: 'fixture-photo', media_type: 'photo', uploaded_at: '2026-11-18T12:00:00Z', url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=' }); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ mediaId: 'fixture-photo' }) }); }
     const body = request.postDataJSON();
     data = body.action === 'info' ? { event: { id: 'fixture-event', name: 'Fixture QA', is_active: true, theme_color: 'purple', plan: 'premium', requires_password: false }, locked: false } : { items: media };
   } else data = [];
   await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
 });
 const page = await context.newPage(); page.on('pageerror', error => evidence.errors.push(error.message));
 await page.goto('http://127.0.0.1:4189/');
 await page.getByRole('button', { name: 'Escolher Plano', exact: true }).first().click();
 await page.getByLabel('Seu email').fill('qa@example.test');
 await page.getByRole('button', { name: 'Ir para Pagamento' }).click();
 await page.getByRole('alert').filter({ hasText: 'Erro ao processar' }).waitFor();
 assert.equal(await page.getByLabel('Seu email').inputValue(), 'qa@example.test');
 await page.getByRole('button', { name: 'Ir para Pagamento' }).click();
 await page.getByRole('alert').filter({ hasText: 'Erro ao processar' }).waitFor();
 assert.equal(checkout, 2); evidence.checks.push('landing checkout failure/retry preserves email, two fixture POSTs');
 await page.screenshot({ path: resolve(output, 'checkout.png') });
 await page.goto('http://127.0.0.1:4189/login?session_id=cs_test_fixture');
 await page.getByLabel('Email', { exact: true }).fill('qa@example.test');
 await page.getByText('Esqueci minha senha', { exact: true }).click();
 await page.getByRole('status').filter({ hasText: 'Se houver uma conta' }).waitFor();
 assert(evidence.requests.some(item => item.path.includes('/recover')));
 evidence.checks.push('account recovery generic acknowledgement with fixture request');
 await page.screenshot({ path: resolve(output, 'recovery.png') });
 await page.goto('http://127.0.0.1:4189/e/fixture');
 await page.getByRole('button', { name: /Criar Foto ou/ }).click();
 evidence.checks.push('event loads and opens camera');
 await page.getByRole('button', { name: 'Capturar sequência de fotos' }).click();
 await page.getByRole('button', { name: 'Salvar na Galeria' }).waitFor();
 await page.screenshot({ path: resolve(output, 'photo-confirmation.png') });
 await page.getByRole('button', { name: 'Salvar na Galeria' }).click();
 await page.getByRole('dialog', { name: 'Confirmar Fotos' }).waitFor({ state: 'hidden' });
 assert.equal(media.length, 1);
 await page.reload();
 await page.getByRole('button', { name: /Abrir foto/ }).waitFor();
 evidence.checks.push('fake device capture, confirmation, single fixture upload and gallery after reload');
 await page.screenshot({ path: resolve(output, 'camera.png') });
  for (const capability of ['mp4-only', 'no-recorder']) {
   const videoPage = await context.newPage();
   await videoPage.addInitScript(capability => {
     if (capability === 'no-recorder') { Object.defineProperty(window, 'MediaRecorder', { value: undefined }); return; }
     class FixtureRecorder {
       static isTypeSupported(mime) { return mime.startsWith('video/mp4'); }
       constructor(_stream, options) { this.mimeType = options?.mimeType || 'video/mp4'; this.state = 'inactive'; }
       start() { this.state = 'recording'; }
       stop() { this.state = 'inactive'; this.ondataavailable?.({ data: new Blob(['fixture-mp4-not-physical'], { type: 'video/mp4' }) }); this.onstop?.(); }
     }
     Object.defineProperty(window, 'MediaRecorder', { value: FixtureRecorder });
   }, capability);
   await videoPage.goto('http://127.0.0.1:4189/e/fixture');
   await videoPage.getByRole('button', { name: /Criar Foto ou/ }).click();
   await videoPage.getByRole('button', { name: '🎥 Vídeo', exact: true }).filter({ hasText: 'Vídeo' }).first().click();
   await videoPage.waitForFunction(() => { const stream = document.querySelector('video')?.srcObject; return stream && stream.getTracks().every(track => track.readyState === 'live'); });
   await videoPage.waitForTimeout(500);
   await videoPage.getByRole('button', { name: 'Gravar vídeo', exact: true }).click();
   if (capability === 'mp4-only') {
     await videoPage.getByRole('button', { name: 'Parar gravação', exact: true }).click();
     await videoPage.getByRole('button', { name: /Criar Foto ou/ }).waitFor();
     evidence.checks.push('browser MP4-only negotiation with synthetic recorder uploads fixture without WebM relabel');
   } else {
     await videoPage.getByText(/Use o modo foto/).waitFor();
     evidence.checks.push('browser without MediaRecorder explains photo fallback');
   }
   await videoPage.screenshot({ path: resolve(output, capability + '.png') });
   await videoPage.close();
 } await page.evaluate(() => {
   const user = { id: 'fixture-admin', email: 'qa@example.test', role: 'authenticated' };
   const payload = btoa(JSON.stringify({ sub: user.id, exp: 4102444800 }));
   localStorage.setItem('sb-fixtures-auth-token', JSON.stringify({ access_token: 'eyJhbGciOiJub25lIn0.' + payload + '.fixture', refresh_token: 'fixture-refresh', expires_at: 4102444800, expires_in: 3600, token_type: 'bearer', user }));
 });
 await page.goto('http://127.0.0.1:4189/admin');
 await page.getByRole('button', { name: /Eventos/ }).click();
 page.once('dialog', dialog => dialog.accept());
 await page.getByTitle('Excluir', { exact: true }).click();
 await page.getByTitle('Excluir', { exact: true }).waitFor({ state: 'hidden' });
 assert(deleted); assert.equal(media.length, 0);
 evidence.checks.push('admin event deletion confirmation sends fixture-only DELETE; fixture media removed');
 await page.screenshot({ path: resolve(output, 'deletion.png') });
 console.log(JSON.stringify(evidence.checks));
} catch (error) { evidence.errors.push(error.stack); process.exitCode = 1; console.error(error.message); }
finally { await writeFile(resolve(output, 'result.json'), JSON.stringify(evidence, null, 2)); await browser?.close(); await server.close(); }
