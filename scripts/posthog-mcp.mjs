// JavaScript · posthog-mcp.mjs · authenticated PostHog MCP bridge · Windows · Node.js
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { mkdir, writeFile, readFile } from 'node:fs/promises';

// Use the Codex app-server's supported MCP transport and OAuth store. No model
// turns are started, and OAuth tokens are never read or printed by this script.
const server = spawn('codex', ['app-server', '--stdio', '-c', 'mcp_servers.cakto.enabled=false', '-c', 'mcp_servers.resend.enabled=false', '-c', 'mcp_servers.stitch.enabled=false', '-c', 'mcp_servers.firebase.enabled=false', '-c', 'mcp_servers.node_repl.enabled=false', '-c', 'mcp_servers.computer_use.enabled=false'], { shell: true, windowsHide: true, stdio: ['pipe', 'pipe', 'pipe'] });
const pending = new Map();
let sequence = 0;
let stderr = '';
server.stderr.on('data', chunk => { stderr = (stderr + chunk.toString()).slice(-4000); });
createInterface({ input: server.stdout }).on('line', line => {
  let message;
  try { message = JSON.parse(line); } catch { return; }
  if (message.id !== undefined && pending.has(message.id)) {
    const { resolve, reject, timeout } = pending.get(message.id);
    clearTimeout(timeout); pending.delete(message.id);
    if (message.error) reject(new Error(JSON.stringify(message.error)));
    else resolve(message.result);
  }
});
function request(method, params) {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    const timeout = setTimeout(() => { pending.delete(id); reject(new Error(`Timeout: ${method}`)); }, 55000);
    pending.set(id, { resolve, reject, timeout });
    server.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}
try {
  await request('initialize', { clientInfo: { name: 'posthog-integration', version: '1.0.0' }, capabilities: { experimentalApi: true, requestAttestation: false } });
  server.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'initialized' }) + '\n');
  const started = await request('thread/start', { cwd: process.cwd(), ephemeral: true });
  const threadId = started.thread.id;
  const status = await request('mcpServerStatus/list', { threadId, serverName: 'posthog' });
  const registration = status.data?.find(item => item.name === 'posthog');
  if (!registration) throw new Error('PostHog MCP unavailable: ' + JSON.stringify(status));
  if (process.argv[2] === '--commands-file') {
    const commands = JSON.parse(await readFile(process.argv[3], 'utf8'));
    await mkdir('.cakto-runtime/posthog', { recursive: true });
    for (const item of commands) {
      if (!/^[a-z0-9-]+$/.test(item.name) || typeof item.command !== 'string') throw new Error('Invalid command entry');
      const result = await request('mcpServer/tool/call', { threadId, server: 'posthog', tool: 'exec', arguments: { command: item.command } });
      const destination = `.cakto-runtime/posthog/${item.name}.json`;
      await writeFile(destination, JSON.stringify(result, null, 2));
      console.log(JSON.stringify({ saved: destination }));
    }
  } else {
  const commandMode = process.argv[2] === '--command';
  const tool = commandMode ? 'exec' : process.argv[2];
  if (!tool || tool === '--list') {
    console.log(JSON.stringify({ authStatus: registration.authStatus, toolsError: registration.toolsError, tools: registration.tools }, null, 2));
  } else {
    if (!registration.tools?.[tool]) throw new Error('Unknown PostHog tool: ' + tool);
    const inputFile = process.argv[3]?.startsWith('--') ? null : process.argv[3];
    const args = commandMode ? { command: process.argv.slice(3).filter(arg => arg !== '--private').join(' ') } : inputFile ? JSON.parse((await readFile(inputFile, 'utf8')).replace(/^\uFEFF/, '')) : {};
    const result = await request('mcpServer/tool/call', { threadId, server: 'posthog', tool, arguments: args });
    await mkdir('.cakto-runtime/posthog', { recursive: true });
    const destination = `.cakto-runtime/posthog/${tool}.json`;
    await writeFile(destination, JSON.stringify(result, null, 2));
    if (process.argv.includes('--private')) console.log(JSON.stringify({ saved: destination }));
    else console.log(JSON.stringify(result, null, 2));
  }
  }
} catch (error) {
  console.error(error.message);
  // Only server diagnostics; no raw MCP responses or credential material.
  if (stderr) console.error(stderr.replace(/Bearer\s+\S+/gi, 'Bearer [redacted]'));
  process.exitCode = 1;
} finally {
  server.stdin.end();
  server.kill();
  for (const value of pending.values()) clearTimeout(value.timeout);
}
