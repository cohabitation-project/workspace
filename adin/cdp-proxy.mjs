/**
 * cdp-proxy.mjs — Tethered CDP proxy for Anomaly OS research.
 *
 * Runs on the development Mac. The phone calls it via ADB reverse
 * port forwarding. It forwards commands to Chrome on the phone
 * via the ADB-forwarded CDP WebSocket.
 *
 * RESEARCH ONLY: requires USB tethering. Not standalone.
 *
 * Usage:
 *   adb forward tcp:9222 localabstract:chrome_devtools_remote
 *   adb reverse tcp:8096 tcp:8096
 *   node cdp-proxy.mjs
 *
 * API:
 *   POST /dispatch  { agent, message }  → { status, url }
 *   POST /retrieve  { agent }           → { status, response }
 *   POST /wake      {}                  → { ok }
 *   GET  /health                        → { status, tabs }
 */

import { createServer } from 'node:http';
import WebSocket from 'ws';
import { execSync } from 'node:child_process';

const PORT = 8096;
const CDP_URL = 'http://127.0.0.1:9222';

// Agent → platform config
const AGENTS = {
  'Awen': { platform: 'chatgpt', projectUrl: null },
  'Threshold': { platform: 'claude', projectUrl: null },
};

let tabCache = {};

async function fetchTabs() {
  try {
    const resp = await fetch(`${CDP_URL}/json/list`);
    return await resp.json();
  } catch { return []; }
}

async function findTab(platform) {
  const tabs = await fetchTabs();
  // Find the most recent tab for this platform
  for (const t of tabs) {
    const url = t.url || '';
    if (platform === 'chatgpt' && url.includes('chatgpt.com') && !url.includes('auth')) return t;
    if (platform === 'claude' && url.includes('claude.ai') && !url.includes('download')) return t;
  }
  return null;
}

async function cdpEval(wsUrl, expression, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, timeout);
    ws.on('open', () => {
      ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression } }));
    });
    ws.on('message', (data) => {
      clearTimeout(timer);
      try {
        const r = JSON.parse(data);
        resolve(r.result?.result?.value ?? null);
      } catch { resolve(null); }
      ws.close();
    });
    ws.on('error', (e) => { clearTimeout(timer); reject(e); });
  });
}

async function cdpSend(wsUrl, method, params = {}, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const timer = setTimeout(() => { ws.close(); reject(new Error('timeout')); }, timeout);
    ws.on('open', () => {
      ws.send(JSON.stringify({ id: 1, method, params }));
    });
    ws.on('message', (data) => {
      clearTimeout(timer);
      try { resolve(JSON.parse(data)); } catch { resolve(null); }
      ws.close();
    });
    ws.on('error', (e) => { clearTimeout(timer); reject(e); });
  });
}

async function waitForCompose(wsUrl, maxWait = 12) {
  for (let i = 0; i < maxWait; i++) {
    try {
      const val = await cdpEval(wsUrl,
        "var c=document.querySelector('[contenteditable=true]'); c?(c.focus(),'ready'):'waiting'");
      if (val === 'ready') return true;
    } catch {}
    await new Promise(r => setTimeout(r, 1000));
  }
  return false;
}

async function dispatch(agent, message) {
  const config = AGENTS[agent];
  if (!config) return { status: 'error', error: `Unknown agent: ${agent}` };

  const tab = await findTab(config.platform);
  if (!tab) return { status: 'error', error: `No ${config.platform} tab found` };

  const wsUrl = tab.webSocketDebuggerUrl;
  tabCache[agent] = tab;

  try {
    // Check page title
    const title = await cdpEval(wsUrl, 'document.title');
    console.log(`[${agent}] Tab: ${title}`);

    // Wait for compose
    if (!await waitForCompose(wsUrl)) {
      return { status: 'error', error: 'Compose field not found' };
    }

    // Clear and type
    await cdpEval(wsUrl,
      "var c=document.querySelector('[contenteditable=true]'); c.textContent=''; c.dispatchEvent(new Event('input',{bubbles:true})); 'ok'");
    await new Promise(r => setTimeout(r, 300));

    await cdpSend(wsUrl, 'Input.insertText', { text: message });
    await new Promise(r => setTimeout(r, 500));

    // Verify
    const typed = await cdpEval(wsUrl,
      "document.querySelector('[contenteditable=true]')?.textContent?.substring(0,30)||'empty'");
    if (!typed || typed === 'empty') {
      return { status: 'error', error: 'Text not registered' };
    }

    // Submit — platform-specific
    if (config.platform === 'chatgpt') {
      await cdpSend(wsUrl, 'Input.dispatchKeyEvent',
        { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await cdpSend(wsUrl, 'Input.dispatchKeyEvent',
        { type: 'keyUp', key: 'Enter', code: 'Enter' });
    } else {
      const posJson = await cdpEval(wsUrl,
        `var b=document.querySelector('button[aria-label="Send message"]');
         b?JSON.stringify({x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,
         y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}):null`);
      if (posJson) {
        const pos = JSON.parse(posJson);
        await cdpSend(wsUrl, 'Input.dispatchMouseEvent',
          { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
        await cdpSend(wsUrl, 'Input.dispatchMouseEvent',
          { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
      } else {
        return { status: 'error', error: 'Send button not found' };
      }
    }

    console.log(`[${agent}] Submitted`);
    return { status: 'submitted', agent, platform: config.platform };
  } catch (e) {
    return { status: 'error', error: e.message };
  }
}

async function retrieve(agent) {
  const config = AGENTS[agent];
  if (!config) return { status: 'error', error: `Unknown agent: ${agent}` };

  const tab = tabCache[agent] || await findTab(config.platform);
  if (!tab) return { status: 'error', error: `No ${config.platform} tab found` };

  try {
    const body = await cdpEval(tab.webSocketDebuggerUrl,
      'document.body?.innerText || ""', 8000);

    if (!body) return { status: 'pending', agent };

    // Find the response after our message
    const msgIdx = body.indexOf('Welcome back');
    if (msgIdx < 0) return { status: 'pending', agent, note: 'message not found on page' };

    const endIdx = body.indexOf('pursue whatever interests you', msgIdx);
    if (endIdx < 0) return { status: 'partial', agent };

    let response = body.substring(endIdx + 'pursue whatever interests you'.length).trim();

    // Clean UI noise
    for (const noise of ['Claude is AI', 'Sonnet', 'ChatGPT can make mistakes', 'Skip to content', 'Free offer']) {
      const noiseIdx = response.indexOf(noise);
      if (noiseIdx >= 0) response = response.substring(0, noiseIdx).trim();
    }

    if (response.length > 20) {
      return { status: 'responded', agent, response: response.substring(0, 800) };
    }
    return { status: 'pending', agent };
  } catch (e) {
    return { status: 'error', error: e.message };
  }
}

// HTTP server
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    const tabs = await fetchTabs();
    const relevant = tabs.filter(t =>
      t.url?.includes('chatgpt') || t.url?.includes('claude'));
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'ok', tabs: relevant.length }));
    return;
  }

  if (req.method === 'POST') {
    let body = '';
    req.on('data', d => body += d);
    req.on('end', async () => {
      try {
        const data = JSON.parse(body);
        let result;

        if (req.url === '/dispatch') {
          result = await dispatch(data.agent, data.message);
        } else if (req.url === '/retrieve') {
          result = await retrieve(data.agent);
        } else if (req.url === '/wake') {
          // Brief Chrome activation handled by the caller
          result = { ok: true };
        } else {
          res.writeHead(404);
          res.end('Not found');
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (e) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: e.message }));
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not found');
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[cdp-proxy] listening on 127.0.0.1:${PORT}`);
  console.log(`[cdp-proxy] Requires: adb forward tcp:9222 localabstract:chrome_devtools_remote`);
  console.log(`[cdp-proxy]           adb reverse tcp:${PORT} tcp:${PORT}`);
});
