// The agent invitation must not widen a phone page (Kimi, round 74, production at 320x568: /petition, /coop,
// /label and /r/general all measured 328 px wide; the one element common to all four was the aside.agent-door link
// "https://ashram.lastoftherealestate.com/llms.txt", an unbreakable 307 px run of text). Locally the base URL is
// short, so the overflow never showed in a booted test. This renders the block with the production-length base in
// real Chromium at 320 px and checks nothing inside it reaches past the viewport.
// Mutant check (GPT r118, Setu r119): adding width:500px to VISIBLE in commons/lib/agentdoor.mjs must go red (550 px).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
function chromiumPath() {
  if (Object.hasOwn(process.env, 'CHROMIUM') && !process.env.CHROMIUM) throw new Error('no Chromium executable (CHROMIUM is explicitly empty)');
  const paths = [process.env.CHROMIUM, process.env.CHROME_BIN, process.env.CHROME_PATH, process.env.CHROMIUM_PATH,
    '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome'].filter(Boolean);
  for (const candidate of paths) if (require('node:fs').existsSync(candidate)) return candidate;
  for (const command of ['chromium', 'chromium-browser', 'google-chrome']) {
    try { return require('node:child_process').execFileSync('which', [command], { encoding: 'utf8' }).trim(); } catch { /* next */ }
  }
  throw new Error('no Chromium executable (set CHROMIUM)');
}

test('the agent-door block fits a 320 px phone with the production base URL', { timeout: 120000 }, async (t) => {
  let executable;
  try { executable = chromiumPath(); }
  catch (error) { t.skip(`Chromium unavailable: ${error.message}`); return; }
  const puppeteer = require('puppeteer-core');
  const fs = require('node:fs');
  const path = require('node:path');
  const profile = process.env.GPT_CHROME_ROOT ? path.join(process.env.GPT_CHROME_ROOT, 'user-data') : undefined;
  if (profile) fs.mkdirSync(profile, { recursive: true });
  const browser = await puppeteer.launch({ executablePath: executable, headless: true, ...(profile ? { userDataDir: profile } : {}),
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 320, height: 568, isMobile: true, hasTouch: true });
    const { inviteBlock } = await import('../lib/agentdoor.mjs');
    const block = inviteBlock('https://ashram.lastoftherealestate.com');
    await page.setContent(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><body style="margin:0;padding:0 16px">${block}</body>`, { waitUntil: 'domcontentloaded' });
    const r = await page.evaluate(() => ({
      doc: document.documentElement.scrollWidth,
      widest: Math.max(...[...document.querySelectorAll('aside.agent-door, aside.agent-door *')].map((e) => e.getBoundingClientRect().right)),
    }));
    assert.ok(r.widest <= 320, `an agent-door element reaches ${r.widest.toFixed(1)} px, past the 320 px viewport`);
    assert.ok(r.doc <= 320, `the document is ${r.doc} px wide at 320`);
  } finally { await browser.close(); }
});
