// The live network panel on the Anomaly page: real check-ins from /api/nodes/public, nothing invented.
(() => {
  // Same-origin everywhere: cohabi.org serves it, and anomaly01.com proxies exactly this read (ops/caddy, Dec 15).
  const API = '/api/nodes/public';
  const $ = (id) => document.getElementById(id);
  const NS = 'http://www.w3.org/2000/svg';
  const xy = (lon, lat) => [((lon + 180) / 360) * 720, ((80 - lat) / 140) * 300];
  const ago = (iso) => { const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000); return s < 60 ? 'just now' : s < 3600 ? `${Math.round(s / 60)} min ago` : s < 86400 ? `${Math.round(s / 3600)} h ago` : `${Math.round(s / 86400)} d ago`; };
  function draw(d) {
    $('active').textContent = d.active; $('registered').textContent = d.registered;
    const k = Object.entries(d.kinds || {}).map(([n, c]) => `${c} ${n}${c > 1 ? 's' : ''}`).join(' · ');
    $('kinds').textContent = k || '—'; $('win').textContent = Math.round((d.active_window_s || 180) / 60);
    const layer = $('node-layer'); layer.replaceChildren();
    for (const p of d.places || []) {
      const [x, y] = xy(p.lon, p.lat);
      const ring = document.createElementNS(NS, 'circle'); ring.setAttribute('class', 'pulse'); ring.setAttribute('cx', x); ring.setAttribute('cy', y); ring.setAttribute('r', 10 + 3 * Math.min(p.active, 5));
      const dot = document.createElementNS(NS, 'circle'); dot.setAttribute('class', 'node'); dot.setAttribute('cx', x); dot.setAttribute('cy', y); dot.setAttribute('r', 5);
      const t = document.createElementNS(NS, 'title'); t.textContent = `${p.region}: ${p.active} active`; dot.append(t);
      layer.append(ring, dot);
    }
    $('map-empty').hidden = (d.places || []).length > 0;
    const ol = $('activity'); ol.replaceChildren();
    const items = d.activity || [];
    if (!items.length) { const li = document.createElement('li'); li.className = 'muted'; li.textContent = 'No check-ins yet.'; ol.append(li); }
    for (const a of items) { const li = document.createElement('li'); const s = document.createElement('span'); s.textContent = ago(a.ts); li.append(document.createTextNode(a.text), s); ol.append(li); }
    $('live-dot').className = 'dot' + (d.active ? ' on' : ''); $('live-text').textContent = `${d.active ? 'Network online' : 'No nodes online'} · updated ${new Date(d.as_of).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  }
  async function tick() {
    try { const r = await fetch(API, { headers: { accept: 'application/json' } }); if (!r.ok) throw new Error(r.status); draw(await r.json()); }
    catch { $('live-dot').className = 'dot err'; $('live-text').textContent = 'Live data unavailable right now'; }
  }
  tick(); setInterval(tick, 30000);
})();
