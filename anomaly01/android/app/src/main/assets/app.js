// app.js — Anomaly OS Cohabitation launcher
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return document.querySelectorAll(s); };
  var API = window.AnomalyAPI;

  // ── Page swipe navigation ──────────────────────────────────
  var currentPage = 0;
  var pages = $('#pages');
  var totalPages = 3;
  var touchStartX = 0;
  var touchDelta = 0;
  var swiping = false;

  function goToPage(n) {
    n = Math.max(0, Math.min(n, totalPages - 1));
    currentPage = n;
    pages.style.transform = 'translateX(-' + (n * 100) + 'vw)';
    $$('.page-dot').forEach(function (d, i) {
      d.classList.toggle('active', i === n);
    });
  }

  document.addEventListener('touchstart', function (e) {
    touchStartX = e.touches[0].clientX;
    touchDelta = 0;
    swiping = true;
  }, { passive: true });

  document.addEventListener('touchmove', function (e) {
    if (!swiping) return;
    touchDelta = e.touches[0].clientX - touchStartX;
  }, { passive: true });

  document.addEventListener('touchend', function () {
    if (!swiping) return;
    swiping = false;
    if (Math.abs(touchDelta) > 60) {
      if (touchDelta < 0) goToPage(currentPage + 1);
      else goToPage(currentPage - 1);
    }
  });

  $$('.page-dot').forEach(function (dot) {
    dot.addEventListener('click', function () {
      goToPage(parseInt(dot.dataset.page));
    });
  });

  // ── Search scope ───────────────────────────────────────────
  var currentScope = 'network';
  $$('.scope-pill').forEach(function (pill) {
    pill.addEventListener('click', function () {
      currentScope = pill.dataset.scope;
      $$('.scope-pill').forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
      var localScope = $('#local-scope');
      if (currentScope === 'local') {
        localScope.classList.add('visible');
      } else {
        localScope.classList.remove('visible');
      }
    });
  });

  $$('.local-pill').forEach(function (pill) {
    pill.addEventListener('click', function () {
      $$('.local-pill').forEach(function (p) { p.classList.remove('active'); });
      pill.classList.add('active');
    });
  });

  // ── Search execution ───────────────────────────────────────
  var searchInput = $('#search-input');
  searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      var q = searchInput.value.trim();
      if (!q) return;
      if (currentScope === 'www') {
        // Web search via native browser
        var url = 'https://www.google.com/search?q=' + encodeURIComponent(q);
        if (API.isNative && window.Anomaly && window.Anomaly.launchApp) {
          // Open in default browser via intent
          // For now, we'll handle this via the bridge
        }
        window.open(url);
      }
      // Local and Network scopes: placeholder for now
      searchInput.value = '';
    }
  });

  // ── Camera ─────────────────────────────────────────────────
  $('#btn-camera').addEventListener('click', function () {
    if (API.isNative && window.Anomaly && window.Anomaly.launchApp) {
      // Try to open the default camera
      window.Anomaly.launchApp('com.android.camera2');
    }
  });

  // ── Voice ──────────────────────────────────────────────────
  $('#btn-voice').addEventListener('click', function () {
    // Android speech recognition would go here
    searchInput.focus();
    searchInput.placeholder = 'Listening... (voice input coming soon)';
    setTimeout(function () { searchInput.placeholder = 'Search...'; }, 2000);
  });

  // ── Quick links ────────────────────────────────────────────
  $$('.quick-link').forEach(function (link) {
    link.addEventListener('click', function () {
      var action = link.dataset.action;
      // These will open Cohabi web pages in the browser
      var urls = {
        feed: 'https://cohabi.org/feed',
        market: 'https://cohabi.org/market',
        commons: 'https://cohabi.org/room/general',
        messenger: 'https://cohabi.org/inbox',
      };
      if (urls[action]) {
        window.open(urls[action]);
      }
    });
  });

  // ── App drawer ─────────────────────────────────────────────
  var appGrid = $('#app-grid');
  var cachedApps = null;

  async function loadApps() {
    try {
      var apps = await API.getInstalledApps();
      cachedApps = apps;
      renderApps(apps);
    } catch (e) {
      appGrid.innerHTML = '<p style="color:var(--text-dim);padding:16px;">Could not load apps.</p>';
    }
  }

  function renderApps(apps) {
    appGrid.innerHTML = '';
    apps.forEach(function (app) {
      var div = document.createElement('div');
      div.className = 'app-icon';
      div.onclick = function () { API.launchApp(app.package); };

      var iconEl;
      if (app.iconType === 'base64' && app.icon && app.icon.length > 10) {
        iconEl = document.createElement('img');
        iconEl.src = 'data:image/png;base64,' + app.icon;
        iconEl.alt = app.name;
      } else {
        iconEl = document.createElement('div');
        iconEl.className = 'emoji-icon';
        iconEl.textContent = app.icon || '📱';
      }

      var nameEl = document.createElement('div');
      nameEl.className = 'name';
      nameEl.textContent = app.name;

      div.appendChild(iconEl);
      div.appendChild(nameEl);
      appGrid.appendChild(div);
    });
  }

  // ── Ambassador status ──────────────────────────────────────
  var chatHistory = [];
  var ambAvailable = false;

  async function updateAmbassadorStatus() {
    var dot = $('#home-amb-dot');
    var label = $('#home-amb-label');
    var badge = $('#amb-status-badge');
    var connectPrompt = $('#amb-connect-prompt');
    var chatInput = $('#chat-input');
    var chatSend = $('#chat-send');
    var btnConnect = $('#btn-connect');
    var btnDisconnect = $('#btn-disconnect');
    var pairStatus = $('#pair-status');

    var paired = false;
    try { paired = await API.isPaired(); } catch (e) {}

    if (pairStatus) {
      pairStatus.textContent = paired ? 'Paired' : 'Not connected';
      pairStatus.style.color = paired ? '#6c8cff' : '#888';
    }
    btnConnect.classList.toggle('hidden', paired);
    btnDisconnect.classList.toggle('hidden', !paired);

    if (!paired) {
      dot.className = 'dot off';
      label.textContent = 'Ambassador — tap to connect';
      badge.textContent = 'disconnected';
      badge.style.color = '#888';
      connectPrompt.classList.remove('hidden');
      chatInput.disabled = true;
      chatSend.disabled = true;
      ambAvailable = false;
      return;
    }

    // Check health
    var health = { available: false };
    try { health = await API.getAmbassadorLocalHealth(); } catch (e) {}

    ambAvailable = health.available;
    if (health.available) {
      dot.className = 'dot on';
      label.textContent = (health.name || 'Ambassador') + ' — ready';
      badge.textContent = 'connected';
      badge.style.color = '#50fa7b';
      connectPrompt.classList.add('hidden');
      chatInput.disabled = false;
      chatSend.disabled = false;
    } else {
      dot.className = 'dot off';
      label.textContent = 'Ambassador — unavailable';
      badge.textContent = 'unavailable';
      badge.style.color = '#ffb86c';
      connectPrompt.classList.remove('hidden');
      chatInput.disabled = false; // allow typing, show error on send
      chatSend.disabled = false;
    }
  }

  // Ambassador bar on home → go to settings page
  $('#amb-bar').addEventListener('click', function () {
    goToPage(2);
  });

  // ── Ambassador chat ────────────────────────────────────────
  function renderChat() {
    var area = $('#chat-area');
    area.innerHTML = '';
    chatHistory.forEach(function (msg) {
      var div = document.createElement('div');
      div.className = 'chat-bubble ' + msg.role;
      div.textContent = msg.text;
      area.appendChild(div);
    });
    area.scrollTop = area.scrollHeight;
  }

  var sending = false;
  async function sendChat() {
    var input = $('#chat-input');
    var text = input.value.trim();
    if (!text || sending) return;
    input.value = '';
    sending = true;
    $('#chat-send').disabled = true;
    $('#chat-loading').classList.remove('hidden');

    chatHistory.push({ role: 'user', text: text });
    renderChat();

    try {
      var resp = await API.sendToAmbassador(text);
      $('#chat-loading').classList.add('hidden');
      if (resp && resp.reply) {
        chatHistory.push({ role: 'assistant', text: resp.reply });
      } else if (resp && resp.error) {
        var msg = resp.error;
        if (resp.status === 'unpaired') msg = 'Not connected. Go to Settings.';
        if (resp.status === 'token_revoked') msg = 'Token expired. Reconnect in Settings.';
        if (resp.status === 'unavailable') msg = 'Ambassador is not running.';
        chatHistory.push({ role: 'error', text: msg });
      } else {
        chatHistory.push({ role: 'error', text: 'No response.' });
      }
    } catch (e) {
      $('#chat-loading').classList.add('hidden');
      chatHistory.push({ role: 'error', text: 'Connection error.' });
    }
    renderChat();
    sending = false;
    $('#chat-send').disabled = false;
    input.focus();
  }

  $('#chat-send').addEventListener('click', sendChat);
  $('#chat-input').addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
  });

  // ── Pairing ────────────────────────────────────────────────
  $('#btn-connect').addEventListener('click', function () {
    API.showPairingDialog();
  });

  $('#btn-disconnect').addEventListener('click', async function () {
    await API.unpairAmbassador();
    updateAmbassadorStatus();
  });

  window.onPairingChanged = function () {
    updateAmbassadorStatus();
  };

  // ── Device stats ───────────────────────────────────────────
  async function updateDeviceStats() {
    try {
      var stats = await API.getDeviceStats();
      if (stats.ram) {
        var usedGB = (stats.ram.used / 1024).toFixed(1);
        var totalGB = (stats.ram.total / 1024).toFixed(1);
        $('#dev-ram').textContent = usedGB + ' / ' + totalGB + ' GB';
      }
      if (stats.storage) {
        var usedGB = (stats.storage.used / 1024).toFixed(0);
        var totalGB = (stats.storage.total / 1024).toFixed(0);
        $('#dev-storage').textContent = usedGB + ' / ' + totalGB + ' GB';
      }
      if (stats.battery) {
        var text = stats.battery.level + '%';
        if (stats.battery.charging) text += ' charging';
        $('#dev-battery').textContent = text;
      }
    } catch (e) {}

    try {
      var net = await API.getNetworkType();
      $('#dev-network').textContent = net || 'Unknown';
    } catch (e) {}
  }

  // ── Init & refresh ─────────────────────────────────────────
  async function init() {
    await loadApps();
    await updateAmbassadorStatus();
    await updateDeviceStats();
  }

  window.refreshAll = function () {
    updateAmbassadorStatus();
    updateDeviceStats();
  };

  // Start
  setTimeout(init, 500);
  setInterval(function () { updateDeviceStats(); }, 30000);
  setInterval(function () { updateAmbassadorStatus(); }, 15000);

})();
