/**
 * browser-worker.mjs — ADIN worker for browser automation tasks.
 *
 * Polls the orchestrator for browser.navigate tasks, forwards them
 * to the local browser-controller HTTP service, and submits results.
 *
 * Runs alongside the inference worker on the same node. Each handles
 * its own task type.
 *
 * Usage:
 *   ADIN_ORCHESTRATOR=https://192.168.1.172:3399 \
 *   ADIN_NODE_ID=n_xxx \
 *   ADIN_NODE_SECRET=adin_ns_xxx \
 *   node browser-worker.mjs
 */

import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';

const ORCHESTRATOR = process.env.ADIN_ORCHESTRATOR || 'https://192.168.1.172:3399';
const NODE_ID = process.env.ADIN_NODE_ID;
const NODE_SECRET = process.env.ADIN_NODE_SECRET;
const BROWSER_CONTROLLER = process.env.BROWSER_CONTROLLER || 'http://127.0.0.1:8095';
const POLL_INTERVAL = Number(process.env.ADIN_POLL_INTERVAL || '5') * 1000;

let sessionToken = null;
let running = true;

// ── HTTP helpers ───────────────────────────────────────────────────

function httpJson(method, baseUrl, path, body, token) {
  return new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const payload = body ? JSON.stringify(body) : null;
    if (payload) headers['Content-Length'] = Buffer.byteLength(payload);

    const reqFn = url.protocol === 'https:' ? httpsRequest : httpRequest;
    const req = reqFn({
      hostname: url.hostname, port: url.port,
      path: url.pathname, method, headers,
      timeout: 30000,
      rejectUnauthorized: false, // TLS with local CA — same as inference worker
    }, (res) => {
      let data = '';
      res.on('data', (d) => data += d);
      res.on('end', () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(data) }); }
        catch { resolve({ status: res.statusCode, body: data }); }
      });
    });
    req.on('error', reject);
    req.on('timeout', () => { req.destroy(); reject(new Error('timeout')); });
    if (payload) req.write(payload);
    req.end();
  });
}

// Shorthand for orchestrator and browser controller
const adin = (method, path, body) => httpJson(method, ORCHESTRATOR, path, body, sessionToken);
const ctrl = (method, path, body) => httpJson(method, BROWSER_CONTROLLER, path, body, null);

// ── Auth ───────────────────────────────────────────────────────────

async function authenticate() {
  try {
    const r = await httpJson('POST', ORCHESTRATOR, '/adin/auth',
      { node_id: NODE_ID, node_secret: NODE_SECRET }, null);
    if (r.status === 200 && r.body.token) {
      sessionToken = r.body.token;
      console.log(`[auth] authenticated`);
      return true;
    }
    console.error(`[auth] failed: ${JSON.stringify(r.body)}`);
    return false;
  } catch (e) {
    console.error(`[auth] error: ${e.message}`);
    return false;
  }
}

async function heartbeat() {
  try {
    const r = await adin('POST', '/adin/heartbeat', { node_id: NODE_ID });
    return r.status === 200;
  } catch { return false; }
}

async function pollTask() {
  try {
    const r = await adin('GET', '/adin/tasks/next', null);
    if (r.status === 200 && r.body.task) return r.body.task;
    if (r.status === 401) sessionToken = null;
    return null;
  } catch { return null; }
}

// ── Browser task execution ─────────────────────────────────────────

async function executeBrowserTask(task) {
  const { steps, sessionId } = task.payload || {};
  if (!Array.isArray(steps) || steps.length === 0) {
    return { success: false, error: 'No steps in browser task' };
  }

  // Check browser controller is running
  try {
    const health = await ctrl('GET', '/health', null);
    if (health.status !== 200 || !health.body.browser) {
      return { success: false, error: 'Browser controller not available' };
    }
  } catch (e) {
    return { success: false, error: 'Browser controller unreachable: ' + e.message };
  }

  // Execute the plan
  try {
    const result = await ctrl('POST', '/execute', { steps, sessionId });
    if (result.status !== 200) {
      return { success: false, error: 'Controller error: ' + JSON.stringify(result.body) };
    }
    return {
      success: true,
      output: {
        results: result.body.results,
        receipt: result.body.receipt,
        sessionId: result.body.sessionId,
      },
      resources_used: {
        wall_time_ms: result.body.receipt.totalMs,
        steps_completed: result.body.receipt.stepsCompleted,
        steps_failed: result.body.receipt.stepsFailed,
      },
    };
  } catch (e) {
    return { success: false, error: 'Execution error: ' + e.message };
  }
}

// ── Task processing ────────────────────────────────────────────────

async function processTask(task) {
  console.log(`[task] ${task.id} (${task.type}) — executing`);

  // Mark running
  await adin('POST', `/adin/tasks/${task.id}/running`, { node_id: NODE_ID });

  // Only handle browser tasks
  if (!task.type.startsWith('browser.')) {
    await adin('POST', `/adin/tasks/${task.id}/fail`, {
      node_id: NODE_ID, reason: 'Not a browser task: ' + task.type
    });
    console.log(`[task] ${task.id} — SKIPPED (not browser type)`);
    return;
  }

  const result = await executeBrowserTask(task);

  if (result.success) {
    const r = await adin('POST', `/adin/tasks/${task.id}/result`, {
      node_id: NODE_ID,
      status: 'completed',
      output: result.output,
      resources_used: result.resources_used,
    });
    const accepted = r.body?.accepted ?? false;
    console.log(`[task] ${task.id} — ${accepted ? 'ACCEPTED' : 'REJECTED'}`);
  } else {
    await adin('POST', `/adin/tasks/${task.id}/fail`, {
      node_id: NODE_ID, reason: result.error
    });
    console.log(`[task] ${task.id} — FAILED: ${result.error}`);
  }
}

// ── Main loop ──────────────────────────────────────────────────────

async function run() {
  console.log(`[worker] browser worker starting — node ${NODE_ID}`);
  console.log(`[worker] orchestrator: ${ORCHESTRATOR}`);
  console.log(`[worker] browser controller: ${BROWSER_CONTROLLER}`);

  while (running) {
    if (!sessionToken) {
      if (!await authenticate()) {
        await new Promise(r => setTimeout(r, 10000));
        continue;
      }
    }
    if (!await heartbeat()) { sessionToken = null; continue; }

    const task = await pollTask();
    if (task) await processTask(task);

    await new Promise(r => setTimeout(r, POLL_INTERVAL));
  }
}

process.on('SIGINT', () => { running = false; });
process.on('SIGTERM', () => { running = false; });

if (!NODE_ID || !NODE_SECRET) {
  console.error('ADIN_NODE_ID and ADIN_NODE_SECRET required');
  process.exit(1);
}

run();
