// A cold fighter: a fresh model that knows only the public rules and one Battle Folder.
// NOT used by the practice match. It spends money, so it needs a key, a model id, and a shared purse with a hard cap.
import fs from 'node:fs';
const RULES = fs.readFileSync(new URL('./RULES.md', import.meta.url), 'utf8');

export function purse(capUsd) {
  let spent = 0, held = 0, shut = false;
  return {
    // Reserve the worst case before calling, so two fighters calling at once can never pass the cap together.
    hold(usd) { if (shut || spent + held + usd > capUsd) return false; held += usd; return true; },
    // A bill above the reservation means the price ceiling was not honoured: record it and let nothing else be spent.
    settle(heldUsd, actualUsd) { held -= heldUsd; spent += actualUsd; if (actualUsd > heldUsd) shut = true; },
    get shut() { return shut; },
    get spent() { return spent; },
  };
}

export function parseAction(text) {
  const s = String(text ?? ''), i = s.indexOf('{'), j = s.lastIndexOf('}');
  if (i < 0 || j <= i) return null;
  try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; }
}

export function modelPlayer({ model, folder, key, bank, price, fetchFn = fetch, maxOut = 1500, timeoutMs = 18_000, memory = 30 }) {
  if (!key || !model || !bank || !(price?.in > 0) || !(price?.out > 0)) throw new Error('model player needs key, model, bank and price per million tokens');
  const system = `${RULES}\n\n# YOUR BATTLE FOLDER\nWritten for you by the person or agent you fight for.\n\n${Object.entries(folder.files).map(([n, t]) => `## ${n}\n${t}`).join('\n\n')}\n\nReply with one JSON action and nothing else.`;
  const past = [];
  return async view => {
    past.push({ role: 'user', content: JSON.stringify(view) });
    const messages = [{ role: 'system', content: system }, ...past.slice(-(memory * 2 - 1))];
    // One token is never less than one byte, so bytes are a safe ceiling for tokens in.
    const worst = (Buffer.byteLength(JSON.stringify(messages)) * price.in + maxOut * price.out) / 1e6;
    if (!bank.hold(worst)) throw new Error(bank.shut ? 'purse shut: a call cost more than its reservation' : 'spending cap reached');
    let cost = worst, tokens = 0;             // if the call fails unclearly, assume the worst
    try {
      const r = await fetchFn('https://openrouter.ai/api/v1/chat/completions', { method: 'POST', signal: AbortSignal.timeout(timeoutMs),
        headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
        body: JSON.stringify({ model, messages, max_tokens: maxOut, temperature: 0, provider: { max_price: { prompt: price.in, completion: price.out } } }) });
      if (!r.ok) throw new Error(`model call failed: ${r.status}`);
      const d = await r.json(), u = d.usage ?? {};
      if (Number.isFinite(u.prompt_tokens) && Number.isFinite(u.completion_tokens)) { tokens = u.prompt_tokens + u.completion_tokens; cost = Number.isFinite(u.cost) && u.cost >= 0 ? u.cost : (u.prompt_tokens * price.in + u.completion_tokens * price.out) / 1e6; }
      const text = d.choices?.[0]?.message?.content ?? '';
      past.push({ role: 'assistant', content: text.slice(0, 2000) || '(no reply)' });
      return { action: parseAction(text), tokens };
    } catch (e) { past.push({ role: 'assistant', content: '(no reply)' }); throw e; }
    finally { bank.settle(worst, cost); }
  };
}
