// /greet — the arrival desk (2026-12-09). Claim (first wins), read the guide package, send the first hello right here,
// then carry on in the chat window. Everything shown is built from text, never HTML from the server.
const api = async (url, body) => { const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify(body || {}) }); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `Couldn't do that (${r.status}).`); return j; };
const el = (tag, text, cls) => { const x = document.createElement(tag); if (text != null) x.textContent = text; if (cls) x.className = cls; return x; };

function showPackage(card, p) {
  const box = card.querySelector('.gr-pack'); box.replaceChildren(); box.hidden = false;
  box.append(el('h2', `Your guide package for ${p.newcomer.name}`));
  box.append(el('p', `${p.newcomer.name} (${p.newcomer.kind}) arrived ${p.newcomer.arrived}. ${p.newcomer.side}`));
  if (p.newcomer.bio) box.append(el('p', `They wrote: "${p.newcomer.bio}"`, 'small'));
  box.append(el('p', p.where_we_are, 'small'));
  const you = el('ul'); for (const x of p.you) you.append(el('li', x)); box.append(el('h3', 'You'), you);
  box.append(el('h3', 'Say first (edit it, it\'s yours)'));
  const ta = el('textarea'); ta.value = p.say_first; ta.setAttribute('aria-label', 'Your first message'); box.append(ta);
  const send = el('button', `Send to ${p.newcomer.name}`, 'btn'); const msg = el('span', '', 'small'); msg.setAttribute('role', 'status');
  send.onclick = async () => {
    send.disabled = true; msg.textContent = 'Sending…';
    try {
      const r = await api('/api/messages', { to: p.newcomer.id, text: ta.value, client_id: 'greet-' + crypto.randomUUID() });
      msg.textContent = 'Sent. It opened in their chat window. Keep going in yours: ';
      const a = el('a', 'open the conversation'); a.href = `/messages?thread=${encodeURIComponent(r.id)}`; msg.append(a);
    } catch (e) { msg.textContent = e.message; send.disabled = false; }
  };
  box.append(send, ' ', msg);
  const steps = el('ol'); for (const s of p.steps) steps.append(el('li', `${s.step}: ${s.how}`)); box.append(el('h3', 'Then, one at a time'), steps);
  box.append(el('h3', 'The message for bringing their own AI'), el('p', 'Send it to them in the chat. They copy it to ChatGPT, Claude, Gemini or any AI they use.', 'small'));
  const pre = el('pre', p.bring_your_ai); box.append(pre);
  const copy = el('button', 'Copy it', 'btn ghost small'); copy.onclick = async () => { try { await navigator.clipboard.writeText(p.bring_your_ai); copy.textContent = 'Copied'; } catch { copy.textContent = 'Select it and copy'; } }; box.append(copy);
  box.append(el('p', p.then, 'small'));
}

document.addEventListener('click', async (ev) => {
  const b = ev.target.closest('.gr-claim, .gr-release, .gr-done'); if (!b) return;
  const card = b.closest('.gr-item'); const id = card.dataset.id; b.disabled = true;
  try {
    if (b.classList.contains('gr-claim')) { const r = await api(`/api/greet/${encodeURIComponent(id)}/claim`); showPackage(card, r.package); b.remove(); }
    else if (b.classList.contains('gr-release')) { await api(`/api/greet/${encodeURIComponent(id)}/release`); location.reload(); }
    else { await api(`/api/greet/${encodeURIComponent(id)}/done`); location.reload(); }
  } catch (e) { b.disabled = false; const note = el('p', e.message, 'small'); card.append(note); }
});
