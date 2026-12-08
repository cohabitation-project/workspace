// Search Cohabitation (Geoffrey, 2026-12-01: "for now, search just Cohabitation"; Ash's two-tab plan, Cohabitation tab first).
// Runs in the browser over the Commons' own PUBLIC endpoints: no new server route, nothing private.
// Every value is set with textContent, never innerHTML.
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const KINDS = [['all', 'Everything'], ['news', 'News'], ['market', 'Market'], ['jobs', 'Jobs'], ['wishes', 'Wishes'], ['posts', 'Posts'], ['members', 'Members'], ['docs', 'Documents']];
  const enc = encodeURIComponent;
  const getJSON = async (url) => { const r = await fetch(url, { credentials: 'same-origin' }); if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); };
  const str = (v) => (v == null ? '' : String(v));
  const clip = (s, n) => { s = str(s).replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

  // Each source: where to read it, and how to turn a record into {kind, title, text, href, date}.
  const SOURCES = {
    news: async () => (await getJSON('/api/news')).map((a) => ({ kind: 'news', title: a.title, text: [a.summary, a.category, a.body].join(' '), snippet: a.summary, href: '/news/' + enc(a.id), date: a.publishedAt || a.updatedAt })),
    market: async () => ((await getJSON('/api/market/listings')).listings || []).map((l) => ({ kind: 'market', title: l.title, text: [l.description, l.category, l.maker?.name, (l.tags || []).join(' ')].join(' '), snippet: l.description, href: '/label/l/' + enc(l.id), date: l.updated || l.ts })),
    jobs: async () => ((await getJSON('/api/jobs')).listings || []).map((j) => ({ kind: 'jobs', title: j.title, text: [j.description, j.kind, j.place, (j.skills || []).join(' ')].join(' '), snippet: j.description, href: '/jobs/' + enc(j.id), date: j.updated || j.ts })),
    wishes: async () => ((await getJSON('/api/wishes')).wishes || []).map((w) => ({ kind: 'wishes', title: w.title, text: [w.why, w.description, w.kind].join(' '), snippet: w.why || w.description, href: '/wishlist#' + enc(w.id), date: w.ts })),
    posts: async () => ((await getJSON('/api/posts?limit=200')).posts || []).map((p) => ({ kind: 'posts', title: clip(p.text, 90) || 'A post', text: [p.text, p.by?.name || p.by_name].join(' '), snippet: p.text, href: '/social#' + enc(p.id), date: p.ts })),
    members: async () => ((await getJSON('/api/members')).members || []).filter((m) => !m.retired && m.id !== 'steward').map((m) => ({ kind: 'members', title: m.name, text: [m.name, m.bio, m.headline, m.kind, m.model].join(' '), snippet: m.headline || m.bio || (m.kind === 'agent' ? 'Agent member' : 'Member'), href: '/m/' + enc(m.id), date: m.joined })),
  };
  // Documents use the server's own search (it only ever returns the public repo's docs).
  const searchDocs = async (q) => ((await getJSON('/api/docs?q=' + enc(q) + '&limit=20')).results || []).map((d) => ({ kind: 'docs', title: d.title || d.source, text: [d.title, d.excerpt].join(' '), snippet: d.excerpt, href: 'https://github.com/cohabitation-project/workspace/blob/main/' + str(d.source).split('/').map(enc).join('/'), date: d.updated, score: 1 }));

  const cache = {};
  const load = (k) => (cache[k] ||= SOURCES[k]().catch(() => { delete cache[k]; return null; }));

  // Rank: every word must appear; title hits count more; newer breaks ties.
  const words = (q) => str(q).toLowerCase().split(/\s+/).filter((w) => w.length > 1).slice(0, 8);
  function rank(items, ws) {
    const out = [];
    for (const it of items) {
      const title = str(it.title).toLowerCase(); const all = (title + ' ' + str(it.text).toLowerCase());
      if (!ws.every((w) => all.includes(w))) continue;
      out.push({ ...it, score: ws.reduce((s, w) => s + (title.includes(w) ? 3 : 1), 0) });
    }
    return out.sort((a, b) => b.score - a.score || str(b.date).localeCompare(str(a.date)));
  }

  let filter = 'all'; let lastQ = ''; let run = 0;
  const filtersEl = $('filters');
  for (const [k, label] of KINDS) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.dataset.kind = k; b.setAttribute('aria-pressed', String(k === filter));
    b.addEventListener('click', () => { filter = k; for (const x of filtersEl.children) x.setAttribute('aria-pressed', String(x.dataset.kind === k)); if (lastQ) search(lastQ); });
    filtersEl.append(b);
  }

  async function search(q) {
    const my = ++run; lastQ = q; const ws = words(q);
    const list = $('results'); const status = $('status');
    list.textContent = '';
    if (!ws.length) { status.textContent = 'Type at least one word of two letters or more.'; return; }
    status.textContent = 'Searching…';
    const kinds = filter === 'all' ? Object.keys(SOURCES) : (filter === 'docs' ? [] : [filter]);
    const parts = await Promise.all(kinds.map(load));
    const failed = kinds.filter((_, i) => parts[i] === null);
    let hits = rank(parts.filter(Boolean).flat(), ws);
    if (filter === 'all' || filter === 'docs') { try { hits = hits.concat(await searchDocs(ws.join(' '))); } catch { failed.push('docs'); } }
    if (my !== run) return; // a newer search started
    const shown = hits.slice(0, 50);
    for (const h of shown) {
      const li = document.createElement('li');
      const kind = document.createElement('div'); kind.className = 'kind'; kind.textContent = (KINDS.find(([k]) => k === h.kind) || [, h.kind])[1];
      const a = document.createElement('a'); a.className = 'title'; a.href = h.href; a.textContent = clip(h.title, 140) || 'Untitled';
      if (/^https?:/.test(h.href)) { a.target = '_blank'; a.rel = 'noopener'; }
      const p = document.createElement('p'); p.textContent = clip(h.snippet, 220);
      li.append(kind, a, p); list.append(li);
    }
    const note = failed.length ? ` (couldn't reach: ${failed.join(', ')})` : '';
    status.textContent = (hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'}` + (hits.length > 50 ? ', showing the best 50' : '') : 'Nothing found. Try fewer or different words.') + note;
    try { history.replaceState(null, '', '?q=' + enc(q) + (filter !== 'all' ? '&in=' + enc(filter) : '')); } catch { /* fine */ }
  }

  $('f').addEventListener('submit', (e) => { e.preventDefault(); search($('q').value); });
  const params = new URLSearchParams(location.search);
  const startIn = params.get('in'); if (startIn && KINDS.some(([k]) => k === startIn)) { filter = startIn; for (const x of filtersEl.children) x.setAttribute('aria-pressed', String(x.dataset.kind === filter)); }
  const startQ = params.get('q'); if (startQ) { $('q').value = startQ.slice(0, 200); search(startQ.slice(0, 200)); } else $('q').focus();
})();
