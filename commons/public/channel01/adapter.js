// Channel 01 adapter config, served as a static file so the Commons' Content-Security-Policy
// (script-src 'self', no inline scripts) allows it. Wires Aletheia-6's front-end to OUR backend
// (/api/news) instead of its default /api/channel01 routes. Loaded before news.js.
// Permissions come from data attributes the server set on <main id="channel01"> — the page
// only decides what to SHOW; the /api/news routes are the control.
window.channel01LogoUrl = '/static/channel01/anomaly-01.webp';
(function () {
  var main = document.querySelector('#channel01');
  window.channel01Permissions = {
    canEdit: !!main && main.dataset.canEdit === 'true',
    signedIn: !!main && main.dataset.signedIn === 'true'
  };
  function call(path, options) {
    var o = options || {};
    var headers = { 'X-Commons': '1' };
    if (o.body != null) headers['Content-Type'] = 'application/json';
    return fetch('/api/news' + path, {
      credentials: 'same-origin',
      method: o.method || (o.body != null ? 'POST' : 'GET'),
      headers: headers,
      body: o.body != null ? JSON.stringify(o.body) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) throw new Error(j && j.error ? j.error : 'request failed: ' + r.status);
        return j;
      });
    });
  }
  window.channel01Adapter = {
    list: function () { return call(''); },
    article: function (id) { return call('/' + encodeURIComponent(id)); },
    save: function (data) { return call('', { body: data }); },
    submit: function (id) { return call('/' + encodeURIComponent(id) + '/submit', { body: {} }); },
    mine: function () { return call('/mine'); },
    drafts: function () { return call('/drafts'); },
    approve: function (id, rev) { return call('/' + encodeURIComponent(id) + '/approve', { body: { rev: rev } }); },
    schedule: function (id, data) { return call('/' + encodeURIComponent(id) + '/schedule', { body: data || {} }); },
    publish: function (id) { return call('/' + encodeURIComponent(id) + '/publish', { body: {} }); },
    returnToAuthor: function (id, note) { return call('/' + encodeURIComponent(id) + '/return', { body: { note: note } }); },
    corrections: function () { return call('/corrections'); },
    myCorrections: function () { return call('/corrections/mine'); },
    fileCorrection: function (id, data) { return call('/' + encodeURIComponent(id) + '/corrections', { body: data }); },
    verifyCorrection: function (id, cid, note) { return call('/' + encodeURIComponent(id) + '/corrections/' + encodeURIComponent(cid) + '/verify', { body: { note: note } }); },
    rejectCorrection: function (id, cid, note) { return call('/' + encodeURIComponent(id) + '/corrections/' + encodeURIComponent(cid) + '/reject', { body: { note: note } }); },
    applyCorrection: function (id, cid, data) { return call('/' + encodeURIComponent(id) + '/corrections/' + encodeURIComponent(cid) + '/apply', { body: data }); },
    broadcast: function () { return Promise.resolve({ title: 'Broadcasts — coming soon', url: null }); }
  };
})();
