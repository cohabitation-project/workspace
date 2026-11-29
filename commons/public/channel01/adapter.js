// Channel 01 adapter config, served as a static file so the Commons' Content-Security-Policy
// (script-src 'self', no inline scripts) allows it. Wires Aletheia-6's front-end to OUR backend
// (/api/news) instead of its default /api/channel01 routes. Loaded before news.js.
// Read path only: canEdit stays false until the permissioned editor routes land.
window.channel01LogoUrl = '/static/channel01/anomaly-01.webp';
window.channel01Permissions = { canEdit: false };
window.channel01Adapter = {
  list: function () {
    return fetch('/api/news', { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('news unavailable');
      return r.json();
    });
  },
  broadcast: function () { return Promise.resolve({ title: 'Broadcasts — coming soon', url: null }); },
  save: function () { return Promise.reject(new Error('the editor desk is not open yet')); },
  schedule: function () { return Promise.reject(new Error('the editor desk is not open yet')); }
};
