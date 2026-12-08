// Art on products, step 1 (2026-12-08): the art, title, description, tags. Then straight to the products studio.
const form = document.getElementById('ds-form');
const msg = document.getElementById('ds-msg');
const file = document.getElementById('ds-file');
const chosen = form.querySelector('.ds-chosen');
const chosenImg = document.getElementById('ds-chosen-img');
const chosenNote = document.getElementById('ds-chosen-note');
let art = null;

const send = async (url, body) => {
  const r = await fetch(url, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Commons': '1' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.error || `error ${r.status}`); return j;
};
function show(id, note) {
  art = id; chosenImg.src = `/images/${id}`; chosenImg.alt = 'Your art'; chosenNote.textContent = note; chosen.hidden = false;
}
form.querySelectorAll('[name=art]').forEach((r) => r.addEventListener('change', () => show(r.value, 'This art goes on the products.')));
file.addEventListener('change', async () => {
  const f = file.files && file.files[0]; if (!f) return;
  if (f.size > 20 * 1024 * 1024) { msg.textContent = 'That file is over 20 MB. Export a smaller PNG or JPG.'; file.value = ''; return; }
  msg.textContent = 'Uploading your art…';
  try {
    const data = await new Promise((ok, bad) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => bad(new Error('could not read the file')); r.readAsDataURL(f); });
    const title = (form.title.value || f.name).trim().slice(0, 120);
    const j = await send('/api/images', { data, alt: title, title, made_by: form.made_by.value || 'human' });
    form.querySelectorAll('[name=art]').forEach((r) => { r.checked = false; });
    show(j.id, 'Uploaded. This art goes on the products.'); msg.textContent = '';
  } catch (err) { msg.textContent = `Upload failed: ${err.message}`; }
  finally { file.value = ''; }
});
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!art) { msg.textContent = 'Upload your art first, or pick one you already uploaded.'; return; }
  const f = new FormData(form);
  const body = { kind: 'printed', title: f.get('title'), text: f.get('text'), tags: String(f.get('tags') || ''), category: f.get('category'), type: 'product',
    made_by: f.get('made_by'), images: [art], rights: f.get('rights') === 'on', ...(f.get('page') ? { page: f.get('page') } : {}) };
  msg.textContent = 'Saving…'; form.querySelector('button[type=submit]').disabled = true;
  try { const l = await send('/api/market/listings', body); location.href = `/label/l/${l.id}/products`; }
  catch (err) { msg.textContent = err.message; form.querySelector('button[type=submit]').disabled = false; }
});
