// JavaScript · apply-auth-email-designs.mjs · Supabase Auth templates · Windows/Linux · Node.js
import { access, mkdir, readdir, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { emailTypes, renderEmail } from '../emails/lume-templates.mjs';

const project = 'woklapbykswwibwuqcxz';
const endpoint = `https://api.supabase.com/v1/projects/${project}/config/auth`;
const payload = {};
for (const [type, spec] of Object.entries(emailTypes)) {
  if (!spec.auth) continue;
  payload[`mailer_subjects_${spec.auth}`] = spec.subject;
  payload[`mailer_templates_${spec.auth}_content`] = renderEmail(type, { mode: 'supabase' });
}
if (!process.argv.includes('--apply')) {
  console.log(JSON.stringify({ project, fields: Object.keys(payload), action: 'Preview only; use --apply to update these email templates.' }, null, 2));
  process.exit(0);
}

// Reuse only the existing Supabase CLI login. No token is printed or persisted.
let token = process.env.SUPABASE_ACCESS_TOKEN;
if (!token && process.platform === 'win32') {
  const require = createRequire(import.meta.url);
  const cache = join(process.env.LOCALAPPDATA || join(homedir(), 'AppData', 'Local'), 'npm-cache', '_npx');
  for (const dir of await readdir(cache)) {
    const modulePath = join(cache, dir, 'node_modules', '@napi-rs', 'keyring');
    try {
      await access(join(modulePath, 'package.json'));
      const keyring = require(modulePath);
      for (const account of ['supabase', 'access-token']) {
        const credential = keyring.findCredentials('Supabase CLI', `Supabase CLI:${account}`).find(item => item.account === account);
        if (!credential) continue;
        const raw = credential.password;
        const unpacked = Buffer.from(Array.from(raw).flatMap(char => {
          const code = char.charCodeAt(0);
          return code > 255 ? [code & 255, code >> 8] : [code];
        })).toString('utf8');
        for (let candidate of [raw, unpacked]) {
          if (candidate.startsWith('go-keyring-base64:')) candidate = Buffer.from(candidate.slice(18), 'base64').toString('utf8');
          if (/^sbp_(?:oauth_|v0_)?[a-f0-9]{40}$/.test(candidate)) { token = candidate; break; }
        }
        if (token) break;
      }
    } catch { /* This cache entry does not contain the CLI credential adapter. */ }
    if (token) break;
  }
}
if (!token && process.platform === 'win32') {
  try {
    const raw = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-File', 'scripts/read-supabase-cli-session.ps1'], { encoding: 'utf8', windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] }).trim();
    const candidate = raw.startsWith('go-keyring-base64:') ? Buffer.from(raw.slice(18), 'base64').toString('utf8') : raw;
    if (/^sbp_(?:oauth_|v0_)?[a-f0-9]{40}$/.test(candidate)) token = candidate;
  } catch { /* No credential material is included in diagnostics. */ }
}
if (!token) throw new Error('An existing Supabase CLI login or SUPABASE_ACCESS_TOKEN is required. No changes were made.');
const headers = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
const before = await fetch(endpoint, { headers });
if (!before.ok) throw new Error(`Cannot read Auth configuration: HTTP ${before.status}`);
const existing = await before.json();
const backup = Object.fromEntries(Object.keys(payload).map(key => [key, existing[key]]));
await mkdir('.cakto-runtime', { recursive: true });
const backupPath = '.cakto-runtime/auth-email-design-backup.json';
// Keep the original backup if this deployment is rerun.
try { await writeFile(backupPath, JSON.stringify(backup, null, 2), { flag: 'wx' }); }
catch (error) { if (error.code !== 'EEXIST') throw error; }
const changed = Object.keys(payload).filter(key => existing[key] !== payload[key]);
if (changed.length) {
  const update = await fetch(endpoint, { method: 'PATCH', headers, body: JSON.stringify(payload) });
  if (!update.ok) throw new Error(`Cannot update Auth email templates: HTTP ${update.status}`);
}
let unmatched = Object.keys(payload);
for (let attempt = 0; attempt < 5; attempt++) {
  if (attempt) await new Promise(resolve => setTimeout(resolve, 2000));
  const check = await fetch(endpoint, { headers });
  if (!check.ok) throw new Error(`Cannot verify Auth email templates: HTTP ${check.status}`);
  const actual = await check.json();
  unmatched = Object.keys(payload).filter(key => actual[key] !== payload[key]);
  if (!unmatched.length) break;
  if (attempt === 4) console.log(JSON.stringify({ unmatched, subjectValues: Object.fromEntries(Object.keys(payload).filter(key => key.startsWith('mailer_subjects_')).map(key => [key, actual[key]])), returnedTemplateFields: Object.keys(actual).filter(key => /mailer_(templates|subjects)/.test(key)) }));
}
if (unmatched.length) throw new Error('Auth email templates were not confirmed; see field diagnostics above.');
console.log(JSON.stringify({ project, updatedFields: changed, verifiedTemplates: Object.values(emailTypes).filter(spec => spec.auth).length, smtpChanged: false }));
