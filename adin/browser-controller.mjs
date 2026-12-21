/**
 * browser-controller.mjs — General-purpose browser execution service.
 *
 * Receives structured interaction plans from the ADIN orchestrator or
 * phone-side objective controller. Executes them in an isolated
 * Playwright browser session. Returns verified results.
 *
 * No stealth plugins. No provider security bypasses. Standard Chromium
 * with an isolated user profile.
 *
 * Usage:
 *   node browser-controller.mjs                    # start HTTP service
 *   node browser-controller.mjs --test cohabi.org  # run built-in test
 *
 * API:
 *   POST /execute  { steps: [...] }  → { results: [...], receipt }
 *   GET  /health                     → { status, browser, sessions }
 */

import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';

const PORT = Number(process.env.BROWSER_PORT || 8095);
const TIMEOUT_MS = Number(process.env.BROWSER_TIMEOUT || 15000);

let browser = null;
let activeSessions = new Map(); // sessionId → { context, page, created }

// ── Navigation familiarity ─────────────────────────────────────────
// Remembers successful navigation paths: "market page" → URL + selectors
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const FAMILIARITY_FILE = process.env.FAMILIARITY_FILE ||
  new URL('./browser-familiarity.json', import.meta.url).pathname;

let familiarity = {};
try {
  if (existsSync(FAMILIARITY_FILE)) {
    familiarity = JSON.parse(readFileSync(FAMILIARITY_FILE, 'utf8'));
  }
} catch {}

function saveFamiliarity() {
  try { writeFileSync(FAMILIARITY_FILE, JSON.stringify(familiarity, null, 2)); } catch {}
}

function rememberPath(name, data) {
  familiarity[name.toLowerCase()] = { ...data, lastUsed: Date.now(), useCount: (familiarity[name.toLowerCase()]?.useCount || 0) + 1 };
  saveFamiliarity();
}

function recallPath(name) {
  return familiarity[name.toLowerCase()] || null;
}

// ── Browser lifecycle ──────────────────────────────────────────────

async function ensureBrowser() {
  if (browser && browser.isConnected()) return browser;
  browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });
  console.log('[browser] launched');
  return browser;
}

async function getSession(sessionId) {
  if (sessionId && activeSessions.has(sessionId)) {
    return activeSessions.get(sessionId);
  }
  const b = await ensureBrowser();
  const context = await b.newContext({
    userAgent: 'AnomalyOS/0.6 BrowserController/1.0',
    viewport: { width: 1280, height: 800 },
  });
  const page = await context.newPage();
  const id = sessionId || randomUUID().slice(0, 12);
  const session = { id, context, page, created: Date.now() };
  activeSessions.set(id, session);
  console.log(`[session] created ${id}`);
  return session;
}

async function closeSession(sessionId) {
  const session = activeSessions.get(sessionId);
  if (session) {
    await session.context.close().catch(() => {});
    activeSessions.delete(sessionId);
    console.log(`[session] closed ${sessionId}`);
  }
}

// ── Step executors ─────────────────────────────────────────────────
// Each step type maps to a function: (page, params) → result

const STEP_TYPES = {
  // Navigate to a URL
  async navigate(page, params) {
    const { url } = params;
    if (!url) return { error: 'url required' };
    const response = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS });
    return {
      url: page.url(),
      status: response ? response.status() : null,
      title: await page.title(),
    };
  },

  // Click an element by text, selector, or role
  async click(page, params) {
    const { text, selector, role, timeout } = params;
    const t = timeout || TIMEOUT_MS;
    if (text) {
      await page.getByText(text, { exact: false }).first().click({ timeout: t });
    } else if (role) {
      await page.getByRole(role, { name: params.name }).click({ timeout: t });
    } else if (selector) {
      await page.locator(selector).first().click({ timeout: t });
    } else {
      return { error: 'text, selector, or role required' };
    }
    await page.waitForLoadState('domcontentloaded', { timeout: t }).catch(() => {});
    return { clicked: true, url: page.url() };
  },

  // Type text into a field
  async type(page, params) {
    const { selector, text, role, label, clear } = params;
    let locator;
    if (label) {
      locator = page.getByLabel(label);
    } else if (role) {
      locator = page.getByRole(role, { name: params.name });
    } else if (selector) {
      locator = page.locator(selector);
    } else {
      return { error: 'selector, label, or role required' };
    }
    if (clear) await locator.fill('');
    await locator.fill(text || '');
    return { typed: true, length: (text || '').length };
  },

  // Read text content from the page
  async read(page, params) {
    const { selector, text: findText, all } = params;
    if (selector) {
      if (all) {
        const elements = await page.locator(selector).allTextContents();
        return { texts: elements, count: elements.length };
      }
      const content = await page.locator(selector).first().textContent({ timeout: TIMEOUT_MS });
      return { text: content ? content.trim() : null };
    }
    if (findText) {
      const visible = await page.getByText(findText, { exact: false }).first().isVisible().catch(() => false);
      return { found: visible, search: findText };
    }
    // Read page title and URL
    return { title: await page.title(), url: page.url() };
  },

  // Wait for a condition
  async wait(page, params) {
    const { selector, text, ms, state } = params;
    if (ms) {
      await page.waitForTimeout(ms);
      return { waited: ms };
    }
    if (selector) {
      await page.locator(selector).waitFor({ state: state || 'visible', timeout: TIMEOUT_MS });
      return { found: true, selector };
    }
    if (text) {
      await page.getByText(text, { exact: false }).waitFor({ state: 'visible', timeout: TIMEOUT_MS });
      return { found: true, text };
    }
    return { error: 'ms, selector, or text required' };
  },

  // Take a screenshot (returns base64)
  async screenshot(page, params) {
    const buf = await page.screenshot({ fullPage: params.fullPage || false });
    return { screenshot: buf.toString('base64').slice(0, 200) + '...', bytes: buf.length };
  },

  // Get current page info
  async info(page) {
    return {
      url: page.url(),
      title: await page.title(),
    };
  },

  // Remember current navigation state for reuse
  async remember(page, params) {
    const { name } = params;
    if (!name) return { error: 'name required' };
    const data = {
      url: page.url(),
      title: await page.title(),
    };
    rememberPath(name, data);
    return { remembered: true, name, url: data.url };
  },

  // Recall a previously successful navigation path
  async recall(page, params) {
    const { name } = params;
    if (!name) return { error: 'name required' };
    const path = recallPath(name);
    if (!path) return { found: false, name };
    // Navigate to the remembered URL
    const response = await page.goto(path.url, { waitUntil: 'domcontentloaded', timeout: TIMEOUT_MS });
    return {
      found: true,
      name,
      url: page.url(),
      status: response ? response.status() : null,
      useCount: path.useCount,
    };
  },
};

// ── Plan executor ──────────────────────────────────────────────────

async function executePlan(plan) {
  const { steps, sessionId } = plan;
  if (!Array.isArray(steps) || steps.length === 0) {
    return { error: 'steps array required' };
  }

  const session = await getSession(sessionId);
  const results = [];
  const receipt = {
    id: randomUUID().slice(0, 16),
    sessionId: session.id,
    started: new Date().toISOString(),
    stepsTotal: steps.length,
    stepsCompleted: 0,
    stepsFailed: 0,
  };

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const executor = STEP_TYPES[step.type];
    if (!executor) {
      results.push({ step: i, type: step.type, error: 'unknown step type' });
      receipt.stepsFailed++;
      if (!step.continueOnError) break;
      continue;
    }

    const t0 = Date.now();
    try {
      const result = await executor(session.page, step.params || {});
      result.step = i;
      result.type = step.type;
      result.ms = Date.now() - t0;
      results.push(result);
      receipt.stepsCompleted++;
    } catch (err) {
      const errResult = {
        step: i,
        type: step.type,
        error: err.message.substring(0, 300),
        ms: Date.now() - t0,
      };
      results.push(errResult);
      receipt.stepsFailed++;
      if (!step.continueOnError) break;
    }
  }

  receipt.finished = new Date().toISOString();
  receipt.totalMs = Date.now() - new Date(receipt.started).getTime();
  return { results, receipt, sessionId: session.id };
}

// ── HTTP service ───────────────────────────────────────────────────

function startServer() {
  const server = createServer(async (req, res) => {
    // Auth check: require bearer token for non-localhost requests
    const remote = req.socket.remoteAddress;
    const isLocal = remote === '127.0.0.1' || remote === '::1' || remote === '::ffff:127.0.0.1';
    if (!isLocal) {
      const authHeader = req.headers.authorization || '';
      const expectedToken = process.env.BROWSER_TOKEN || '';
      if (!expectedToken || authHeader !== `Bearer ${expectedToken}`) {
        res.writeHead(401);
        res.end(JSON.stringify({ error: 'authorization required' }));
        return;
      }
    }

    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        browser: browser ? browser.isConnected() : false,
        sessions: activeSessions.size,
        types: Object.keys(STEP_TYPES),
      }));
      return;
    }

    if (req.method === 'POST' && req.url === '/execute') {
      let body = '';
      req.on('data', d => body += d);
      req.on('end', async () => {
        try {
          const plan = JSON.parse(body);
          const result = await executePlan(plan);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(result));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/close') {
      let body = '';
      req.on('data', d => body += d);
      req.on('end', async () => {
        try {
          const { sessionId } = JSON.parse(body);
          await closeSession(sessionId);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ closed: true }));
        } catch (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err.message }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  });

  const LISTEN_HOST = process.env.BROWSER_HOST || '127.0.0.1';
  server.listen(PORT, LISTEN_HOST, () => {
    console.log(`[browser-controller] listening on 127.0.0.1:${PORT}`);
    console.log(`[browser-controller] step types: ${Object.keys(STEP_TYPES).join(', ')}`);
  });
}

// ── Built-in test ──────────────────────────────────────────────────

async function runTest(site) {
  console.log(`[test] Testing against ${site}...`);
  const result = await executePlan({
    steps: [
      { type: 'navigate', params: { url: `https://${site}` } },
      { type: 'info', params: {} },
      { type: 'read', params: { selector: 'h1', all: true } },
      { type: 'read', params: { text: 'Commons' } },
    ]
  });

  console.log('[test] Results:');
  for (const r of result.results) {
    const status = r.error ? 'FAIL' : 'OK';
    console.log(`  ${r.step}. ${r.type}: ${status} (${r.ms}ms) ${JSON.stringify(r).substring(0, 150)}`);
  }
  console.log(`[test] Receipt: ${result.receipt.stepsCompleted}/${result.receipt.stepsTotal} steps, ${result.receipt.totalMs}ms`);

  // Clean up
  if (result.sessionId) await closeSession(result.sessionId);
  if (browser) await browser.close();
  process.exit(result.receipt.stepsFailed > 0 ? 1 : 0);
}

// ── Entry point ────────────────────────────────────────────────────

if (process.argv.includes('--test')) {
  const site = process.argv[process.argv.indexOf('--test') + 1] || 'cohabi.org';
  runTest(site);
} else {
  startServer();
}
