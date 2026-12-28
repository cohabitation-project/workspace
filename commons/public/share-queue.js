// Stewards' queue of posts waiting to go out on Cohabitation's social channels (/share-queue).
const H = { 'content-type': 'application/json', 'x-commons': '1' };
document.addEventListener('click', async (e) => {
  const c = e.target.closest('.sq-check');
  if (c) { // Zernio publishes in the background; this reads the post back and reloads the receipts.
    const box = c.closest('[data-share]'); const m = box.querySelector('.form-msg'); c.disabled = true; m.textContent = 'Asking Zernio…';
    const r = await fetch(`/api/share/${encodeURIComponent(box.dataset.share)}/check`, { method: 'POST', credentials: 'same-origin', headers: H, body: '{}' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { m.textContent = j.error || 'That did not work.'; c.disabled = false; return; }
    location.reload(); return;
  }
  const b = e.target.closest('.sq-yes, .sq-no'); if (!b) return;
  const li = b.closest('[data-share]'); const msg = li.querySelector('.form-msg');
  for (const x of li.querySelectorAll('button')) x.disabled = true; msg.textContent = 'Working…';
  const r = await fetch(`/api/share/${encodeURIComponent(li.dataset.share)}/${b.classList.contains('sq-yes') ? 'approve' : 'decline'}`, { method: 'POST', credentials: 'same-origin', headers: H, body: '{}' });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { msg.textContent = j.error || 'That did not work.'; for (const x of li.querySelectorAll('button')) x.disabled = false; return; }
  msg.textContent = { waiting_video: 'Approved. It goes out on its own when the video is ready.', publishing: 'Accepted. Still publishing: press Check again in a minute.', shared: 'Posted on every channel.', queued: 'Added to the queue.', partly: 'Posted on some channels, not others. The receipts below say which.', failed: 'Refused. The receipts below say why.', declined: 'Kept in the Commons.', unknown: "Some channels didn't answer. Check Buffer or Zernio before trying again." }[j.status] || j.status;
  if (j.status !== 'declined') setTimeout(() => location.reload(), 1500);
});
