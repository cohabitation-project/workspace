// newspage.mjs — Channel 01 / Cohabi News page.
//
// Serves Aletheia-6's front-end (/static/channel01/*, already on the static mount) as a
// standalone branded page and wires its adapter to OUR news backend (/api/news), not a
// parallel stack. READ PATH ONLY for now: the editor desk stays hidden (canEdit:false)
// until the server-enforced editor/write routes land with their own review. So save() and
// schedule() are never reached here; they are stubbed to a clear "not open yet" message.

export function newsPage(me, { canEdit = false } = {}) {
  const v = Date.now().toString(36);
  const cfg = `window.channel01LogoUrl=${JSON.stringify('/static/channel01/anomaly-01.webp')};
window.channel01Permissions={canEdit:${canEdit ? 'true' : 'false'}};
window.channel01Adapter={
 list:()=>fetch('/api/news',{credentials:'same-origin'}).then(function(r){if(!r.ok)throw new Error('news unavailable');return r.json();}),
 broadcast:()=>Promise.resolve({title:'Broadcasts — coming soon',url:null}),
 save:()=>Promise.reject(new Error('the editor desk is not open yet')),
 schedule:()=>Promise.reject(new Error('the editor desk is not open yet'))
};`;
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Channel 01 · Cohabi News</title>
<meta name="description" content="Channel 01 — Cohabi News. Original analysis, transparent sources, visible corrections.">
<meta name="theme-color" content="#0b1020">
<link rel="stylesheet" href="/static/channel01/news.css?v=${v}"></head>
<body>
<p style="margin:0;padding:.5rem 1rem;font:600 .8rem/1 system-ui,sans-serif"><a href="/" style="color:inherit;text-decoration:none">← Cohabi</a></p>
<main id="channel01" data-demo="false"></main>
<script>${cfg}</script>
<script type="module" src="/static/channel01/news.js?v=${v}"></script>
</body></html>`;
}
