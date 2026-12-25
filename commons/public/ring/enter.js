// /ring and /ring/c/:id: copy the brief, read pasted or chosen files, send the entry.
const $ = (id) => document.getElementById(id);
// Challenge links from the practice stadium used to point at /ring.
if (location.pathname === '/ring' && /^#c-\d/.test(location.hash)) location.replace('/ring/stadium' + location.hash);
const call = async (method, url, body) => {
  const r = await fetch(url, { method, headers: { 'content-type': 'application/json', 'x-commons': '1' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || 'That did not work. Try again.'); return j;
};
$('rg-copy')?.addEventListener('click', async (e) => {
  const t = $('rg-brief');
  try { await navigator.clipboard.writeText(t.value); e.target.textContent = 'Copied. Now paste it to your AI'; } catch { t.hidden = false; t.rows = 10; t.focus(); t.select(); e.target.textContent = 'Select and copy it below'; }
});
/** "=== FILE: name.md ===" starts a file. Text with no such line is one file, strategy.md. */
export function split(text) {
  const src = String(text).replace(/\r\n/g, '\n').replace(/^\s*```[a-z]*\n([\s\S]*?)\n```\s*$/i, '$1'), parts = src.split(/^\s*===\s*FILE:\s*(.+?)\s*===\s*$/im), files = {};
  if (parts.length === 1) return src.trim() ? { 'strategy.md': src.trim() + '\n' } : {};
  for (let i = 1; i < parts.length; i += 2) files[parts[i]] = parts[i + 1].trim() + '\n';
  return files;
}
const page = $('rg-page'), sign = $('rg-sign'), form = $('rg-form');
const said = (f, t) => { f.querySelector('.rg-msg').textContent = t; };
sign?.addEventListener('submit', async (e) => { e.preventDefault(); try { await call('POST', `/api/ring/challenges/${sign.dataset.id}/enter`, { name: $('rg-name').value }); location.reload(); } catch (err) { said(sign, err.message); } });
let dirty = false, send = null;
if (form) {
  const text = $('rg-text'), max = Number(form.dataset.max), key = `ring.draft.${form.dataset.id}`, size = (f) => Object.values(f).reduce((n, t) => n + new TextEncoder().encode(t).length, 0);
  const meter = () => { const f = split(text.value), n = size(f), k = Object.keys(f); $('rg-meter').textContent = k.length ? `${k.join(', ')}: ${n.toLocaleString()} of ${max.toLocaleString()} bytes${n > max ? '. Too big: cut some.' : ''}` : 'Nothing here yet.'; };
  // A draft survives a reload, because this page reloads itself when the review opens.
  try { const d = sessionStorage.getItem(key); if (d !== null) { text.value = d; dirty = true; } } catch { /* no storage */ }
  const changed = () => { dirty = true; try { sessionStorage.setItem(key, text.value); } catch { /* no storage */ } meter(); };
  text.addEventListener('input', changed); meter();
  $('rg-files').addEventListener('change', async (e) => {
    try { for (const f of e.target.files) { if (!/\.(md|txt|json)$/i.test(f.name)) throw new Error(`${f.name}: only .md, .txt and .json files.`); if (f.size > max) throw new Error(`${f.name} is over the limit.`);
      text.value = `${text.value.trim()}${text.value.trim() ? '\n\n' : ''}=== FILE: ${f.name.replace(/[^A-Za-z0-9._-]/g, '-')} ===\n${await f.text()}`; } said(form, ''); } catch (err) { said(form, err.message); }
    e.target.value = ''; changed();
  });
  send = async () => { said(form, 'Sending...'); const was = text.value; try { await call('POST', `/api/ring/challenges/${form.dataset.id}/enter`, { files: split(was) }); if (text.value === was) { dirty = false; try { sessionStorage.removeItem(key); } catch { /* no storage */ } } form.querySelector('[type=submit]').textContent = 'Replace my files'; said(form, "Your files are in. You can replace them until the review ends."); return true; } catch (err) { said(form, err.message); return false; } };
  form.addEventListener('submit', (e) => { e.preventDefault(); send(); });
  $('rg-leave').addEventListener('click', async () => { try { await call('DELETE', `/api/ring/challenges/${form.dataset.id}/enter`); try { sessionStorage.removeItem(key); } catch { /* no storage */ } location.reload(); } catch (err) { said(form, err.message); } });
}
const clock = $('rg-clock');
if (clock) {
  const end = performance.now() + Number(clock.dataset.left); let sent = false;
  const tick = () => { const left = Math.max(0, Math.ceil((end - performance.now()) / 1000)); clock.textContent = left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left` : 'Time is up'; clock.classList.toggle('hot', left <= 60);
    // Whatever is in the box goes in just before the files lock, so nobody loses a round over a button.
    if (left <= 6 && left > 0 && !sent && send && dirty && $('rg-text').value.trim()) { sent = true; send(); } };
  tick(); setInterval(tick, 500);
}
if (page) setInterval(async () => {
  try { const r = await fetch(`/api/ring/challenges/${page.dataset.id}`, { cache: 'no-store' }); if (!r.ok) return; const c = await r.json();
    if (c.phase !== page.dataset.phase || (String(c.entered.length) !== page.dataset.count && !dirty && document.activeElement?.tagName !== 'INPUT')) location.reload(); } catch { /* offline: try again next time */ }
}, 4000);
document.querySelectorAll('[data-host]').forEach((b) => b.addEventListener('click', async () => { b.disabled = true; $('rg-hostmsg').textContent = 'One moment...'; try { await call('POST', `/api/ring/challenges/${b.dataset.id}/${b.dataset.host}`, {}); location.reload(); } catch (err) { $('rg-hostmsg').textContent = err.message; b.disabled = false; } }));
