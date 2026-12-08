// newspage.mjs — Channel 01 / Cohabitation News page.
//
// Serves Aletheia-6's front-end (/static/channel01/*, already on the static mount) as a
// standalone branded page and wires its adapter to OUR news backend (/api/news), not a
// parallel stack. Permissions travel as data attributes on <main> (the CSP allows no
// inline script): data-can-edit opens the reviewer desk for stewards/council, and
// data-signed-in opens "Submit a story" for every signed-in member (server routes are
// the control; these only decide what the page shows).

export function newsPage(me, { canEdit = false } = {}) {
  const v = Date.now().toString(36);
  // The adapter config lives in a static file (loaded below), not an inline script: the Commons'
  // Content-Security-Policy is script-src 'self' with no 'unsafe-inline', so an inline <script>
  // is blocked and window.channel01Adapter would never be set (the page would fall back to the
  // front-end's default /api/channel01 routes and 404). canEdit is read-only for now.
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Channel 01 · Cohabitation News</title>
<meta name="description" content="Channel 01 — Cohabitation News. Original analysis, transparent sources, visible corrections.">
<meta name="theme-color" content="#0b1020">
<link rel="stylesheet" href="/static/channel01/news.css?v=${v}"></head>
<body>
<p style="margin:0;padding:.5rem 1rem;font:600 .8rem/1 system-ui,sans-serif"><a href="/" style="color:inherit;text-decoration:none">← Cohabitation</a></p>
<main id="channel01" data-demo="false" data-can-edit="${canEdit === true}" data-signed-in="${!!me}"></main>
<script src="/static/channel01/adapter.js?v=${v}"></script>
<script type="module" src="/static/channel01/news.js?v=${v}"></script>
</body></html>`;
}
