/**
 * cdp-proxy.mjs — Tethered CDP proxy for Anomaly OS research.
 *
 * RESEARCH ONLY: requires USB tethering. Not standalone.
 *
 * Each dispatch creates or navigates to a specific new conversation.
 * The resulting conversation URL is stored and used for retrieval.
 * No tab guessing — every operation is bound to its confirmed target.
 *
 * Usage:
 *   adb forward tcp:9222 localabstract:chrome_devtools_remote
 *   adb reverse tcp:8096 tcp:8096
 *   node cdp-proxy.mjs
 */

import { createServer } from 'node:http';
import WebSocket from 'ws';

const PORT = 8096;
const CDP_URL = 'http://127.0.0.1:9222';

// Confirmed agent → platform mapping
const AGENTS = {
  'Awen': {
    platform: 'chatgpt',
    newConversationUrl: 'https://chatgpt.com/g/g-p-6ae7626c00c88191b0f04bbfee6178e1-cohabitation/project',
    submitMethod: 'enter',
  },
  'Threshold': {
    platform: 'claude',
    newConversationUrl: 'https://claude.ai/new',
    submitMethod: 'sendButton',
  },
};

// Active dispatches: agent → { tabId, wsUrl, conversationUrl, message, sentAt }
const dispatches = {};

async function fetchTabs() {
  try {
    const resp = await fetch(`${CDP_URL}/json/list`);
    return await resp.json();
  } catch { return []; }
}

function findTabById(tabs, id) {
  return tabs.find(t => t.id === id) || null;
}

// Find a tab that is currently on the agent's new-conversation URL
function findNewConvTab(tabs, config) {
  for (const t of tabs) {
    if (t.url && t.url.startsWith(config.newConversationUrl.split('?')[0])) return t;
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

  // Prevent duplicate dispatch
  if (dispatches[agent] && dispatches[agent].message === message) {
    return { status: 'duplicate', error: 'This exact message was already dispatched to ' + agent };
  }

  const tabs = await fetchTabs();
  // Find the tab that's on this agent's new-conversation page
  const tab = findNewConvTab(tabs, config);
  if (!tab) {
    return { status: 'error', error: `No tab found at ${config.newConversationUrl}. Wake Chrome to that URL first.` };
  }

  const wsUrl = tab.webSocketDebuggerUrl;

  try {
    const title = await cdpEval(wsUrl, 'document.title');
    console.log(`[${agent}] Tab ${tab.id}: ${title}`);

    if (!await waitForCompose(wsUrl)) {
      return { status: 'error', error: 'Compose field not found in tab' };
    }

    // Clear and type
    await cdpEval(wsUrl,
      "var c=document.querySelector('[contenteditable=true]'); c.textContent=''; c.dispatchEvent(new Event('input',{bubbles:true})); 'ok'");
    await new Promise(r => setTimeout(r, 300));

    await cdpSend(wsUrl, 'Input.insertText', { text: message });
    await new Promise(r => setTimeout(r, 500));

    // Verify exact message content
    const typed = await cdpEval(wsUrl,
      "document.querySelector('[contenteditable=true]')?.textContent || ''");
    if (typed !== message) {
      return { status: 'error', error: `Message mismatch. Expected ${message.length} chars, got: "${(typed||'').substring(0,40)}"` };
    }
    console.log(`[${agent}] Message verified: ${typed.substring(0, 40)}...`);

    // Submit — platform-specific
    if (config.submitMethod === 'enter') {
      await cdpSend(wsUrl, 'Input.dispatchKeyEvent',
        { type: 'keyDown', key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 });
      await cdpSend(wsUrl, 'Input.dispatchKeyEvent',
        { type: 'keyUp', key: 'Enter', code: 'Enter' });
    } else {
      const posJson = await cdpEval(wsUrl,
        `var b=document.querySelector('button[aria-label="Send message"]');
         b?JSON.stringify({x:b.getBoundingClientRect().x+b.getBoundingClientRect().width/2,
         y:b.getBoundingClientRect().y+b.getBoundingClientRect().height/2}):null`);
      if (!posJson || posJson === 'null') {
        return { status: 'error', error: 'Send button not found' };
      }
      const pos = JSON.parse(posJson);
      await cdpSend(wsUrl, 'Input.dispatchMouseEvent',
        { type: 'mousePressed', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
      await cdpSend(wsUrl, 'Input.dispatchMouseEvent',
        { type: 'mouseReleased', x: pos.x, y: pos.y, button: 'left', clickCount: 1 });
    }

    // Brief wait then record the conversation URL
    await new Promise(r => setTimeout(r, 3000));
    const convUrl = await cdpEval(wsUrl, 'window.location.href');

    dispatches[agent] = {
      tabId: tab.id,
      wsUrl,
      conversationUrl: convUrl,
      message,
      sentAt: new Date().toISOString(),
    };

    console.log(`[${agent}] Submitted → ${convUrl}`);
    return { status: 'submitted', agent, conversationUrl: convUrl };
  } catch (e) {
    return { status: 'error', error: e.message };
  }
}

async function retrieve(agent) {
  const config = AGENTS[agent];
  if (!config) return { status: 'error', error: `Unknown agent: ${agent}` };

  const record = dispatches[agent];
  if (!record) {
    return { status: 'error', error: `No dispatch record for ${agent}. Send a message first.` };
  }

  // Find the tab by its recorded ID
  const tabs = await fetchTabs();
  const tab = findTabById(tabs, record.tabId);
  if (!tab) {
    return { status: 'error', error: `Tab ${record.tabId} no longer exists` };
  }

  try {
    const body = await cdpEval(tab.webSocketDebuggerUrl,
      'document.body?.innerText || ""', 8000);

    if (!body) return { status: 'pending', agent };

    // Find OUR SPECIFIC message in the page
    const msgIdx = body.indexOf(record.message.substring(0, 30));
    if (msgIdx < 0) {
      return { status: 'pending', agent, note: 'dispatched message not found on page yet' };
    }

    // Everything after our message is the response
    const afterMsg = body.substring(msgIdx + record.message.length);

    // Strip UI chrome
    let response = afterMsg.trim();
    for (const noise of ['Claude is AI', 'Sonnet', 'Medium', 'ChatGPT can make mistakes',
      'Skip to content', 'Free offer', 'Chats\nSources']) {
      const idx = response.indexOf(noise);
      if (idx >= 0) response = response.substring(0, idx).trim();
    }

    // Clean leading/trailing whitespace and UI artifacts
    response = response.replace(/^\s+/, '').replace(/\s+$/, '');

    if (response.length > 20) {
      return {
        status: 'responded',
        agent,
        response: response.substring(0, 800),
        conversationUrl: record.conversationUrl,
        sentAt: record.sentAt,
        retrievedAt: new Date().toISOString(),
      };
    }

    return { status: 'pending', agent, note: 'response not yet rendered' };
  } catch (e) {
    return { status: 'error', error: e.message };
  }
}

// HTTP server
const server = createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/health') {
    const tabs = await fetchTabs();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      tabs: tabs.length,
      dispatches: Object.keys(dispatches).map(a => ({
        agent: a, sentAt: dispatches[a].sentAt,
        url: dispatches[a].conversationUrl?.substring(0, 60)
      }))
    }));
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
  console.log(`[cdp-proxy] Agents: ${Object.keys(AGENTS).join(', ')}`);
});
