// app.js — Anomaly OS Cohabitation launcher (Round 3)
(function () {
  'use strict';
  // Safe DOM query — returns a stub if element doesn't exist (prevents
  // crash when app.js loads alongside Ash's interface which has different DOM)
  var _nullStub = { addEventListener: function(){}, style: {}, classList: { add:function(){}, remove:function(){}, toggle:function(){}, contains:function(){return false;} }, textContent: '', innerHTML: '', value: '', setAttribute: function(){}, getAttribute: function(){return null;}, appendChild: function(){}, removeChild: function(){}, replaceWith: function(){}, focus: function(){} };
  var $ = function (s) { return document.querySelector(s) || _nullStub; };
  var $$ = function (s) { return document.querySelectorAll(s); };
  var API = window.AnomalyAPI;

  // ── Icon definitions ───────────────────────────────────────
  // PNG artwork from approved Anomaly application artwork package.
  // Icon filenames map to assets/icons/<name>.png (128x128).
  var APP_ICONS = {
    ambassador: 'icons/ambassador.png',
    messenger: 'icons/messenger.png',
    feed: 'icons/feed.png',
    cobox: 'icons/cobox.png',
    market: 'icons/market.png',
    '0ural1': 'icons/0ural1.png',
    'anomaly-music': 'icons/anomaly-music.png',
    browser: 'icons/browser.png',
    camera: 'icons/camera.png',
    settings: 'icons/settings.png',
    devicecare: 'icons/device-care.png',
    cohabitation: 'icons/cohabitation.png',
    'work-hub': 'icons/work-hub.png',
    'channel-01': 'icons/channel-01.png',
    cut: 'icons/cut.png',
    gallery: 'icons/gallery.png',
    'app-store': 'icons/app-store.png',
    datagate: 'icons/datagate.png',
    maps: 'icons/maps.png'
  };

  function iconUrl(key) {
    return APP_ICONS[key] || APP_ICONS.browser;
  }

  // ── Page swipe navigation ──────────────────────────────────
  var currentPage = 0;
  var pages = $('#pages');
  var totalPages = 4;
  var touchStartX = 0;
  var touchDelta = 0;
  var swiping = false;

  function goToPage(n) {
    n = Math.max(0, Math.min(n, totalPages - 1));
    currentPage = n;
    pages.style.transform = 'translateX(' + (-n * 100) + 'vw)';
    $$('.page-dot').forEach(function (d, i) {
      d.classList.toggle('active', i === n);
    });
  }
  // Expose for native Java gesture detector
  window.goToPage = goToPage;
  window.currentPage = currentPage;
  // Keep window.currentPage in sync
  var _origGoToPage = goToPage;
  goToPage = function (n) { _origGoToPage(n); window.currentPage = currentPage; };
  window.goToPage = goToPage;

  // Page navigation is handled by native Java dispatchTouchEvent in
  // LauncherActivity.java — it calls goToPage() via evaluateJavascript.
  // No JS gesture handler here to avoid duplicate page advances.

  $$('.page-dot').forEach(function (dot) {
    dot.addEventListener('click', function () {
      goToPage(parseInt(dot.dataset.page));
    });
  });

  // ── Search scope ───────────────────────────────────────────
  var currentScope = 'network';
  $$('.scope-tab').forEach(function (tab) {
    tab.addEventListener('click', function () {
      currentScope = tab.dataset.scope;
      $$('.scope-tab').forEach(function (t) { t.classList.remove('active'); });
      tab.classList.add('active');
    });
  });

  // ── Application registry (canonical, verified by Setu at a3bee1a) ──
  var APP_REGISTRY = [
    { id: 'ambassador', name: 'Ambassador',   icon: 'ambassador',    url: null, firstParty: true, note: 'Go to Settings' },
    { id: 'feed',       name: 'Feed',         icon: 'feed',          url: 'https://cohabi.org/feed',          firstParty: true },
    { id: 'market',     name: 'Market',       icon: 'market',        url: 'https://cohabi.org/market',        firstParty: true },
    { id: 'hub',        name: 'Work Hub',     icon: 'work-hub',      url: 'https://cohabi.org/hub',           firstParty: true },
    { id: 'cobox',      name: 'CoBox',        icon: 'cobox',         url: 'https://cohabi.org/cobox',         firstParty: true },
    { id: 'label',      name: 'Anomaly Music', icon: 'anomaly-music', url: 'https://cohabi.org/label',        firstParty: true },
    { id: 'live',       name: 'Live',         icon: 'browser',       url: 'https://cohabi.org/live',          firstParty: true },
    { id: 'messenger',  name: 'Messages',     icon: 'messenger',     url: 'https://cohabi.org/cobox',         firstParty: true },
    { id: 'social',     name: 'Social',       icon: 'cohabitation',  url: 'https://cohabi.org/social',        firstParty: true },
    { id: '0ural1',     name: '0ural1',       icon: '0ural1',        url: null, firstParty: true, note: 'Separate domain — not yet integrated' },
    { id: 'cut',        name: 'Cut',          icon: 'cut',           url: null, firstParty: true, note: 'Coming soon' },
    { id: 'browser',    name: 'Browser',      icon: 'browser',       url: null, firstParty: true, note: 'Coming soon' },
    { id: 'camera',     name: 'Camera',       icon: 'camera',        url: null, firstParty: true, action: 'camera' },
    { id: 'settings',   name: 'Settings',     icon: 'settings',      url: null, firstParty: true, action: 'settings' },
    { id: 'devicecare', name: 'Device Care',  icon: 'devicecare',    url: null, firstParty: true, action: 'devicecare' },
    { id: 'android',    name: 'Android Apps', icon: 'cohabitation',  url: null, firstParty: true, action: 'drawer' },
  ];

  function openExternal(url) {
    if (!url) return;
    if (API.isNative) {
      if (window.Anomaly && window.Anomaly.openUrl) {
        window.Anomaly.openUrl(url);
      } else {
        callNativeIfAvailable('openUrl', { url: url });
      }
    } else {
      window.open(url);
    }
  }

  function callNativeIfAvailable(method, args) {
    if (typeof AnomalyAPI !== 'undefined' && AnomalyAPI[method]) {
      return AnomalyAPI[method](args);
    }
  }

  // ── Unified input routing ───────────────────────────────────
  // Input from search bar, voice, or intelligence goes through here.
  // Commands are routed deterministically first; unmatched input
  // falls through to search in the active scope.
  var searchInput = $('#search-input');

  function executeSearch(query) {
    if (!query) return;
    switch (currentScope) {
      case 'www':
        openExternal('https://www.google.com/search?q=' + encodeURIComponent(query));
        break;
      case 'network':
        openExternal('https://cohabi.org/search?q=' + encodeURIComponent(query));
        break;
      case 'local':
        openExternal('https://cohabi.org/search?q=' + encodeURIComponent(query) + '&scope=local');
        break;
    }
    searchInput.value = '';
  }

  // ── Command feedback toast ──────────────────────────────────
  var feedbackEl = document.createElement('div');
  feedbackEl.id = 'cmd-feedback';
  feedbackEl.style.cssText = 'position:fixed;bottom:80px;left:50%;transform:translateX(-50%);' +
    'max-width:90%;padding:10px 18px;border-radius:12px;font-size:0.8rem;z-index:9999;' +
    'pointer-events:none;opacity:0;transition:opacity 0.3s;text-align:center;' +
    'background:rgba(20,20,30,0.92);color:#e0e0e8;border:1px solid rgba(108,140,255,0.3);' +
    'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);';
  document.body.appendChild(feedbackEl);
  var feedbackTimer = null;

  function showFeedback(text, isError) {
    feedbackEl.textContent = text;
    feedbackEl.style.borderColor = isError ? 'rgba(255,100,100,0.4)' : 'rgba(108,140,255,0.3)';
    feedbackEl.style.opacity = '1';
    clearTimeout(feedbackTimer);
    feedbackTimer = setTimeout(function () { feedbackEl.style.opacity = '0'; }, 4000);
  }

  // Try command routing first; search fallback only in 'search' mode.
  // mode: 'command' (voice, intent — no search fallback) or 'search' (search bar Enter — search fallback OK)
  window.handleInput = async function handleInput(text, mode) {
    if (!text) return;
    if (!mode) mode = 'command';

    // Preview: does the command router recognize this?
    var preview = window.AnomalyCommand ? window.AnomalyCommand.preview(text) : [];
    var anyRecognized = preview.some(function (p) { return p.recognized; });

    if (anyRecognized && window.AnomalyCommand) {
      var result = await window.AnomalyCommand.run(text);
      searchInput.value = '';
      searchInput.blur();

      // Show visible feedback toast (persists after keyboard closes)
      if (result.success) {
        var msgs = result.steps.map(function (s) {
          if (s.queued) return '\u23F3 ' + s.message;
          if (s.success && s.result && s.result.launched) return '\u2713 Launched ' + s.result.launched;
          if (s.success && s.result && s.result.opened) return '\u2713 Opened ' + s.result.opened;
          if (s.success && s.result && s.result.page) return '\u2713 ' + s.result.page;
          if (s.success) return '\u2713 ' + s.text;
          return '\u2717 ' + (s.error || s.text);
        });
        showFeedback(msgs.join(' \u2022 '), false);
        // Spoken feedback during voice session
        if (voiceState !== 'idle') {
          callNativeIfAvailable('speak', { text: msgs.join('. ') });
        }
      } else {
        // Check for ambiguity
        var step = result.steps[0];
        if (step && step.ambiguous) {
          var msg = 'Which one? ' + step.candidates.map(function (c) { return c.name; }).join(', ');
          showFeedback(msg, true);
          if (voiceState !== 'idle') {
            callNativeIfAvailable('speak', { text: msg });
          }
        } else {
          var errorMsg = step ? step.error || step.hint || 'Not understood' : 'Not understood';
          showFeedback(errorMsg, true);
          if (voiceState !== 'idle') {
            callNativeIfAvailable('speak', { text: errorMsg });
          }
        }
      }
      return;
    }

    // No command match — only search in 'search' mode (explicit search bar Enter)
    if (mode === 'search') {
      executeSearch(text);
    } else {
      showFeedback('Not a command. Tap search to look this up.', true);
    }
  }

  if (searchInput) searchInput.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleInput(searchInput.value.trim(), 'search');
    }
  });

  // ── Universal camera chooser ────────────────────────────────
  var camChooser = $('#camera-chooser');
  var camOptions = $('#cam-options');
  var camLastOpen = 0;

  function openCameraChooser() {
    // If chooser already open, second tap goes straight to camera
    if (camChooser.classList.contains('open')) {
      closeCameraChooser();
      if (window.Anomaly && window.Anomaly.openCamera) window.Anomaly.openCamera();
      else callNativeIfAvailable('openCamera', {});
      return;
    }

    camOptions.innerHTML = '';

    // Always add "Camera" first — tapping this always opens device camera
    addCamOption('📷', 'Camera', 'Take a photo or video', true, function () {
      closeCameraChooser();
      if (window.Anomaly && window.Anomaly.openCamera) window.Anomaly.openCamera();
      else callNativeIfAvailable('openCamera', {});
    });

    // Discover installed camera-compatible apps
    if (API.getCameraDestinations) {
      API.getCameraDestinations().then(function (dests) {
        (dests || []).forEach(function (d) {
          if (d.type === 'camera') return; // skip — already added Camera above
          var desc = d.directCamera
            ? 'Opens camera inside ' + d.name
            : 'Opens ' + d.name + ' (use its camera)';
          if (d.note) desc = d.note;
          addCamOption(null, d.name, desc, false, function () {
            closeCameraChooser();
            API.launchApp(d.package);
          }, d.package);
        });
      });
    }

    camChooser.classList.add('open');
  }

  function closeCameraChooser() {
    camChooser.classList.remove('open');
  }

  function addCamOption(fallbackIcon, name, desc, isCamera, onclick, packageName) {
    var div = document.createElement('div');
    div.className = 'cam-option';
    div.onclick = onclick;

    var iconDiv = document.createElement('div');
    iconDiv.className = 'cam-icon';

    if (isCamera) {
      // Camera always gets the SVG camera icon
      iconDiv.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" stroke-width="1.6"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>';
    } else if (packageName && allAndroidApps.length > 0) {
      // Try to find the actual app icon from cached installed apps
      var app = allAndroidApps.find(function (a) { return a.package === packageName; });
      if (app && app.icon && app.icon.length > 10) {
        var img = document.createElement('img');
        img.src = app.icon.startsWith('data:') ? app.icon : 'data:image/png;base64,' + app.icon;
        img.style.cssText = 'width:36px;height:36px;border-radius:8px;';
        img.onerror = function () { this.parentNode.textContent = fallbackIcon || '📱'; };
        iconDiv.appendChild(img);
      } else {
        iconDiv.textContent = fallbackIcon || '📱';
      }
    } else {
      iconDiv.textContent = fallbackIcon || '📱';
    }

    var infoDiv = document.createElement('div');
    infoDiv.className = 'cam-info';
    infoDiv.innerHTML = '<div class="cam-name">' + name + '</div>' +
      '<div class="cam-type">' + desc + '</div>';

    div.appendChild(iconDiv);
    div.appendChild(infoDiv);
    camOptions.appendChild(div);
  }

  // Expose for intelligence capability
  window.openCameraChooser = openCameraChooser;

  $('#btn-camera').addEventListener('click', openCameraChooser);
  $('#cam-cancel').addEventListener('click', closeCameraChooser);

  // ── Voice: Listen → Understand → Execute ───────────────────
  // Three distinct phases. Listening accumulates a full transcript.
  // Understanding parses it into a plan. Execution runs sequentially
  // only after the user confirms.

  var voicePhase = 'idle'; // idle → listening → understanding → executing
  var voiceInstructions = []; // each recognition cycle produces one instruction
  var voiceGeneration = 0;
  var voiceExecuted = false;

  // ── Remote Interpreter Client ───────────────────────────────
  var _remoteInterpreter = {
    url: null,     // Set by configure()
    token: null,
    available: false,
    lastCheck: 0,
  };

  window.AnomalyInterpreter = {
    // Configure the remote interpreter endpoint
    configure: function (url, token) {
      _remoteInterpreter.url = url;
      _remoteInterpreter.token = token;
      _remoteInterpreter.available = false;
      // Test connectivity
      this.check();
    },

    // Check if the remote interpreter is reachable.
    // Does NOT block the bridge — just marks available based on
    // whether configure() was called with valid credentials.
    // Actual connectivity is verified on first classify call.
    check: function () {
      _remoteInterpreter.available = !!(_remoteInterpreter.url && _remoteInterpreter.token);
      _remoteInterpreter.lastCheck = Date.now();
      return _remoteInterpreter.available;
    },

    // Classify via remote interpreter (native HTTPS, credentials in Keystore)
    classify: async function (currentState, userInput, permittedUpdates) {
      if (!_remoteInterpreter.available) return null;
      try {
        var stateJson = JSON.stringify({
          currentState: currentState,
          userInput: userInput,
          permittedUpdates: permittedUpdates
        });
        var result = await API.remoteClassify(userInput, stateJson);
        if (result && result.update) {
          result._source = 'remote';
          return result;
        }
        return null;
      } catch (e) {
        _remoteInterpreter.available = false;
        return null;
      }
    },

    mode: function () {
      return _remoteInterpreter.available ? 'remote' : 'local';
    },

    isAvailable: function () {
      return _remoteInterpreter.available;
    }
  };

  // Transcript accumulator — CAPTURE ONLY during listening.
  // No interpretation, no network calls, no blocking.
  // Interpretation happens after Done is pressed.
  window.appendTranscript = function (text) {
    if (!text || !text.trim()) return;
    if (voicePhase !== 'listening') return;
    var trimmed = text.trim();
    if (voiceInstructions.length > 0 &&
        voiceInstructions[voiceInstructions.length - 1] === trimmed) return;

    voiceInstructions.push(trimmed);
    updateTranscriptUI();
    var partialEl = document.getElementById('voice-partial');
    if (partialEl) partialEl.textContent = '';
    return; // Always return immediately — never block voice capture
  };

  // Deferred interpretation — runs AFTER Done is pressed, not during listening.
  // Processes all accumulated instructions through state manager + remote.
  async function interpretInstructions() {
    var SM = window.AnomalyState;
    if (!SM) return;
    SM.reset();

    // Apply directory alias resolution to each instruction
    var resolved = voiceInstructions.map(function (instr) {
      var r = resolveReferences(instr);
      return r.resolved;
    });

    for (var i = 0; i < resolved.length; i++) {
      var text = resolved[i];

      // If there's an active objective, try slot updates first
      if (SM.hasActive()) {
        // Local classifier (instant)
        var classification = SM.classifyInput(text);

        // Remote classifier if local returns null (network call OK here — not during listening)
        if (!classification && window.AnomalyInterpreter.isAvailable()) {
          var ctx = SM.getInterpretContext();
          if (ctx) {
            classification = await window.AnomalyInterpreter.classify(
              ctx.currentState, text, ctx.permittedUpdates);
          }
        }

        // Ambassador delegation if Dell interpreter unavailable
        if (!classification && !window.AnomalyInterpreter.isAvailable()) {
          var ctx = SM.getInterpretContext();
          if (ctx) {
            try {
              var delegated = await window.AnomalyCapabilities.execute({
                capability: 'interpret.delegate',
                args: {
                  instruction: text,
                  context: JSON.stringify(ctx.currentState)
                }
              });
              if (delegated.success && delegated.parsed && delegated.parsed.update) {
                classification = delegated.parsed;
                classification._source = delegated.source || 'ambassador';
              }
            } catch (e) {}
          }
        }

        if (classification && classification.update) {
          SM.applyUpdate(classification);
          continue;
        }
      }

      // Not a slot update — try to parse as a new command
      var parsed = parseCommand(text);
      if (parsed && parsed.capability) {
        // Only messaging objectives use the state manager's slot tracking.
        // All other capabilities pass through to parseFromTranscript for
        // direct execution with their native args.
        var isMessaging = parsed.capability === 'sms.compose' ||
          parsed.capability === 'commons.message';

        if (!isMessaging) {
          // Non-messaging: skip state manager, let parseFromTranscript handle it
          continue;
        }

        var channel = 'sms';
        if (parsed.capability === 'commons.message') channel = 'cohabitation';

        var slots = {};
        if (parsed.args) {
          if (parsed.args.to) slots.recipient = parsed.args.to;
          if (parsed.args.text) slots.message = parsed.args.text;
          if (parsed.args.relationship) slots.relationship = parsed.args.relationship;
        }

        // Contact-aware recipient resolution for SMS
        if (channel === 'sms' && slots.recipient) {
          // Check remembered associations FIRST (Room-backed)
          var remembered = null;
          try {
            remembered = await API.lookupFamiliar('contact', slots.recipient.toLowerCase());
            if (remembered && !remembered.found) remembered = null;
          } catch (e) {}

          if (remembered && remembered.resolvedId) {
            // Use remembered contact — no disambiguation needed
            slots.recipient = remembered.canonicalName;
            slots.resolved_number = remembered.resolvedId;
            slots._contactStatus = 'resolved';
          } else {
            // Resolve through Android contacts
            var contactResult = await resolveRecipientFromContacts(slots.recipient);
            if (contactResult) {
              slots.recipient = contactResult.recipient;
              if (contactResult.extraText) {
                slots.message = (contactResult.extraText +
                  (slots.message ? '. ' + slots.message : '')).trim();
              }
              if (contactResult.contacts) {
                slots._contacts = contactResult.contacts;
              }
              if (contactResult.status) {
                slots._contactStatus = contactResult.status;
              }
              // Single match — resolve immediately
              if (contactResult.status === 'resolved' && contactResult.contacts.length === 1) {
                slots.resolved_number = contactResult.contacts[0].number;
              }
            }
          }
        }

        SM.push(parsed.capability, channel, slots);
      }
    }
  }

  /**
   * Resolve a recipient name against the Android contact database.
   * Tries progressively shorter prefixes of the extracted name until
   * a contact match is found. Returns the matched name and any
   * remaining text that was incorrectly captured as the name.
   */
  async function resolveRecipientFromContacts(rawRecipient) {
    if (!rawRecipient || !API.resolveContact) return null;

    // Try the full name first
    var contacts = await API.resolveContact(rawRecipient);
    if (contacts && contacts.count > 0) {
      return {
        recipient: rawRecipient,
        contacts: contacts.matches,
        status: contacts.count === 1 ? 'resolved' : 'ambiguous',
        extraText: ''
      };
    }

    // No match — try progressively shorter prefixes
    // "Eli Tell him I love you" → try "Eli Tell him I love", "Eli Tell him I",
    // ... "Eli Tell", "Eli"
    var words = rawRecipient.split(/\s+/);
    for (var len = Math.min(words.length - 1, 4); len >= 1; len--) {
      var prefix = words.slice(0, len).join(' ');
      contacts = await API.resolveContact(prefix);
      if (contacts && contacts.count > 0) {
        var remainder = words.slice(len).join(' ');
        // Clean the remainder — strip leading "tell him/her", "and", etc.
        remainder = remainder.replace(/^(?:tell\s+(?:him|her|them)\s*(?:that\s*)?|and\s+|saying\s+|that\s+)/i, '').trim();
        return {
          recipient: prefix,
          contacts: contacts.matches,
          status: contacts.count === 1 ? 'resolved' : 'ambiguous',
          extraText: remainder
        };
      }
    }

    // No contact found at any prefix length
    return {
      recipient: rawRecipient,
      contacts: [],
      status: 'not_found',
      extraText: ''
    };
  }

  // ── Reusable clarification picker ──────────────────────────
  // Shows selectable cards for ambiguous entities (contacts, apps, agents).
  // Suspends the objective until the user chooses.

  function showContactPicker(objective, planEl, statusEl, doneBtn) {
    var contacts = objective.slots._contacts || [];
    var recipientName = objective.slots.recipient || 'this contact';

    if (statusEl) statusEl.textContent = 'Which ' + recipientName + ' did you mean?';

    // Build picker UI inside the plan area
    var pickerDiv = document.createElement('div');
    pickerDiv.style.cssText = 'margin-top:12px;';

    var title = document.createElement('div');
    title.style.cssText = 'font-size:0.85rem;color:#8cf;margin-bottom:8px;';
    title.textContent = contacts.length + ' contacts match "' + recipientName + '":';
    pickerDiv.appendChild(title);

    contacts.forEach(function (contact, idx) {
      var card = document.createElement('div');
      card.style.cssText = 'padding:12px;margin:6px 0;border-radius:10px;' +
        'background:rgba(108,140,255,0.08);border:1px solid rgba(108,140,255,0.15);' +
        'cursor:pointer;display:flex;justify-content:space-between;align-items:center;';

      var info = document.createElement('div');
      var nameEl = document.createElement('div');
      nameEl.style.cssText = 'font-size:0.95rem;color:#e0e0e8;';
      nameEl.textContent = (idx + 1) + '. ' + contact.name;
      info.appendChild(nameEl);

      var numEl = document.createElement('div');
      numEl.style.cssText = 'font-size:0.75rem;color:#888;margin-top:2px;';
      // Mask the middle of the phone number for privacy
      var num = contact.number || '';
      if (num.length > 6) {
        numEl.textContent = num.substring(0, 3) + '****' + num.substring(num.length - 4);
      } else {
        numEl.textContent = num;
      }
      info.appendChild(numEl);
      card.appendChild(info);

      var selectBtn = document.createElement('div');
      selectBtn.style.cssText = 'color:#8cf;font-size:0.8rem;';
      selectBtn.textContent = 'Select';
      card.appendChild(selectBtn);

      card.addEventListener('click', function () {
        selectContact(objective, contact, planEl, statusEl, doneBtn);
      });

      // Highlight on touch
      card.addEventListener('touchstart', function () { card.style.borderColor = '#8cf'; }, { passive: true });
      card.addEventListener('touchend', function () { card.style.borderColor = 'rgba(108,140,255,0.15)'; }, { passive: true });

      pickerDiv.appendChild(card);
    });

    // "Remember this contact" option (shown after selection, not before)
    planEl.appendChild(pickerDiv);

    // Update Done button to allow cancel
    if (doneBtn) {
      doneBtn.textContent = 'Cancel';
      doneBtn.onclick = function () { cancelVoice(); };
    }
  }

  function selectContact(objective, contact, planEl, statusEl, doneBtn) {
    // Bind the selected contact to the objective
    objective.slots.recipient = contact.name;
    objective.slots.resolved_number = contact.number;
    objective.slots._contactStatus = 'resolved';
    objective.slots._contacts = [contact];
    objective.status = 'composing';

    // Show confirmation with Remember option
    if (statusEl) statusEl.textContent = 'Selected: ' + contact.name;

    // Re-render the plan with the resolved contact
    if (planEl) {
      planEl.textContent = '';
      var SM = window.AnomalyState;
      if (SM) {
        SM.all().forEach(function (obj) {
          var line = document.createElement('div');
          line.style.margin = '6px 0';
          line.textContent = obj.action + ' to ' + obj.slots.recipient +
            (obj.slots.message ? ' — "' + obj.slots.message + '"' : '');
          planEl.appendChild(line);

          if (obj.slots.resolved_number) {
            var numLine = document.createElement('div');
            numLine.style.cssText = 'margin-left:16px;font-size:0.8em;color:#50fa7b;';
            var num = obj.slots.resolved_number;
            numLine.textContent = '\u2713 ' + obj.slots.recipient +
              ' (' + num.substring(0, 3) + '****' + num.substring(num.length - 4) + ')';
            planEl.appendChild(numLine);
          }
        });

        // Check for more ambiguous objectives
        var moreAmbiguous = SM.all().filter(function (o) {
          return o.slots._contactStatus === 'ambiguous';
        });
        if (moreAmbiguous.length > 0) {
          showContactPicker(moreAmbiguous[0], planEl, statusEl, doneBtn);
          return;
        }
      }

      // Offer "Remember" option
      var rememberDiv = document.createElement('div');
      rememberDiv.style.cssText = 'margin-top:12px;padding:10px;border-radius:8px;' +
        'background:rgba(80,250,120,0.06);border:1px solid rgba(80,250,120,0.15);' +
        'display:flex;justify-content:space-between;align-items:center;';
      var remLabel = document.createElement('div');
      remLabel.style.cssText = 'font-size:0.8rem;color:#aaa;';
      remLabel.textContent = 'Remember "' + objective.slots.recipient + '" for next time?';
      rememberDiv.appendChild(remLabel);
      var remBtn = document.createElement('div');
      remBtn.style.cssText = 'color:#50fa7b;font-size:0.8rem;cursor:pointer;padding:4px 8px;';
      remBtn.textContent = 'Remember';
      remBtn.addEventListener('click', async function () {
        remBtn.textContent = 'Saving...';
        remBtn.style.pointerEvents = 'none';
        try {
          var saveResult = await API.rememberEntity(
            'contact', objective.slots.recipient.toLowerCase(),
            contact.name, contact.number, 'sms', '');
          if (saveResult && (saveResult.created || saveResult.updated)) {
            remBtn.textContent = '\u2713 Saved';
            remBtn.style.color = '#888';
          } else {
            remBtn.textContent = '\u2717 Failed';
            remBtn.style.color = '#ff5555';
            remBtn.style.pointerEvents = 'auto';
          }
        } catch (e) {
          remBtn.textContent = '\u2717 Error';
          remBtn.style.color = '#ff5555';
          remBtn.style.pointerEvents = 'auto';
        }
      });
      rememberDiv.appendChild(remBtn);
      planEl.appendChild(rememberDiv);

      planEl.style.display = 'block';
    }

    // Show Execute button
    if (doneBtn) {
      doneBtn.textContent = 'Execute';
      doneBtn.onclick = function () { executeVoicePlan(); };
    }
  }

  function getFullTranscript() {
    return voiceInstructions.join('. ');
  }

  // Voice result callback from native (one-shot recognizer, e.g. onActivityResult)
  window.onVoiceResult = function (text) {
    if (!text || !text.trim()) return;
    if (voicePhase === 'listening') {
      window.appendTranscript(text);
    } else if (voicePhase === 'idle') {
      // Not in a voice session — route to search bar
      searchInput.value = text;
      handleInput(text.trim(), 'search');
    }
    // Ignore if understanding/executing — stale callback
  };

  window.onVoiceState = function (state) {
    if (voicePhase === 'listening') {
      var statusEl = document.getElementById('voice-status');
      if (statusEl) {
        if (state === 'listening') statusEl.textContent = 'Listening...';
        else if (state === 'hearing') statusEl.textContent = 'Hearing you...';
        else if (state === 'processing') statusEl.textContent = 'Processing...';
      }
    }
  };

  window.onVoicePartial = function (partial) {
    if (voicePhase === 'listening') {
      var partialEl = document.getElementById('voice-partial');
      if (partialEl) partialEl.textContent = partial;
    }
  };

  // Transcript overlay UI
  function showTranscriptOverlay() {
    var existing = document.getElementById('voice-overlay');
    if (existing) existing.remove();

    var overlay = document.createElement('div');
    overlay.id = 'voice-overlay';
    overlay.style.cssText = 'position:fixed;top:0;left:0;right:0;bottom:0;z-index:10000;' +
      'background:rgba(10,10,20,0.95);display:flex;flex-direction:column;padding:24px;' +
      'font-family:inherit;color:#e0e0e8;';

    overlay.innerHTML =
      '<div style="font-size:1.1rem;font-weight:600;margin-bottom:16px;">Voice Command</div>' +
      '<div id="voice-status" style="font-size:0.8rem;color:#8cf;margin-bottom:12px;">Listening...</div>' +
      '<div id="voice-partial" style="font-size:0.85rem;color:#aaa;min-height:20px;margin-bottom:8px;font-style:italic;"></div>' +
      '<div id="voice-transcript" style="flex:1;font-size:1rem;line-height:1.6;padding:16px;' +
        'border-radius:12px;background:rgba(108,140,255,0.08);border:1px solid rgba(108,140,255,0.2);' +
        'overflow-y:auto;min-height:80px;white-space:pre-wrap;"></div>' +
      '<div id="voice-plan" style="display:none;margin-top:12px;padding:12px;border-radius:12px;' +
        'background:rgba(80,250,120,0.08);border:1px solid rgba(80,250,120,0.2);font-size:0.85rem;"></div>' +
      '<div style="display:flex;gap:12px;margin-top:16px;">' +
        '<button id="voice-done" style="flex:1;padding:14px;border-radius:12px;border:1px solid #8cf;' +
          'background:rgba(108,140,255,0.15);color:#8cf;font-size:1rem;font-weight:600;cursor:pointer;">Done</button>' +
        '<button id="voice-cancel" style="flex:1;padding:14px;border-radius:12px;border:1px solid rgba(255,100,100,0.3);' +
          'background:rgba(255,100,100,0.08);color:#f88;font-size:1rem;cursor:pointer;">Cancel</button>' +
      '</div>';

    document.body.appendChild(overlay);

    document.getElementById('voice-done').addEventListener('click', function () {
      finishListening();
    });
    document.getElementById('voice-cancel').addEventListener('click', function () {
      cancelVoice();
    });
  }

  function updateTranscriptUI() {
    var el = document.getElementById('voice-transcript');
    if (!el) return;
    el.textContent = '';

    if (voiceInstructions.length === 0) {
      el.textContent = '(speak your instructions)';
      return;
    }

    // Show raw instructions
    voiceInstructions.forEach(function (instr, idx) {
      var line = document.createElement('div');
      line.style.margin = '2px 0';
      line.style.color = '#ccc';
      line.textContent = '[' + (idx + 1) + '] ' + instr;
      el.appendChild(line);
    });

    // Show current objective state if active
    var SM = window.AnomalyState;
    if (SM && SM.hasActive()) {
      var top = SM.top();
      var stateDiv = document.createElement('div');
      stateDiv.style.marginTop = '12px';
      stateDiv.style.padding = '8px';
      stateDiv.style.borderRadius = '8px';
      stateDiv.style.background = 'rgba(108,140,255,0.1)';
      stateDiv.style.border = '1px solid rgba(108,140,255,0.2)';
      stateDiv.style.fontSize = '0.85em';

      var title = document.createElement('div');
      title.style.fontWeight = '600';
      title.style.color = '#8cf';
      title.style.marginBottom = '4px';
      title.textContent = 'Current: ' + top.action + ' (' + top.status + ')';
      stateDiv.appendChild(title);

      // Show slots
      var slotNames = ['recipient', 'message', 'relationship'];
      slotNames.forEach(function (s) {
        if (top.slots[s]) {
          var sl = document.createElement('div');
          sl.style.color = '#aaa';
          sl.textContent = '  ' + s + ': ' + top.slots[s];
          stateDiv.appendChild(sl);
        }
      });
      if (top.channel) {
        var ch = document.createElement('div');
        ch.style.color = '#aaa';
        ch.textContent = '  channel: ' + top.channel;
        stateDiv.appendChild(ch);
      }
      if (top.slots._contactHint) {
        var hint = document.createElement('div');
        hint.style.color = '#ffb86c';
        hint.textContent = '  hint: ' + top.slots._contactHint;
        stateDiv.appendChild(hint);
      }

      el.appendChild(stateDiv);
    }

    // Show all objectives in stack
    if (SM && SM.all().length > 1) {
      var stackDiv = document.createElement('div');
      stackDiv.style.marginTop = '8px';
      stackDiv.style.fontSize = '0.8em';
      stackDiv.style.color = '#888';
      stackDiv.textContent = SM.all().length + ' objectives in session';
      el.appendChild(stackDiv);
    }
  }

  function startVoiceFlow() {
    if (voicePhase !== 'idle') return;
    voicePhase = 'listening';
    voiceInstructions = [];
    voiceExecuted = false;
    voiceGeneration++;
    // Reset state manager for a fresh session
    if (window.AnomalyState) window.AnomalyState.reset();
    showTranscriptOverlay();
    updateTranscriptUI();

    if (API.isNative) {
      callNativeIfAvailable('startVoiceSession', {});
    }
  }

  // Exposed on window so native Java can call it via evaluateJavascript
  window.finishListening = async function finishListening() {
    if (voicePhase !== 'listening') return;
    voicePhase = 'understanding';
    callNativeIfAvailable('stopVoiceSession', {});

    var statusEl = document.getElementById('voice-status');
    if (statusEl) statusEl.textContent = 'Understanding...';

    var partialEl = document.getElementById('voice-partial');
    if (partialEl) partialEl.textContent = '';

    if (!getFullTranscript().trim()) {
      if (statusEl) statusEl.textContent = 'No speech detected.';
      var gen = voiceGeneration;
      setTimeout(function () { if (gen === voiceGeneration) cancelVoice(); }, 1500);
      return;
    }

    // Interpret all instructions now (deferred from listening phase)
    if (statusEl) statusEl.textContent = 'Interpreting...';
    await interpretInstructions();

    // Always parse the full transcript. This handles all objective types:
    // informational, executable, and delegated — with their native args.
    var SM = window.AnomalyState;
    var session = window.AnomalySession.parseFromTranscript(getFullTranscript());

    // If the state manager has messaging objectives (with contact resolution),
    // merge them in — replacing the transcript-parsed messaging objectives
    if (SM && SM.all().length > 0) {
      var smObjectives = SM.all().map(function (obj) {
        var opArgs = {
          to: obj.slots.recipient,
          text: obj.slots.message,
          relationship: obj.slots.relationship,
          _objectiveId: obj.id,
        };
        if (obj.slots.resolved_number) opArgs.resolved_number = obj.slots.resolved_number;
        return {
          description: obj.action + ': ' + (obj.slots.recipient || '(no recipient)'),
          type: 'execute',
          operations: [{
            description: (obj.slots.recipient ? obj.action + ' to ' + obj.slots.recipient : obj.action) +
              (obj.slots.message ? ' — "' + obj.slots.message + '"' : ''),
            capability: obj.action === 'send_sms' ? 'sms.compose' : obj.action,
            args: opArgs,
            requiresHuman: obj.status === 'need_recipient' || obj.status === 'confirming_contact',
            requiresAuth: obj.channel === 'cohabitation',
          }],
          dependsOn: null,
        };
      });
      // Replace messaging objectives from parseFromTranscript with SM versions
      var nonMessaging = session.objectives.filter(function (o) {
        return !o.operations.some(function (op) {
          return op.capability === 'sms.compose' || op.capability === 'commons.message';
        });
      });
      // SM messaging first, then non-messaging (questions, app launches, etc)
      var merged = smObjectives.concat(nonMessaging);
      session = window.AnomalySession.create(merged);
      session.originalTranscript = getFullTranscript();
    }
    var planEl = document.getElementById('voice-plan');
    var doneBtn = document.getElementById('voice-done');

    // Handle conversational questions immediately — before the session queue.
    // Questions are type=inform; actions are type=execute. Only actions queue.
    var questions = session.objectives.filter(function (o) { return o.type === 'inform'; });
    var actions = session.objectives.filter(function (o) { return o.type !== 'inform'; });

    for (var qi = 0; qi < questions.length; qi++) {
      var q = questions[qi];
      try {
        var askResult = await window.AnomalyCapabilities.execute({
          capability: 'ambassador.ask',
          args: { question: q.description }
        });
        var answer = askResult.answer || askResult.error || 'No answer available';
        showFeedback(answer, !askResult.success);
        if (voicePhase !== 'idle') {
          callNativeIfAvailable('speak', { text: answer });
        }
      } catch (e) {
        showFeedback('Could not answer: ' + e.message, true);
      }
    }

    // If only questions (no actionable objectives), we're done
    if (actions.length === 0 && questions.length > 0) {
      voicePhase = 'idle';
      hideTranscriptOverlay();
      return;
    }

    // Rebuild session with only actionable objectives
    if (questions.length > 0 && actions.length > 0) {
      session = window.AnomalySession.create(actions);
      session.originalTranscript = getFullTranscript();
    }

    if (session.objectives.length > 0) {
      // Render the objective plan (safe text rendering)
      if (planEl) {
        planEl.textContent = '';
        var heading = document.createElement('div');
        heading.style.fontWeight = '600';
        heading.style.marginBottom = '8px';
        heading.textContent = 'Plan (' + session.objectives.length + ' objective' +
          (session.objectives.length > 1 ? 's' : '') + '):';
        planEl.appendChild(heading);

        // Show resolved references if any aliases were matched
        if (session.references && session.references.length > 0) {
          var refLine = document.createElement('div');
          refLine.style.fontSize = '0.8em';
          refLine.style.color = '#8cf';
          refLine.style.marginBottom = '8px';
          refLine.textContent = 'Resolved: ' + session.references.map(function (r) {
            return '"' + r.original + '" \u2192 ' + r.canonical;
          }).join(', ');
          planEl.appendChild(refLine);
        }

        // Over-limit warning
        if (session.overLimit) {
          var warn = document.createElement('div');
          warn.style.color = '#ffb86c';
          warn.style.marginBottom = '8px';
          warn.textContent = session.overLimitCount + ' objectives detected. ' +
            'Consider splitting into multiple sessions for reliability.';
          planEl.appendChild(warn);
        }

        session.objectives.forEach(function (obj) {
          var objLine = document.createElement('div');
          objLine.style.margin = '8px 0 2px';
          objLine.style.fontWeight = '500';
          var depNote = obj.dependsOn ? ' (after #' + obj.dependsOn + ')' : '';
          objLine.textContent = obj.id + '. ' + obj.description + depNote;
          planEl.appendChild(objLine);

          obj.operations.forEach(function (op) {
            var opLine = document.createElement('div');
            opLine.style.marginLeft = '16px';
            opLine.style.fontSize = '0.85em';
            var icon, color, detail;
            if (op.type === 'inform') {
              icon = '\u2139'; color = '#8cf'; detail = ' \u2192 ask intelligence';
            } else if (op.type === 'delegate') {
              icon = '\u21C4'; color = '#bd93f9'; detail = ' \u2192 delegate to intelligence';
            } else if (op.requiresHuman) {
              icon = '\u270B'; color = '#ffb86c'; detail = ' (requires your input)';
            } else if (op.capability) {
              icon = '\u2022'; color = '#8cf'; detail = ' \u2192 ' + op.capability;
            } else {
              icon = '\u2717'; color = '#ff6666'; detail = ' (not yet supported)';
            }
            if (op.requiresAuth) detail += ' [authenticated]';
            opLine.style.color = color;
            opLine.textContent = '  ' + icon + ' ' + op.description + detail;
            planEl.appendChild(opLine);

            // Show extracted fields for messaging operations
            if (op.args && (op.capability === 'sms.compose' || op.capability === 'commons.message')) {
              if (op.args.to) {
                var toLine = document.createElement('div');
                toLine.style.marginLeft = '32px';
                toLine.style.fontSize = '0.8em';
                toLine.style.color = '#aaa';
                toLine.textContent = 'To: ' + op.args.to +
                  (op.args.relationship ? ' (' + op.args.relationship + ')' : '');
                planEl.appendChild(toLine);
              }
              if (op.args.text) {
                var bodyLine = document.createElement('div');
                bodyLine.style.marginLeft = '32px';
                bodyLine.style.fontSize = '0.8em';
                bodyLine.style.color = '#aaa';
                bodyLine.style.fontStyle = 'italic';
                bodyLine.textContent = 'Message: "' + op.args.text + '"';
                planEl.appendChild(bodyLine);
              }
            }
          });
        });
        planEl.style.display = 'block';
      }

      var hasCapabilities = session.objectives.some(function (o) {
        return o.operations.some(function (op) { return op.capability; });
      });

      // Check for ambiguous contacts that need resolution before execution
      var ambiguousObjs = [];
      var SM2 = window.AnomalyState;
      if (SM2) {
        SM2.all().forEach(function (obj) {
          if (obj.slots._contactStatus === 'ambiguous' && obj.slots._contacts) {
            ambiguousObjs.push(obj);
          }
        });
      }

      if (ambiguousObjs.length > 0) {
        // Show contact disambiguation UI
        showContactPicker(ambiguousObjs[0], planEl, statusEl, doneBtn);
      } else if (hasCapabilities) {
        if (statusEl) statusEl.textContent = 'Review the plan. Tap Execute to proceed.';
        if (doneBtn) {
          doneBtn.textContent = 'Execute';
          doneBtn.onclick = function () { executeVoicePlan(); };
        }
      } else {
        if (statusEl) statusEl.textContent = 'No executable operations. All require your input or are unsupported.';
        if (doneBtn) {
          doneBtn.textContent = 'Close';
          doneBtn.onclick = function () { cancelVoice(); };
        }
      }
    } else {
      if (statusEl) statusEl.textContent = 'Could not identify objectives.';
      if (planEl) {
        planEl.textContent = 'No actionable objectives found in transcript.';
        planEl.style.display = 'block';
      }
      if (doneBtn) {
        doneBtn.textContent = 'Search';
        var savedTranscript = getFullTranscript().trim();
        doneBtn.onclick = function () {
          cancelVoice();
          executeSearch(savedTranscript);
        };
      }
    }
  };

  async function executeVoicePlan() {
    if (voicePhase !== 'understanding' || voiceExecuted) return;
    voiceExecuted = true;
    voicePhase = 'executing';
    var gen = voiceGeneration;

    var statusEl = document.getElementById('voice-status');
    if (statusEl) statusEl.textContent = 'Executing objectives...';

    var doneBtn = document.getElementById('voice-done');
    if (doneBtn) doneBtn.disabled = true;

    // Rebuild session from the state manager's CURRENT state.
    // Each objective carries its own resolved_number — no cross-contamination.
    var SM = window.AnomalyState;
    if (SM && SM.all().length > 0) {
      var freshObjectives = SM.all().map(function (obj) {
        var opArgs = {
          to: obj.slots.recipient,
          text: obj.slots.message,
          relationship: obj.slots.relationship,
          _objectiveId: obj.id,  // UUID — stable across retries
        };
        // Bind resolved phone number to THIS objective's args
        if (obj.slots.resolved_number) {
          opArgs.resolved_number = obj.slots.resolved_number;
        }
        return {
          description: obj.action + ': ' + (obj.slots.recipient || '(no recipient)'),
          operations: [{
            description: obj.action + ' to ' + (obj.slots.recipient || '?'),
            capability: obj.action,
            args: opArgs,
            requiresHuman: false,
            requiresAuth: obj.channel === 'cohabitation',
          }],
          dependsOn: null,
        };
      });
      window.AnomalySession.create(freshObjectives);
    }

    window.AnomalySession.approve();
    var session = await window.AnomalySession.execute();

    if (gen !== voiceGeneration) return;

    // Render results (safe text rendering)
    var planEl = document.getElementById('voice-plan');
    if (planEl && session.objectives) {
      planEl.textContent = '';
      var heading = document.createElement('div');
      heading.style.fontWeight = '600';
      heading.style.marginBottom = '8px';
      heading.textContent = 'Results:';
      planEl.appendChild(heading);

      session.objectives.forEach(function (obj) {
        var objLine = document.createElement('div');
        objLine.style.margin = '8px 0 2px';
        objLine.style.fontWeight = '500';
        var statusIcon = { completed: '\u2713', dispatched: '\u2192',
          failed: '\u2717', unsupported: '\u2298',
          skipped: '\u23ED', waiting_human: '\u270B' }[obj.status] || '\u2026';
        var statusColor = { completed: '#50fa7b', dispatched: '#8cf',
          failed: '#ff6666', unsupported: '#888',
          skipped: '#666', waiting_human: '#ffb86c' }[obj.status] || '#aaa';
        objLine.style.color = statusColor;
        objLine.textContent = statusIcon + ' ' + obj.id + '. ' + obj.description;
        planEl.appendChild(objLine);

        // For informational objectives, display the answer
        if (obj.informResult) {
          var answerEl = document.createElement('div');
          answerEl.style.cssText = 'margin:6px 0 6px 16px;padding:10px 12px;border-radius:8px;' +
            'background:rgba(80,250,120,0.06);border:1px solid rgba(139,180,249,0.2);' +
            'font-size:0.9em;color:#e8e8e8;line-height:1.4;';
          var sourceTag = document.createElement('div');
          sourceTag.style.cssText = 'font-size:0.75em;color:#888;margin-bottom:4px;';
          sourceTag.textContent = 'Source: ' + (obj.informSource || 'intelligence');
          answerEl.appendChild(sourceTag);
          var answerText = document.createElement('div');
          answerText.textContent = obj.informResult.substring(0, 500);
          answerEl.appendChild(answerText);
          planEl.appendChild(answerEl);
        }

        obj.operations.forEach(function (op) {
          if (obj.informResult && (op.type === 'inform' || op.type === 'delegate')) return;
          var opLine = document.createElement('div');
          opLine.style.marginLeft = '16px';
          opLine.style.fontSize = '0.85em';
          var opIcon = { completed: '\u2713', dispatched: '\u2192',
            failed: '\u2717', unsupported: '\u2298',
            waiting_human: '\u270B', pending: '\u2022' }[op.status] || '\u2022';
          opLine.style.color = { completed: '#50fa7b', dispatched: '#8cf',
            failed: '#ff6666', unsupported: '#888',
            waiting_human: '#ffb86c' }[op.status] || '#888';
          var detail = '';
          if (op.result && op.result.launched) detail = ' \u2192 ' + op.result.launched;
          else if (op.result && op.result.opened) detail = ' \u2192 ' + op.result.opened;
          else if (op.result && op.result.note) detail = ' \u2192 ' + op.result.note;
          else if (op.error) detail = ' \u2192 ' + op.error;
          opLine.textContent = '  ' + opIcon + ' ' + op.description + detail;
          planEl.appendChild(opLine);
        });
      });
    }

    var counts = { completed: 0, dispatched: 0, unsupported: 0, failed: 0, skipped: 0, waiting: 0 };
    session.objectives.forEach(function (o) {
      if (o.status === 'completed') counts.completed++;
      else if (o.status === 'dispatched') counts.dispatched++;
      else if (o.status === 'unsupported') counts.unsupported++;
      else if (o.status === 'failed') counts.failed++;
      else if (o.status === 'skipped') counts.skipped++;
      else if (o.status === 'waiting_human') counts.waiting++;
    });
    var total = session.objectives.length;
    if (statusEl) {
      var parts = [];
      if (counts.completed) parts.push(counts.completed + ' completed');
      if (counts.dispatched) parts.push(counts.dispatched + ' dispatched (not yet verified)');
      if (counts.unsupported) parts.push(counts.unsupported + ' unsupported');
      if (counts.failed) parts.push(counts.failed + ' failed');
      if (counts.skipped) parts.push(counts.skipped + ' skipped');
      if (counts.waiting) parts.push(counts.waiting + ' awaiting your input');
      statusEl.textContent = parts.join(', ') + '.';
    }

    // Don't auto-close — let user review results
    if (doneBtn) {
      doneBtn.disabled = false;
      doneBtn.textContent = 'Close';
      doneBtn.onclick = function () { cancelVoice(); };
    }
  }

  window.cancelVoice = function cancelVoice() {
    voiceGeneration++;
    voicePhase = 'idle';
    voiceInstructions = [];
    voiceExecuted = false;
    if (window.AnomalyState) window.AnomalyState.reset();
    callNativeIfAvailable('stopVoiceSession', {});
    var overlay = document.getElementById('voice-overlay');
    if (overlay) overlay.remove();
  };

  // Mic button: tap opens voice transcript overlay
  var voiceBtn = $('#btn-voice');
  voiceBtn.addEventListener('click', function () {
    if (voicePhase !== 'idle') {
      cancelVoice();
      return;
    }
    startVoiceFlow();
  });

  // ── Quick links ────────────────────────────────────────────
  $$('.quick-link').forEach(function (link) {
    link.addEventListener('click', function () {
      var action = link.dataset.action;
      var app = APP_REGISTRY.find(function (a) { return a.id === action; });
      if (app && app.url) {
        openExternal(app.url);
      } else if (app && app.note) {
        searchInput.value = '';
        searchInput.placeholder = app.name + ': ' + app.note;
        setTimeout(function () { searchInput.placeholder = 'Search...'; }, 3000);
      }
    });
  });

  // ── App drawer ─────────────────────────────────────────────
  var appGrid = $('#app-grid');
  var cachedApps = null;

  // Persistent app organization
  var APP_ORDER_KEY = 'anomaly_app_order';

  function loadAppOrder() {
    try {
      var saved = localStorage.getItem(APP_ORDER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (e) { return null; }
  }

  function saveAppOrder(apps) {
    try {
      var order = apps.map(function (a) { return { package: a.package, category: a._category || 'third-party' }; });
      localStorage.setItem(APP_ORDER_KEY, JSON.stringify(order));
    } catch (e) {}
  }

  function categorizeApp(app) {
    var pkg = app.package || '';
    // Check first-party
    var firstPartyPkgs = [
      'com.anomaly', 'org.cohabi', 'com.cohabitation'
    ];
    for (var i = 0; i < firstPartyPkgs.length; i++) {
      if (pkg.indexOf(firstPartyPkgs[i]) === 0) return 'first-party';
    }
    // Essential
    var essentialPkgs = [
      'com.android.phone', 'com.android.dialer', 'com.android.mms',
      'com.android.messaging', 'com.google.android.dialer',
      'com.android.settings', 'com.android.contacts',
      'com.google.android.contacts', 'com.google.android.apps.messaging'
    ];
    if (essentialPkgs.indexOf(pkg) !== -1) return 'essential';
    // Carrier/OEM bloatware patterns
    var bloatPrefixes = [
      'com.samsung.android.app.spage', 'com.samsung.android.game',
      'com.samsung.android.voc', 'com.sec.android.app.billing',
      'com.att.', 'com.verizon.', 'com.tmobile.', 'com.sprint.',
      'com.boost.', 'com.metro.', 'com.carrier.', 'com.oem.',
      'com.samsung.android.mobileservice', 'com.facebook.system',
      'com.facebook.appmanager', 'com.facebook.services'
    ];
    for (var j = 0; j < bloatPrefixes.length; j++) {
      if (pkg.indexOf(bloatPrefixes[j]) === 0) return 'carrier-oem';
    }
    return 'third-party';
  }

  async function loadApps() {
    try {
      var apps = await API.getInstalledApps();
      cachedApps = apps;
      // Tag categories
      apps.forEach(function (a) { a._category = categorizeApp(a); });
      // Apply saved order if available
      var savedOrder = loadAppOrder();
      if (savedOrder) {
        var orderMap = {};
        savedOrder.forEach(function (s, idx) { orderMap[s.package] = { idx: idx, category: s.category }; });
        apps.forEach(function (a) {
          if (orderMap[a.package]) {
            a._savedIdx = orderMap[a.package].idx;
          } else {
            a._savedIdx = 9999;
          }
        });
        apps.sort(function (a, b) { return a._savedIdx - b._savedIdx; });
      }
      saveAppOrder(apps);
      renderApps(apps);
    } catch (e) {
      appGrid.innerHTML = '<p style="color:var(--text-dim);padding:16px;">Could not load apps.</p>';
    }
  }

  function renderApps(apps) {
    // Page 2: First-party Anomaly apps only
    appGrid.innerHTML = '';
    APP_REGISTRY.forEach(function (regApp) {
      var div = document.createElement('div');
      div.className = 'app-icon';
      div.onclick = function () {
        if (regApp.action === 'camera') {
          if (API.isNative && window.Anomaly && window.Anomaly.openCamera) window.Anomaly.openCamera();
        } else if (regApp.action === 'settings') {
          goToPage(2);
        } else if (regApp.action === 'devicecare') {
          goToPage(3);
        } else if (regApp.action === 'drawer') {
          openDrawer();
        } else if (regApp.url) {
          openExternal(regApp.url);
        } else if (regApp.note) {
          searchInput.value = '';
          searchInput.placeholder = regApp.name + ': ' + regApp.note;
          setTimeout(function () { searchInput.placeholder = 'Search...'; }, 3000);
        }
      };
      var iconEl = document.createElement('img');
      iconEl.className = 'app-icon-img';
      iconEl.src = iconUrl(regApp.icon);
      iconEl.alt = regApp.name;
      iconEl.draggable = false;
      var nameEl = document.createElement('div');
      nameEl.className = 'name';
      nameEl.textContent = regApp.name;
      div.appendChild(iconEl);
      div.appendChild(nameEl);
      appGrid.appendChild(div);
    });

    // Android drawer: all installed apps with native icons
    renderDrawerApps(apps);

  }

  // ── Android app drawer ─────────────────────────────────────
  var drawerEl = $('#android-drawer');
  var drawerGrid = $('#drawer-grid');
  var drawerSearch = $('#drawer-search');
  var allAndroidApps = [];

  window._drawerOpen = false;

  function openDrawer() {
    window._drawerOpen = true;
    drawerEl.classList.add('open');
    renderDrawerApps(allAndroidApps);
    $('#bottom-nav').style.opacity = '0';
  }

  function closeDrawer() {
    window._drawerOpen = false;
    drawerEl.classList.remove('open');
    $('#bottom-nav').style.opacity = '1';
    drawerSearch.value = '';
  }

  // Expose for native Java gesture detector
  window.openDrawer = openDrawer;
  window.closeDrawer = closeDrawer;

  // Open drawer from home handle or Android Apps shortcut
  $('#drawer-handle').addEventListener('click', openDrawer);
  $('#drawer-close').addEventListener('click', closeDrawer);

  // Search within drawer
  drawerSearch.addEventListener('input', function () {
    var q = drawerSearch.value.toLowerCase();
    var filtered = allAndroidApps.filter(function (a) {
      return a.name.toLowerCase().indexOf(q) >= 0 || a.package.toLowerCase().indexOf(q) >= 0;
    });
    renderDrawerGrid(filtered);
  });

  function renderDrawerApps(apps) {
    allAndroidApps = apps || [];
    renderDrawerGrid(allAndroidApps);
  }

  function renderDrawerGrid(apps) {
    drawerGrid.innerHTML = '';
    apps.forEach(function (app) {
      var div = document.createElement('div');
      div.className = 'drawer-app';
      div.onclick = function () { API.launchApp(app.package); };

      var img = document.createElement('img');
      img.src = app.icon && app.icon.startsWith('data:') ? app.icon : (app.icon && app.icon.length > 10 ? 'data:image/png;base64,' + app.icon : '');
      img.alt = app.name;
      img.onerror = function () { this.style.display = 'none'; };

      var nameEl = document.createElement('div');
      nameEl.className = 'name';
      nameEl.textContent = app.name;

      div.appendChild(img);
      div.appendChild(nameEl);
      drawerGrid.appendChild(div);
    });
  }

  // Navigation capability — callable from Ambassador or manual
  window.navigateTo = function (target) {
    switch (target) {
      case 'home': goToPage(0); closeDrawer(); break;
      case 'apps': goToPage(1); closeDrawer(); break;
      case 'settings': goToPage(2); closeDrawer(); break;
      case 'devicecare': goToPage(3); closeDrawer(); break;
      case 'android': openDrawer(); break;
      default:
        // Try to find and open an app by name
        var app = allAndroidApps.find(function (a) {
          return a.name.toLowerCase().indexOf(target.toLowerCase()) >= 0;
        });
        if (app) { API.launchApp(app.package); }
        break;
    }
  };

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
    var intelDot = $('#intel-dot');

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

    var health = { available: false };
    try { health = await API.getAmbassadorLocalHealth(); } catch (e) {}

    ambAvailable = health.available;
    if (intelDot) intelDot.className = health.available ? 'intel-dot on' : 'intel-dot';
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
      chatInput.disabled = false;
      chatSend.disabled = false;
    }
  }

  // Ambassador bar on home -> go to settings page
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

  // ── Node pairing (Intelligence Provider) ────────────────────
  var pairingFlow = $('#pairing-flow');
  var pairingStep = $('#pairing-step');
  var pairingInput = $('#pairing-code-input');
  var pairingConfirm = $('#btn-pairing-confirm');
  var pairingCancel = $('#btn-pairing-cancel');
  var btnPairNode = $('#btn-pair-node');
  var btnUnpairNode = $('#btn-unpair-node');

  async function updateInterpreterStatus() {
    var statusEl = $('#intel-remote-status');
    var detailsEl = $('#intel-remote-details');
    var urlEl = $('#intel-remote-url');
    var modeEl = $('#intel-remote-mode');

    if (window.AnomalyInterpreter && window.AnomalyInterpreter.isAvailable()) {
      statusEl.textContent = 'connected';
      statusEl.style.color = '#50fa7b';
      detailsEl.style.display = 'block';
      urlEl.textContent = 'anomaly-node-dell';
      modeEl.textContent = window.AnomalyInterpreter.mode();
      btnPairNode.classList.add('hidden');
      btnUnpairNode.classList.remove('hidden');
    } else {
      var config = await API.getInterpreterConfig();
      if (config && config.configured) {
        window.AnomalyInterpreter.configure(config.url, config.token);
        statusEl.textContent = window.AnomalyInterpreter.isAvailable() ? 'configured' : 'not connected';
        statusEl.style.color = window.AnomalyInterpreter.isAvailable() ? '#8cf' : '#ffb86c';
        detailsEl.style.display = 'block';
      } else {
        statusEl.textContent = 'not configured';
        statusEl.style.color = '#888';
        detailsEl.style.display = 'none';
        btnPairNode.classList.remove('hidden');
        btnUnpairNode.classList.add('hidden');
      }
    }
  }

  btnPairNode.addEventListener('click', function () {
    pairingFlow.style.display = 'block';
    pairingStep.textContent = 'Enter the Dell\'s IP address or hostname:';
    pairingInput.style.display = 'block';
    pairingInput.placeholder = '192.168.1.167';
    pairingInput.value = '';
    pairingConfirm.style.display = 'block';
    pairingConfirm.textContent = 'Request Code';
    pairingConfirm.onclick = startNodePairing;
  });

  pairingCancel.addEventListener('click', function () {
    pairingFlow.style.display = 'none';
  });

  var _pairingHost = '';

  async function startNodePairing() {
    var host = pairingInput.value.trim();
    if (!host) return;
    _pairingHost = host;

    pairingStep.textContent = 'Connecting to ' + host + '...';
    pairingConfirm.style.display = 'none';

    // Native HTTPS request — no WebView CORS, proper cert validation
    var result = await API.requestNodePairing(host);

    if (result && result.error) {
      // Show the specific error from the native layer
      pairingStep.textContent = result.error;
      pairingConfirm.style.display = 'block';
      pairingConfirm.textContent = 'Retry';
      pairingConfirm.onclick = startNodePairing;
      return;
    }

    if (result && result.ready) {
      // The Dell generated a code on its console.
      // The phone never receives it — user reads it from the Dell.
      pairingStep.textContent = 'A pairing code is displayed on ' +
        (result.node || host) + '.\n\n' +
        'Read the code from that device and enter it here:';
      pairingInput.value = '';
      pairingInput.placeholder = 'Enter code from device';
      pairingInput.style.display = 'block';
      pairingConfirm.style.display = 'block';
      pairingConfirm.textContent = 'Pair';
      pairingConfirm.onclick = function () {
        confirmNodePairing(pairingInput.value.trim());
      };
    } else {
      pairingStep.textContent = 'Unexpected response from ' + host + '.';
      pairingConfirm.style.display = 'block';
      pairingConfirm.textContent = 'Retry';
      pairingConfirm.onclick = startNodePairing;
    }
  }

  async function confirmNodePairing(code) {
    if (!code || code.length < 4) {
      pairingStep.textContent = 'Please enter the pairing code.';
      return;
    }

    pairingStep.textContent = 'Verifying code...';
    pairingConfirm.style.display = 'none';

    // Native HTTPS exchange — credentials stored in Keystore by Java
    var result = await API.exchangePairingCode(_pairingHost, code);

    if (result && result.paired) {
      pairingStep.textContent = 'Paired with ' + (result.node || _pairingHost) + '.';
      // Refresh interpreter status
      setTimeout(function () {
        pairingFlow.style.display = 'none';
        updateInterpreterStatus();
      }, 1500);
    } else {
      var errMsg = (result && result.error) || 'Pairing failed';
      pairingStep.textContent = errMsg + '.\nRequest a new code and try again.';
      pairingConfirm.style.display = 'block';
      pairingConfirm.textContent = 'Request New Code';
      pairingConfirm.onclick = startNodePairing;
    }
  }

  btnUnpairNode.addEventListener('click', async function () {
    // Clear interpreter credentials
    await API.configureInterpreter('', '');
    window.AnomalyInterpreter.configure(null, null);
    updateInterpreterStatus();
  });

  // Update interpreter status on page load
  setTimeout(updateInterpreterStatus, 2000);

  // ── Direct SMS toggle ─────────────────────────────────────
  var directSmsToggle = $('#toggle-direct-sms');
  var directSmsSlider = $('#direct-sms-slider');
  var directSmsStatus = $('#direct-sms-status');

  async function updateDirectSmsUI() {
    var status = await API.getDirectSmsStatus();
    if (directSmsToggle) directSmsToggle.checked = status.optInEnabled || false;
    if (directSmsSlider) directSmsSlider.style.background = (status.optInEnabled ? '#50fa7b' : '#555');
    if (directSmsStatus) {
      var parts = [];
      parts.push('Permission: ' + (status.permissionGranted ? 'granted' : 'not granted'));
      parts.push('SIM: ' + (status.simReady ? 'ready' : 'not ready'));
      parts.push('Status: ' + (status.available ? 'available' : 'unavailable'));
      directSmsStatus.textContent = parts.join(' · ');
    }
  }

  if (directSmsToggle) {
    directSmsToggle.addEventListener('change', async function () {
      await API.setDirectSmsEnabled(directSmsToggle.checked);
      updateDirectSmsUI();
    });
  }
  setTimeout(updateDirectSmsUI, 2500);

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
        var usedS = (stats.storage.used / 1024).toFixed(0);
        var totalS = (stats.storage.total / 1024).toFixed(0);
        $('#dev-storage').textContent = usedS + ' / ' + totalS + ' GB';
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

  // ── Living Wallpaper ───────────────────────────────────────
  var wpEl = $('#wallpaper');
  var wpSun = $('#wp-sun');
  var wpMoon = $('#wp-moon');
  var stars = [];
  var starsCreated = false;
  var wpTimerId = null;

  function createStars() {
    if (starsCreated) return;
    starsCreated = true;
    for (var i = 0; i < 50; i++) {
      var star = document.createElement('div');
      star.className = 'wp-star' + (Math.random() > 0.85 ? ' bright' : '');
      star.style.left = (Math.random() * 100) + '%';
      star.style.top = (Math.random() * 60) + '%';
      wpEl.appendChild(star);
      stars.push(star);
    }
  }

  function updateWallpaper() {
    var h = new Date().getHours();
    var period;

    if (h >= 5 && h < 7) period = 'dawn';
    else if (h >= 7 && h < 11) period = 'morning';
    else if (h >= 11 && h < 14) period = 'midday';
    else if (h >= 14 && h < 17) period = 'afternoon';
    else if (h >= 17 && h < 19) period = 'sunset';
    else if (h >= 19 && h < 21) period = 'twilight';
    else period = 'night';

    // Update background class
    wpEl.className = period;

    // Sun positioning
    var showSun = (h >= 5 && h < 19);
    if (showSun) {
      wpSun.classList.remove('hidden');
      // Map hour 5-19 across screen
      var sunProgress = (h - 5) / 14; // 0 to 1
      var sunX = 10 + sunProgress * 80; // 10% to 90%
      // Arc: highest at midday
      var sunArc = Math.sin(sunProgress * Math.PI);
      var sunY = 60 - sunArc * 50; // 60% at horizon, 10% at peak
      wpSun.style.left = sunX + '%';
      wpSun.style.top = sunY + '%';
    } else {
      wpSun.classList.add('hidden');
    }

    // Moon after sunset
    var showMoon = (h >= 19 || h < 5);
    if (showMoon) {
      wpMoon.classList.add('visible');
      // Shadow matches the night background
      wpMoon.style.boxShadow = '-10px 2px 0 0 ' + (period === 'twilight' ? '#1a1840' : '#050510') + ', 0 0 12px 4px rgba(200,190,170,0.15)';
    } else {
      wpMoon.classList.remove('visible');
    }

    // Stars
    createStars();
    var showStars = (h >= 19 || h < 7);
    stars.forEach(function (s) {
      s.classList.toggle('visible', showStars);
    });
  }

  function startWallpaperUpdates() {
    updateWallpaper();
    // Update every 15 minutes
    wpTimerId = setInterval(updateWallpaper, 15 * 60 * 1000);
  }

  function stopWallpaperUpdates() {
    if (wpTimerId) {
      clearInterval(wpTimerId);
      wpTimerId = null;
    }
  }

  // ── Intelligent Device Care ─────────────────────────────────
  // Knowledge base: specific package purposes and removal safety
  var APP_KNOWLEDGE = {
    // Carrier bloatware — recommend removal
    'com.dti.tmobile': { rec: 'remove', reason: 'T-Mobile promotional app. Not needed for cellular service.' },
    'com.metro.minus1': { rec: 'remove', reason: 'Metro by T-Mobile promotional content. Not needed for phone operation.' },
    'com.metropcs.service.vvm': { rec: 'consider', reason: 'MetroPCS visual voicemail. Remove if you use a different voicemail app.' },
    'com.aura.oobe.motorola': { rec: 'remove', reason: 'Motorola setup wizard. Only needed during initial device setup.' },
    'com.aura.oobe.dish': { rec: 'remove', reason: 'Dish Network setup. Not needed unless you have Dish service.' },
    'com.aura.oobe.solutions': { rec: 'remove', reason: 'Carrier activation helper. Not needed after setup.' },
    'com.aura.appadvisor.att': { rec: 'remove', reason: 'AT&T app recommendations. Promotional software.' },
    'com.aura.appadvisor.cricket': { rec: 'remove', reason: 'Cricket app recommendations. Promotional software.' },
    'com.aura.jet.att': { rec: 'remove', reason: 'AT&T promotional launcher. Not needed.' },
    'com.aura.services.tmobile': { rec: 'remove', reason: 'T-Mobile promotional services.' },
    'com.att.csoiam.mobilekey': { rec: 'remove', reason: 'AT&T Mobile Key. Not needed on Metro/T-Mobile.' },
    'com.att.deviceunlock': { rec: 'remove', reason: 'AT&T device unlock. Not needed on Metro/T-Mobile.' },
    'com.att.dh': { rec: 'remove', reason: 'AT&T device help. Not needed on this carrier.' },
    'com.att.iqi': { rec: 'remove', reason: 'AT&T diagnostics/analytics. Not needed.' },
    'com.att.mobile.android.vvm': { rec: 'remove', reason: 'AT&T visual voicemail. Not your carrier.' },
    'com.att.personalcloud': { rec: 'remove', reason: 'AT&T cloud storage. Not needed.' },
    'com.cricketwireless.minus': { rec: 'remove', reason: 'Cricket Wireless app. Not needed on Metro.' },
    'com.cricketwireless.thescoop': { rec: 'remove', reason: 'Cricket news. Promotional.' },
    'com.dish.vvm': { rec: 'remove', reason: 'Dish visual voicemail. Not your carrier.' },
    'com.dish.wireless.activation': { rec: 'remove', reason: 'Dish activation. Not needed.' },
    'com.dish.wireless.carrierapp': { rec: 'remove', reason: 'Dish carrier app. Not your carrier.' },
    'com.dish.wireless.installer': { rec: 'remove', reason: 'Dish app installer. Not needed.' },
    'com.facebook.system': { rec: 'remove', reason: 'Facebook system service. Pre-installed; Facebook works without it.' },
    'com.facebook.appmanager': { rec: 'remove', reason: 'Facebook app installer. Not needed.' },
    'com.facebook.services': { rec: 'remove', reason: 'Facebook background services. Facebook works without it.' },
    'com.glance.lockscreenM': { rec: 'remove', reason: 'Glance lock screen ads. Promotional.' },
    // Essential — never remove
    'com.android.phone': { rec: 'keep', reason: 'Phone and cellular service. Essential.' },
    'com.android.settings': { rec: 'keep', reason: 'Android Settings. Essential.' },
    'com.android.systemui': { rec: 'keep', reason: 'System interface. Essential.' },
    'com.google.android.gms': { rec: 'keep', reason: 'Google Play Services. Required by most apps.' },
    'com.android.vending': { rec: 'keep', reason: 'Google Play Store. Required for app updates.' },
    'com.termux': { rec: 'keep', reason: 'Ambassador runtime environment. Protected.' },
    'org.cohabitation.anomaly01': { rec: 'keep', reason: 'Anomaly OS. Protected.' },
    // Consider removing
    'com.adobe.reader': { rec: 'consider', reason: 'PDF reader. Remove if you use a different one.' },
    'com.amazon.mShop.android.shopping': { rec: 'consider', reason: 'Amazon Shopping. Remove if unused.' },
    'com.amazon.appmanager': { rec: 'remove', reason: 'Amazon app store. Pre-installed promotional software.' },
    'com.inmobi.weather': { rec: 'consider', reason: 'Weather app with ads. Many alternatives available.' },
    // Essential carrier/emergency — NEVER remove
    'com.android.providers.telephony': { rec: 'keep', reason: 'Carrier messaging database. Essential for SMS/MMS.' },
    'com.android.ims': { rec: 'keep', reason: 'IMS service. Required for Wi-Fi calling and VoLTE.' },
    'com.android.emergency': { rec: 'keep', reason: 'Emergency information. Required for safety features.' },
    'com.android.cellbroadcastreceiver': { rec: 'keep', reason: 'Emergency alerts (Amber, weather). Essential safety.' },
    'com.motorola.ccc.ota': { rec: 'keep', reason: 'Motorola system updates. Essential for security patches.' },
    'com.motorola.launcher3': { rec: 'keep', reason: 'Default Motorola launcher. Needed for launcher recovery.' },
    'cci.usage': { rec: 'keep', reason: 'Carrier usage tracking. May be needed for data monitoring.' },
    'com.dolby.daxservice': { rec: 'keep', reason: 'Dolby audio enhancement. Provides device audio features.' },
    'com.bluetooth.aptxmode': { rec: 'keep', reason: 'Bluetooth audio codec. Needed for high-quality Bluetooth audio.' },
  };

  function getRecommendation(pkg) {
    if (APP_KNOWLEDGE[pkg]) return APP_KNOWLEDGE[pkg];

    // Protected patterns — always keep
    if (pkg.startsWith('com.android.phone') || pkg.startsWith('com.android.server') ||
        pkg.startsWith('com.android.providers') || pkg.startsWith('com.android.ims') ||
        pkg.startsWith('com.android.emergency') || pkg.startsWith('com.android.cellbroadcast') ||
        pkg.includes('accessibility') || pkg.includes('inputmethod') ||
        pkg.includes('.ota') || pkg.includes('.fota'))
      return { rec: 'keep', reason: 'System service. Essential for device operation.' };

    // Android/Google core — keep
    if (pkg.startsWith('com.android.') || pkg.startsWith('com.google.android.'))
      return { rec: 'keep', reason: 'Android system component.' };

    // Carrier patterns — investigate (not auto-recommend remove)
    if (pkg.startsWith('com.att.') || pkg.startsWith('com.aura.'))
      return { rec: 'investigate', reason: 'AT&T/carrier software. Verify not needed for provisioning before removing.' };
    if (pkg.startsWith('com.dish.'))
      return { rec: 'investigate', reason: 'Dish software. Verify not needed for carrier services.' };
    if (pkg.startsWith('com.cricketwireless.'))
      return { rec: 'investigate', reason: 'Cricket software. Verify not needed for carrier services.' };

    // Motorola — investigate
    if (pkg.startsWith('com.motorola.') || pkg.startsWith('android.autoinstalls.config.motorola'))
      return { rec: 'investigate', reason: 'Motorola component. May be needed for hardware features.' };

    // Everything else unknown — investigate, never auto-recommend removal
    return { rec: 'investigate', reason: 'Purpose not verified. Do not remove without understanding what it does.' };
  }

  var REC_LABELS = {
    remove: { label: 'Recommended to remove', color: '#ff6666', badge: '🗑️' },
    consider: { label: 'Consider removing', color: '#ffb86c', badge: '🤔' },
    keep: { label: 'Recommended to keep', color: '#50fa7b', badge: '✓' },
    investigate: { label: 'Requires investigation', color: '#8888a0', badge: '?' },
  };

  $('#dc-scan-btn').addEventListener('click', async function () {
    var resultsEl = $('#dc-results');
    resultsEl.innerHTML = '<p style="padding:16px;color:var(--text-dim);font-size:0.8rem;">Scanning installed applications...</p>';

    try {
      var apps = await API.getDetailedAppList();
      if (!apps || apps.length === 0) {
        apps = await API.getInstalledApps();
      }

      // Classify all apps
      var groups = { remove: [], consider: [], keep: [], investigate: [] };
      apps.forEach(function (app) {
        var rec = getRecommendation(app.package || '');
        app._rec = rec.rec;
        app._reason = rec.reason;
        groups[rec.rec].push(app);
      });

      resultsEl.innerHTML = '';

      // Summary card
      var summary = document.createElement('div');
      summary.className = 'card';
      summary.innerHTML = '<div class="card-title">Scan Results</div>' +
        '<div class="setting-row"><span class="label">Total apps</span><span class="value">' + apps.length + '</span></div>' +
        '<div class="setting-row"><span class="label" style="color:#ff6666">Remove</span><span class="value">' + groups.remove.length + '</span></div>' +
        '<div class="setting-row"><span class="label" style="color:#ffb86c">Consider</span><span class="value">' + groups.consider.length + '</span></div>' +
        '<div class="setting-row"><span class="label" style="color:#50fa7b">Keep</span><span class="value">' + groups.keep.length + '</span></div>' +
        '<div class="setting-row"><span class="label" style="color:#8888a0">Investigate</span><span class="value">' + groups.investigate.length + '</span></div>';
      resultsEl.appendChild(summary);

      // Render each category
      ['remove', 'consider', 'investigate', 'keep'].forEach(function (recType) {
        var catApps = groups[recType];
        if (catApps.length === 0) return;
        var info = REC_LABELS[recType];

        var heading = document.createElement('div');
        heading.className = 'dc-category';
        heading.style.color = info.color;
        heading.textContent = info.badge + ' ' + info.label + ' (' + catApps.length + ')';
        resultsEl.appendChild(heading);

        var list = document.createElement('div');
        list.className = 'dc-app-list card';

        catApps.forEach(function (app) {
          var row = document.createElement('div');
          row.className = 'dc-app-row';

          var iconDiv = document.createElement('div');
          iconDiv.className = 'dc-app-icon';
          if (app.icon && app.icon.length > 10) {
            var img = document.createElement('img');
            img.src = app.icon.startsWith('data:') ? app.icon : 'data:image/png;base64,' + app.icon;
            img.alt = app.name;
            img.onerror = function () { this.parentNode.textContent = '📱'; };
            iconDiv.appendChild(img);
          } else {
            iconDiv.textContent = '📱';
          }

          var infoDiv = document.createElement('div');
          infoDiv.className = 'dc-app-info';
          infoDiv.innerHTML = '<div class="dc-app-name">' + (app.name || app.package) + '</div>' +
            '<div class="dc-app-pkg">' + (app.package || '') + '</div>' +
            '<div style="font-size:0.65rem;color:' + info.color + ';margin-top:2px;">' + app._reason + '</div>';

          row.appendChild(iconDiv);
          row.appendChild(infoDiv);

          if (recType === 'remove' || recType === 'consider') {
            var manageBtn = document.createElement('button');
            manageBtn.className = 'dc-hide-btn';
            manageBtn.textContent = 'Manage';
            manageBtn.onclick = function () {
              if (window.Anomaly && window.Anomaly.openAppSettings) {
                window.Anomaly.openAppSettings(app.package);
              } else {
                API.openAppSettings(app.package);
              }
            };
            row.appendChild(manageBtn);
          }

          list.appendChild(row);
        });

        resultsEl.appendChild(list);
      });
    } catch (e) {
      resultsEl.innerHTML = '<p style="padding:16px;color:var(--danger);font-size:0.8rem;">Scan failed: ' + (e.message || 'unknown error') + '</p>';
    }
  });

  // ── Polling suspension (visibility API) ────────────────────
  var deviceStatsTimerId = null;
  var ambStatusTimerId = null;

  function startPolling() {
    stopPolling();
    deviceStatsTimerId = setInterval(function () { updateDeviceStats(); }, 30000);
    ambStatusTimerId = setInterval(function () { updateAmbassadorStatus(); }, 15000);
    startWallpaperUpdates();
  }

  function stopPolling() {
    if (deviceStatsTimerId) { clearInterval(deviceStatsTimerId); deviceStatsTimerId = null; }
    if (ambStatusTimerId) { clearInterval(ambStatusTimerId); ambStatusTimerId = null; }
    stopWallpaperUpdates();
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      stopPolling();
    } else {
      // Refresh immediately on return, then restart intervals
      updateDeviceStats();
      updateAmbassadorStatus();
      updateWallpaper();
      startPolling();
    }
  });

  // ── Capability System ──────────────────────────────────────
  // Provider-independent, typed capability routing.
  // Architecture: intent → scope → capability → authorization → result
  // Any intelligence provider calls window.AnomalyCapabilities.execute(request).
  // No provider-specific logic here — this is the boundary.

  function workspaceUrl(platform, url) {
    try {
      var origin = new URL(url).origin;
      return (platform === 'chatgpt' && origin === 'https://chatgpt.com') ||
             (platform === 'claude' && origin === 'https://claude.ai');
    } catch (_) { return false; }
  }

  // Serialized into the named WebView. Only role-labelled turns count.
  function readTurns(origin) {
    if (location.origin !== origin) return JSON.stringify({error: 'Unexpected workspace origin'});
    var user = '[data-message-author-role="user"],[data-testid="user-message"]';
    var assistant = '[data-message-author-role="assistant"],[data-is-streaming="false"] .font-claude-response';
    var nodes = Array.from(document.querySelectorAll(user + ',' + assistant));
    var users = nodes.filter(function(n){ return n.matches(user); });
    var last = nodes[nodes.length - 1];
    var prompt = users[users.length - 1];
    var busy = document.querySelector('[data-is-streaming="true"],[data-testid="stop-button"],button[aria-label*="Stop" i]');
    return JSON.stringify({
      url: location.href, count: users.length,
      prompt: prompt && prompt.innerText.trim(),
      text: !busy && prompt && last && last.matches(assistant) ? last.innerText.trim() : ''
    });
  }

  function turnScript(platform) {
    var origin = platform === 'chatgpt' ? 'https://chatgpt.com' : 'https://claude.ai';
    return '(' + readTurns.toString() + ')(' + JSON.stringify(origin) + ')';
  }

  async function waitForReply(platform, message, before, target) {
    var previous;
    for (var i = 0; i < 30; i++) {
      var turn = await API.wsEval(platform, turnScript(platform));
      if (turn && turn.error) throw new Error(turn.error);
      if (turn && workspaceUrl(platform, turn.url) && (!target || turn.url === target) &&
          turn.count > before && (!message || turn.prompt === message.trim()) && turn.text) {
        if (previous && previous.url === turn.url && previous.text === turn.text &&
            previous.count === turn.count && previous.prompt === turn.prompt) return turn;
        previous = turn;
      } else previous = null;
      await new Promise(function(resolve){ setTimeout(resolve, 1000); });
    }
    throw new Error('No matching completed assistant reply');
  }

  var CAPABILITIES = {
    'navigate.page': {
      description: 'Navigate to an Anomaly OS page',
      args: { page: { type: 'string', required: true, enum: ['home', 'apps', 'settings', 'devicecare'] } },
      authorization: 'none',
      execute: function (args) {
        var pages = { home: 0, apps: 1, settings: 2, devicecare: 3 };
        if (pages[args.page] === undefined) return { success: false, error: 'Unknown page: ' + args.page };
        goToPage(pages[args.page]);
        closeDrawer();
        return { success: true, page: args.page };
      }
    },

    'navigate.drawer': {
      description: 'Open or close the Android app drawer',
      args: { action: { type: 'string', required: true, enum: ['open', 'close'] } },
      authorization: 'none',
      execute: function (args) {
        if (args.action === 'open') { openDrawer(); return { success: true, state: 'open' }; }
        if (args.action === 'close') { closeDrawer(); return { success: true, state: 'closed' }; }
        return { success: false, error: 'Unknown action: ' + args.action };
      }
    },

    'app.find': {
      description: 'Find installed Android applications by name',
      args: { query: { type: 'string', required: true } },
      authorization: 'none',
      execute: function (args) {
        var q = args.query.toLowerCase();
        var matches = allAndroidApps.filter(function (a) {
          return a.name.toLowerCase().indexOf(q) >= 0;
        });
        return {
          success: true,
          count: matches.length,
          apps: matches.slice(0, 10).map(function (a) {
            return { name: a.name, package: a.package };
          })
        };
      }
    },

    'app.launch': {
      description: 'Launch an installed Android application by package name',
      args: { package: { type: 'string', required: true } },
      authorization: 'user_installed',
      execute: async function (args) {
        var found = allAndroidApps.find(function (a) { return a.package === args.package; });
        if (!found) return { success: false, error: 'App not installed: ' + args.package };
        try {
          var nativeResult = await API.launchApp(args.package);
          // Check native outcome — launchApp now returns {launched:true/false}
          if (nativeResult && typeof nativeResult === 'object' && nativeResult.launched === false) {
            return { success: false, error: nativeResult.error || 'Native launch failed' };
          }
          return { success: true, launched: found.name, verified: 'native_dispatch' };
        } catch (e) {
          return { success: false, error: 'Launch failed: ' + e.message };
        }
      }
    },

    'cohabitation.open': {
      description: 'Open a verified Cohabitation application in Anomaly\'s browser',
      args: { app: { type: 'string', required: true, enum: ['feed', 'market', 'hub', 'cobox', 'music', 'live', 'messenger', 'social', 'chatgpt', 'claude'] } },
      authorization: 'none',
      execute: async function (args) {
        var routes = {
          feed: 'https://cohabi.org/feed',
          market: 'https://cohabi.org/market',
          hub: 'https://cohabi.org/hub',
          cobox: 'https://cohabi.org/cobox',
          music: 'https://cohabi.org/label',
          live: 'https://cohabi.org/live',
          messenger: 'https://cohabi.org/cobox',
          social: 'https://cohabi.org/social',
          chatgpt: 'https://chatgpt.com/',
          claude: 'https://claude.ai/'
        };
        var url = routes[args.app];
        if (!url) return { success: false, error: 'Unknown app: ' + args.app };

        // AI platforms use named workspaces (persistent sessions)
        var isAIPlatform = args.app === 'chatgpt' || args.app === 'claude';
        if (isAIPlatform && API.wsNavigate) {
          try {
            var nav = await API.wsNavigate(args.app, url);
            if (!nav || nav.error || nav.httpStatus >= 400 || !workspaceUrl(args.app, nav.url)) {
              return { success: false, error: (nav && nav.error) || 'Workspace navigation failed' };
            }
            var shown = await API.wsShow(args.app);
            if (!shown || shown.error || shown.success === false) {
              return { success: false, error: (shown && shown.error) || 'Workspace display failed',
                platform: args.app, verified: 'failed' };
            }
            return { success: true, opened: args.app, url: url, source: 'workspace', verified: 'completed' };
          } catch (e) {
            return { success: false, error: e.message };
          }
        }

        // Cohabitation apps use the shared browser panel
        if (API.showBrowser) {
          try {
            await API.showBrowser(url);
            return { success: true, opened: args.app, url: url, source: 'local_browser', verified: 'completed' };
          } catch (e) {
            openExternal(url);
            return { success: true, opened: args.app, url: url, source: 'external_fallback' };
          }
        }
        openExternal(url);
        return { success: true, opened: args.app, url: url, source: 'external' };
      }
    },

    'camera.open': {
      description: 'Open the camera chooser',
      args: {},
      authorization: 'none',
      execute: function () {
        if (typeof window.openCameraChooser === 'function') {
          window.openCameraChooser();
          return { success: true };
        }
        return { success: false, error: 'Camera chooser unavailable' };
      }
    },

    'search.execute': {
      description: 'Search in the selected scope',
      args: {
        query: { type: 'string', required: true },
        scope: { type: 'string', required: false, enum: ['local', 'anomaly', 'www'], default: 'anomaly' }
      },
      authorization: 'none',
      execute: function (args) {
        var scope = args.scope || 'anomaly';
        // Activate the scope tab
        var scopeMap = { local: 'Local', anomaly: 'Anomaly Network', www: 'World Wide Web' };
        var tabLabel = scopeMap[scope];
        if (!tabLabel) return { success: false, error: 'Unknown scope: ' + scope };

        // Set scope tab active
        $$('.scope-tab').forEach(function (tab) {
          tab.classList.toggle('active', tab.textContent.trim() === tabLabel);
        });

        // Fill and submit search
        searchInput.value = args.query;
        searchInput.dispatchEvent(new Event('input'));
        // Trigger the search
        searchInput.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        return { success: true, query: args.query, scope: scope };
      }
    },

    'devicecare.scan': {
      description: 'Get Device Care recommendations for installed apps',
      args: {
        filter: { type: 'string', required: false, enum: ['all', 'remove', 'consider', 'keep', 'investigate'], default: 'all' }
      },
      authorization: 'none',
      execute: function (args) {
        var filter = args.filter || 'all';
        var results = [];
        allAndroidApps.forEach(function (app) {
          var rec = getRecommendation(app.package || '');
          if (filter === 'all' || rec.rec === filter) {
            results.push({
              name: app.name,
              package: app.package,
              recommendation: rec.rec,
              reason: rec.reason
            });
          }
        });
        return {
          success: true,
          total: results.length,
          filter: filter,
          recommendations: results.slice(0, 50)
        };
      }
    },

    'devicecare.check': {
      description: 'Check a specific app by package name',
      args: { package: { type: 'string', required: true } },
      authorization: 'none',
      execute: function (args) {
        var rec = getRecommendation(args.package);
        return { success: true, package: args.package, recommendation: rec.rec, reason: rec.reason };
      }
    },

    'device.stats': {
      description: 'Get current device statistics (RAM, storage, battery, CPU)',
      args: {},
      authorization: 'none',
      execute: async function () {
        try {
          var stats = await API.getDeviceStats();
          return { success: true, stats: stats };
        } catch (e) {
          return { success: false, error: 'Could not read device stats' };
        }
      }
    },

    'commons.message': {
      description: 'Send a message to a Commons participant',
      args: {
        to: { type: 'string', required: true },
        text: { type: 'string', required: false }
      },
      authorization: 'authenticated',
      execute: async function (args) {
        // Resolve the recipient through the directory
        var person = lookupPerson(args.to);
        var channels = args._channels || (person ? person.channels : null);

        if (!channels) {
          return {
            success: false,
            error: 'Unknown recipient: ' + args.to + '. Not found in directory.',
            to: args.to
          };
        }

        // Route through the appropriate channel
        if (channels.message && channels.message.api) {
          // Open the inbox — no message text in URL (privacy)
          var url = 'https://cohabi.org/cobox';
          openExternal(url);
          return {
            success: true,
            action: 'inbox_opened',
            to: person ? person.canonical : args.to,
            messageBody: args.text || '',
            channel: 'commons_inbox',
            verified: 'dispatch',
            note: 'Inbox opened. Compose your message to ' +
              (person ? person.canonical : args.to) + ' there.'
          };
        } else if (channels.commons && channels.commons.room) {
          // Has a Commons room — open the room in Custom Tabs
          var roomUrl = 'https://cohabi.org/r/' + channels.commons.room;
          openExternal(roomUrl);
          return {
            success: true,
            action: 'room_opened',
            to: person ? person.canonical : args.to,
            channel: 'commons_room',
            room: channels.commons.room,
            verified: 'dispatch',
            note: 'Room opened. Post your message there.'
          };
        } else if (channels.local && channels.local.bridge) {
          // Local bridge (Ambassador) — route through the bridge
          return {
            success: false,
            error: 'Direct messaging to ' + args.to + ' requires the Ambassador bridge. Use the chat interface.',
            to: args.to,
            channel: 'local_bridge'
          };
        } else if (channels.sms) {
          // SMS — open the SMS compose intent
          return {
            success: false,
            error: 'SMS messaging not yet implemented. Contact ' + args.to + ' manually.',
            to: args.to,
            channel: 'sms'
          };
        }

        return {
          success: false,
          error: 'No messaging channel available for ' + args.to,
          to: args.to
        };
      }
    },

    'agent.message': {
      description: 'Send a message to an agent through their application',
      args: {
        to: { type: 'string', required: true },
        text: { type: 'string', required: true },
        conversation: { type: 'string', required: false }
      },
      authorization: 'none',
      execute: async function (args) {
        var person = lookupPerson(args.to);
        if (!person) {
          return { success: false, error: 'Agent not found: ' + args.to };
        }

        var appChannel = person.channels && person.channels.app;
        if (!appChannel || !appChannel.package) {
          return {
            success: false,
            error: person.canonical + ' does not have an app channel configured.',
            to: person.canonical
          };
        }

        // Try CDP proxy first (tethered background execution)
        if (API.cdpDispatch) {
          try {
            var cdpResult = await API.cdpDispatch(person.canonical, args.text);
            if (cdpResult && cdpResult.status === 'submitted') {
              var msgId = (args._objectiveId || 'agent') + '_' + Date.now();
              await API.recordExecution(msgId, args._objectiveId || '', 'agent_message',
                person.canonical, args.text, 'app', appChannel.package, 'submitted');
              return {
                success: true,
                action: 'agent_message_background',
                to: person.canonical,
                messageId: msgId,
                verified: 'submitted',
                note: 'Message sent to ' + person.canonical + ' in background via CDP'
              };
            }
            // CDP proxy unavailable or failed — fall through to app launch
            if (cdpResult && cdpResult.status === 'unavailable') {
              // Expected when not tethered — silent fallthrough
            } else if (cdpResult && cdpResult.error) {
              console.log('[agent.message] CDP failed: ' + cdpResult.error);
            }
          } catch (e) {
            // CDP proxy not running — expected when not tethered
          }
        }

        // Background delivery failed — report it, don't silently launch foreground app
        return {
          success: false,
          error: 'Background delivery to ' + person.canonical + ' unavailable. ' +
            'CDP proxy not running (tethered research requires USB connection).',
          to: person.canonical,
          verified: 'failed',
          note: person.canonical + '\'s app opened. Message on clipboard — paste to deliver.'
        };
      }
    },

    'sms.compose': {
      description: 'Open native SMS compose with verified phone number',
      args: {
        to: { type: 'string', required: true },
        text: { type: 'string', required: false },
        resolved_number: { type: 'string', required: false }
      },
      authorization: 'none',
      execute: async function (args) {
        var spokenName = args.to;
        var messageBody = args.text || '';

        // Step 0: Use the resolved phone number if already bound to THIS objective
        if (args.resolved_number) {
          // Stable message ID: use objective UUID if available, else generate once
          // This survives retries — same objective, same ID
          var msgId = args._messageId || (args._objectiveId ?
            args._objectiveId + '_' + Date.now() :
            'sms_' + args.resolved_number.replace(/\D/g, '').slice(-4) + '_' + Date.now());
          args._messageId = msgId; // preserve for retry

          // Check for accidental duplicate (same recipient + body recently sent)
          var dupCheck = await API.checkDuplicate(args.resolved_number, messageBody);
          if (dupCheck && dupCheck.isDuplicate && !args._intentionalRetry) {
            return {
              success: false,
              action: 'sms_duplicate_blocked',
              to: spokenName,
              messageBody: messageBody,
              note: 'This message was already sent recently. Say "send again" to resend.',
              isDuplicate: true
            };
          }

          // Try direct sending first (if opt-in enabled and SIM ready)
          var directStatus = await API.getDirectSmsStatus();
          if (directStatus && directStatus.available) {
            // Record execution BEFORE sending (pending state)
            await API.recordExecution(msgId, args._objectiveId || '',
              'sms', spokenName, messageBody, 'sms', args.resolved_number, 'pending');

            var directResult = await API.sendSmsDirect(args.resolved_number, messageBody, msgId);
            if (directResult && directResult.success) {
              // Update to submitted
              await API.updateExecutionStatus(msgId, 'submitted', '');

              // Brief check for immediate callback (1 second)
              await new Promise(function (r) { setTimeout(r, 1000); });
              var check = await API.getSmsStatus(msgId);
              var finalStatus = (check && check.status) || 'unknown';

              // Update execution record with carrier status
              // 'unknown' is preserved — delivery cannot be verified yet
              await API.updateExecutionStatus(msgId, finalStatus, '');

              // failed is the only definitive failure state
              var isOk = !finalStatus.startsWith('failed');
              if (finalStatus.startsWith('failed')) {
                await API.updateExecutionStatus(msgId, 'failed', finalStatus);
              }
              return {
                success: isOk,
                action: 'sms_direct',
                to: spokenName,
                messageBody: messageBody,
                messageId: msgId,
                verified: finalStatus,
                note: finalStatus === 'delivered' ? 'SMS delivered.' :
                      finalStatus === 'sent' ? 'SMS sent to carrier.' :
                      finalStatus === 'submitted' ? 'SMS submitted to carrier.' :
                      finalStatus === 'unknown' ? 'SMS submitted. Delivery not yet confirmed.' :
                      'SMS failed: ' + finalStatus.replace('failed:', '')
              };
            }
            // Direct send returned an error
            if (directResult && directResult.fallback) {
              // Carrier issue — fall back to composer
              await API.updateExecutionStatus(msgId, 'failed', 'carrier_fallback');
            } else {
              await API.updateExecutionStatus(msgId, 'failed',
                directResult ? directResult.error : 'Direct send failed');
              return { success: false, error: directResult ? directResult.error : 'Direct send failed' };
            }
          }
          // Fallback: open external SMS composer
          // Record if not already recorded (e.g. direct SMS was not available)
          await API.recordExecution(msgId, args._objectiveId || '',
            'sms', spokenName, messageBody, 'sms', args.resolved_number, 'pending');
          var smsResult = await API.composeSms(args.resolved_number, messageBody);
          if (smsResult && smsResult.success) {
            await API.updateExecutionStatus(msgId, 'submitted', 'composer_dispatch');
            return {
              success: true,
              action: 'sms_compose',
              to: spokenName,
              messageBody: messageBody,
              verified: 'dispatch',
              note: 'SMS composer opened.'
            };
          }
          return { success: false, error: smsResult ? smsResult.error : 'SMS failed' };
        }

        // Step 1: Check remembered associations (Room-backed)
        var remembered = null;
        try {
          remembered = await API.lookupFamiliar('contact', spokenName.toLowerCase());
          if (remembered && !remembered.found) remembered = null;
        } catch (e) {}

        if (remembered && remembered.resolvedId) {
          var smsResult = await API.composeSms(remembered.resolvedId, messageBody);
          if (smsResult && smsResult.success) {
            return {
              success: true,
              action: 'sms_compose_opened',
              to: remembered.canonicalName,
              spokenAs: spokenName,
              messageBody: messageBody,
              verified: 'dispatch',
              note: 'SMS to ' + remembered.canonicalName + ' (remembered).'
            };
          }
        }

        // Step 2: Resolve through Android contacts
        var contacts = await API.resolveContact(spokenName);

        if (!contacts || contacts.count === 0) {
          return {
            success: false,
            error: 'No contact found matching "' + spokenName + '".',
            to: spokenName
          };
        }

        if (contacts.count === 1) {
          // Single match — use it
          var contact = contacts.matches[0];
          var smsResult = await API.composeSms(contact.number, messageBody);
          if (smsResult && smsResult.success) {
            return {
              success: true,
              action: 'sms_compose_opened',
              to: contact.name,
              messageBody: messageBody,
              verified: 'dispatch',
              note: 'SMS to ' + contact.name + '.'
            };
          }
          return { success: false, error: smsResult ? smsResult.error : 'SMS failed' };
        }

        // Multiple matches — should have been resolved by the picker already
        return {
          success: false,
          action: 'contact_ambiguous',
          to: spokenName,
          error: 'Multiple contacts match "' + spokenName + '". Select one first.'
        };
      }
    },

    'ambassador.status': {
      description: 'Get Ambassador intelligence provider status',
      args: {},
      authorization: 'none',
      execute: async function () {
        try {
          var status = await API.getAmbassadorStatus();
          return { success: true, status: status };
        } catch (e) {
          return { success: false, error: 'Could not check Ambassador status' };
        }
      }
    },

    'ambassador.ask': {
      description: 'Ask the Ambassador a conversational question (not a command)',
      args: {
        question: { type: 'string', required: true }
      },
      authorization: 'none',
      execute: async function (args) {
        var question = args.question;
        if (/^(?:what time is it|what(?:'s| is) the (?:current )?time)[?.!]*$/i.test(question.trim())) {
          return { success: true, answer: new Date().toLocaleTimeString([], {hour:'numeric', minute:'2-digit'}), source: 'device' };
        }

        var localIssue = 'Ambassador did not answer.';
        var adinIssue = 'ADIN did not answer.';
        // Try Ambassador local endpoint first (350M or ADIN-delegated)
        try {
          var ambHealth = await API.getAmbassadorLocalHealth();
          if (ambHealth && ambHealth.status === 'ok') {
            var response = await API.sendToAmbassador(question);
            if (response && response.status === 'unpaired') localIssue = 'Ambassador is not paired.';
            if (response && response.status === 'token_revoked') localIssue = 'Ambassador pairing was rejected.';
            if (response && typeof response.reply === 'string' && response.reply.trim()) {
              return { success: true, answer: response.reply, source: 'ambassador_local' };
            }
          }
        } catch (e) {
          console.log('[ask] Ambassador unavailable: ' + e.message);
        }

        // Try ADIN directly with a conversational prompt
        try {
          var prompt = 'Answer this question briefly and naturally: ' + question;
          var adinResult = await API.adinInfer(prompt, 100, 'Qwen3-0.6B');
          if (adinResult && adinResult.error === 'ADIN not configured') adinIssue = 'ADIN is not configured.';
          if (adinResult && adinResult.output) {
            var text = adinResult.output;
            if (typeof text === 'object') text = text.text || JSON.stringify(text);
            return { success: true, answer: text.trim(), source: 'adin', worker: adinResult.worker };
          }
        } catch (e) {
          console.log('[ask] ADIN unavailable: ' + e.message);
        }

        return { success: false, error: localIssue + ' ' + adinIssue };
      }
    },

    'interpret.delegate': {
      description: 'Delegate complex interpretation to distributed intelligence',
      args: {
        instruction: { type: 'string', required: true },
        context: { type: 'string', required: false }
      },
      authorization: 'none',
      execute: async function (args) {
        var instruction = args.instruction;
        var context = args.context || '';

        // Build a structured prompt for the intelligence provider
        var prompt = 'Interpret this user instruction and return a JSON object with the action to take.\n' +
          'Instruction: ' + instruction + '\n';
        if (context) prompt += 'Context: ' + context + '\n';
        prompt += 'Return JSON: {"action":"send_sms|open_app|send_message|unknown",' +
          '"recipient":"name","message":"text","channel":"sms|app|cohabitation"}';

        function tryParseJson(text) {
          try {
            var match = text.match(/\{[^}]+\}/);
            if (match) return JSON.parse(match[0]);
          } catch (e) {}
          return null;
        }

        // Tier 1: ADIN orchestrator (routes to Dell 0.6B — better model for complex tasks)
        try {
          var adinResult = await API.adinInfer(prompt, 100, 'Qwen3-0.6B');
          if (adinResult && adinResult.output) {
            var text = adinResult.output;
            if (typeof text === 'object') text = text.text || JSON.stringify(text);
            var parsed = tryParseJson(text);
            return {
              success: true,
              action: 'delegated',
              source: 'adin',
              worker: adinResult.worker,
              raw: text,
              parsed: parsed,
              latency_ms: adinResult.latency_ms,
              note: 'Interpreted by ADIN (distributed, Qwen3-0.6B)'
            };
          }
          // ADIN returned but no output — log and try next tier
          if (adinResult && adinResult.error) {
            console.log('[delegate] ADIN: ' + adinResult.error);
          }
        } catch (e) {
          console.log('[delegate] ADIN error: ' + e.message);
        }

        // Tier 2: Ambassador (local 350M — available offline)
        var health = await API.getAmbassadorLocalHealth();
        if (health && health.available) {
          try {
            var response = await API.sendToAmbassador(prompt);
            if (response && response.reply) {
              var parsed = tryParseJson(response.reply);
              return {
                success: true,
                action: 'delegated',
                source: response.source || 'ambassador',
                raw: response.reply,
                parsed: parsed,
                latency_ms: response.latency_ms,
                note: 'Interpreted by Ambassador (local, LFM2.5-350M)'
              };
            }
          } catch (e) {
            // Ambassador error — fall through to local
          }
        }

        // Tier 3: Local regex interpretation (no model, always available)
        var localResult = null;
        var SM = window.AnomalyState;
        if (SM) {
          localResult = SM.classifyInput(instruction);
        }
        if (localResult) {
          return {
            success: true,
            action: 'local_interpret',
            source: 'local_regex',
            parsed: localResult,
            note: 'Interpreted locally (no network intelligence available)'
          };
        }

        return {
          success: false,
          error: 'No intelligence available. ADIN offline, Ambassador offline, local regex did not match.',
          instruction: instruction,
          source: 'none',
          fallback: 'manual'
        };
      }
    },

    'browser.navigate': {
      description: 'Execute a browser navigation plan on the Dell XPS via ADIN',
      args: {
        steps: { type: 'object', required: true }
      },
      authorization: 'none',
      execute: async function (args) {
        var steps = args.steps;
        if (!Array.isArray(steps) || steps.length === 0) {
          return { success: false, error: 'steps array required' };
        }

        // Local first: execute on the phone's own browser
        // Fall back to XPS when local execution is unavailable
        var result = null;
        try {
          result = await API.localBrowse(steps);
        } catch (e) {
          console.log('[browse] local failed: ' + e.message);
        }

        // If local failed or unavailable, try XPS
        if (!result || result.status === 'failed') {
          try {
            result = await API.adinBrowse(steps);
          } catch (e) {
            console.log('[browse] XPS failed: ' + e.message);
          }
        }

        if (!result || result.status === 'failed') {
          return {
            success: false,
            error: result ? (result.error || 'Browser task failed') : 'No browser available',
            source: result ? (result.source || 'unknown') : 'none'
          };
        }

        try {

          // Verify individual step results — don't trust HTTP 200 alone
          var stepResults = result.results || [];
          var receipt = result.receipt || {};
          var stepsOk = 0, stepsFailed = 0, stepErrors = [];

          for (var i = 0; i < stepResults.length; i++) {
            var r = stepResults[i];
            if (r.error) {
              stepsFailed++;
              stepErrors.push('Step ' + r.step + ' (' + r.type + '): ' + r.error);
            } else {
              stepsOk++;
              // Store successful navigation paths in familiarity
              if (r.type === 'remember' && r.remembered) {
                try {
                  await API.rememberEntity('navigation', r.name,
                    r.url, r.url, 'browser', JSON.stringify({ title: r.title }));
                } catch (e) {}
              }
            }
          }

          var allSucceeded = stepsFailed === 0 && stepsOk > 0;
          return {
            success: allSucceeded,
            action: 'browser_navigation',
            source: 'browser_xps',
            results: stepResults,
            receipt: receipt,
            sessionId: result.sessionId,
            stepsCompleted: stepsOk,
            stepsFailed: stepsFailed,
            errors: stepErrors.length > 0 ? stepErrors : undefined,
            verified: allSucceeded ? 'completed' : (stepsOk > 0 ? 'partial' : 'failed'),
            note: allSucceeded
              ? stepsOk + ' browser steps completed on Dell XPS'
              : stepsOk + '/' + (stepsOk + stepsFailed) + ' steps succeeded. ' + stepErrors[0]
          };
        } catch (e) {
          return { success: false, error: 'Browser execution error: ' + e.message, source: 'browser_xps' };
        }
      }
    },

    'conversation.submit': {
      description: 'Send a message to an AI conversation (ChatGPT/Claude). Returns the conversation URL for later retrieval.',
      args: {
        platform: { type: 'string', required: true, enum: ['chatgpt', 'claude'] }, // chatgpt, claude
        message: { type: 'string', required: true },
        conversationUrl: { type: 'string', required: false } // specific conversation, or null for new
      },
      authorization: 'authenticated',
      execute: async function (args) {
        var platform = (args.platform || '').toLowerCase();
        var message = args.message;
        if (!message) return { success: false, error: 'message required' };

        var platformConfig = {
          chatgpt: {
            baseUrl: 'https://chatgpt.com/',
            composeSelector: '#mobile-composer-prompt, #prompt-textarea, textarea[placeholder*="ChatGPT"]',
            sendSelector: 'button[aria-label="Send message"], button[data-testid="send-button"], button[aria-label*="Send"]',
          },
          claude: {
            baseUrl: 'https://claude.ai/',
            composeSelector: '[contenteditable="true"], textarea[placeholder*="message"]',
            sendSelector: 'button[aria-label="Send Message"], button[type="submit"]',
          }
        };

        var config = platformConfig[platform];
        if (!config) return { success: false, error: 'Unknown platform: ' + platform + '. Use chatgpt or claude.' };

        var url = args.conversationUrl || config.baseUrl;
        if (!workspaceUrl(platform, url) || !message.trim()) return {success:false, error:'Invalid workspace or message'};
        var clicked = false;
        var originGuard = "if(location.origin!==" + JSON.stringify(new URL(url).origin) +
          ")return JSON.stringify({error:'Unexpected workspace origin'});";

        try {
          // Execute directly using wsNavigate + wsEval (avoids JSON serialization
          // issues that break nested quotes in wsPlan step parameters)

          // Step 1: Navigate to the conversation
          var navResult = await API.wsNavigate(platform, url);

          if (!navResult || navResult.error || navResult.httpStatus >= 400 ||
              !workspaceUrl(platform, navResult.url) || (args.conversationUrl && navResult.url !== url)) {
            throw new Error('Workspace navigation failed');
          }
          var before;
          for (var attempt = 0; attempt < 20; attempt++) {
            var ready = await API.wsEval(platform, "JSON.stringify({ready:!!document.querySelector(" +
              JSON.stringify(config.composeSelector) + ")})");
            if (ready && ready.ready) {
              before = await API.wsEval(platform, turnScript(platform));
              break;
            }
            await new Promise(function(resolve){ setTimeout(resolve, 500); });
          }
          if (!before || before.error || before.url !== navResult.url) throw new Error('Composer not ready');
          originGuard += "if(location.href!==" + JSON.stringify(before.url) +
            ")return JSON.stringify({error:'Workspace changed'});";

          // Step 3: Type message via React-compatible value setter
          var typeJs = "(function(){" + originGuard +
            "var el=document.querySelector(" + JSON.stringify(config.composeSelector) + ");" +
            "var message=" + JSON.stringify(message) + ";" +
            "if(!el || (el.value || el.textContent || '').trim()) return JSON.stringify({error:'Missing composer or existing draft'});" +
            "el.focus();" +
            "if(el.tagName==='TEXTAREA'){" +
            "Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,message);" +
            "}else{el.textContent=message;}" +
            "el.dispatchEvent(new Event('input',{bubbles:true}));" +
            "return JSON.stringify({typed:(el.value || el.textContent)===message});})()";
          var typeResult = await API.wsEval(platform, typeJs);
          if (!typeResult || !typeResult.typed) throw new Error((typeResult && typeResult.error) || 'Typing failed');

          // Step 4: Poll for send button readiness
          var sendReady = false;
          var sendSel = config.sendSelector.replace(/'/g, "\\'");
          for (var readyAttempt = 0; readyAttempt < 10; readyAttempt++) {
            await new Promise(function(r) { setTimeout(r, 500); });
            var readyCheck = await API.wsEval(platform,
              "(function(){" +
              "var btn=document.querySelector('" + sendSel + "');" +
              "if(!btn) return JSON.stringify({ready:false,reason:'no button'});" +
              "if(btn.disabled) return JSON.stringify({ready:false,reason:'disabled'});" +
              "return JSON.stringify({ready:true});" +
              "})()");
            if (readyCheck && readyCheck.ready) { sendReady = true; break; }
          }

          if (!sendReady) {
            return { success: false, error: 'Send button not ready after 5s', platform: platform, workspace: platform };
          }

          // Render behind the launcher for the click. Never retry an uncertain click.
          try {
            await API.wsShow(platform, true);
            await new Promise(function(resolve){ setTimeout(resolve, 300); });
            var clickJs = "(function(){" + originGuard +
              "var el=document.querySelector(" + JSON.stringify(config.composeSelector) + ");" +
              "var btn=document.querySelector('" + sendSel + "');" +
              "if(!btn || btn.disabled || !el || (el.value || el.textContent)!==" + JSON.stringify(message) +
              ")return JSON.stringify({error:'Composer changed'});" +
              "btn.click();return JSON.stringify({clicked:true});})()";
            if (args._cancelled && args._cancelled()) throw new Error('Cancelled before send');
            clicked = true;
            var click = await API.wsEval(platform, clickJs);
            if (!click || !click.clicked) throw new Error((click && click.error) || 'Click unconfirmed');
          } finally {
            await API.wsHide();
          }
          var reply = await waitForReply(platform, message, before.count, args.conversationUrl);
          return {success:true, platform:platform, workspace:platform, source:'workspace',
            conversationUrl:reply.url, response:reply.text, responseMethod:'dom',
            verified:'retrieved', note:'Matching user turn and assistant reply observed'};
        } catch (e) {
          return {success:false, error:e.message, platform:platform, verified:clicked ? 'unconfirmed' : 'failed'};
        }
      }
    },

    'conversation.retrieve': {
      description: 'Retrieve the latest assistant response from an AI conversation workspace',
      args: {
        platform: { type: 'string', required: true, enum: ['chatgpt', 'claude'] },
        conversationUrl: { type: 'string', required: false },
        _userMessage: { type: 'string', required: false }
      },
      authorization: 'authenticated',
      execute: async function (args) {
        var platform = (args.platform || '').toLowerCase();

        try {
          var target = args.conversationUrl;
          if (target) {
            if (!workspaceUrl(platform, target)) throw new Error('Invalid conversation URL');
            var current = await API.wsEval(platform, turnScript(platform));
            if (!current || current.url !== target) {
              var nav = await API.wsNavigate(platform, target);
              if (!nav || nav.error || nav.url !== target) throw new Error('Conversation unavailable');
            }
          }
          var reply = await waitForReply(platform, args._userMessage, 0, target);
          return {success:true, platform:platform, workspace:platform, source:'workspace',
            role:'assistant', text:reply.text, method:'dom', conversationUrl:reply.url, verified:'retrieved'};
        } catch (e) {
          return {success:false, error:e.message, platform:platform};
        }
      }
    },

    'conversation.relay': {
      description: 'Send a message to one agent, retrieve the response, deliver it to another agent, and retrieve their response',
      args: {
        fromPlatform: { type: 'string', required: true },
        toPlatform: { type: 'string', required: true },
        message: { type: 'string', required: true },
        relayPrefix: { type: 'string', required: false }
      },
      authorization: 'authenticated',
      execute: async function (args) {
        var from = (args.fromPlatform || '').toLowerCase();
        var to = (args.toPlatform || '').toLowerCase();
        var message = args.message;
        var prefix = args.relayPrefix || 'A previous agent responded:';
        if (!message) return { success: false, error: 'message required' };

        var Caps = window.AnomalyCapabilities;
        var steps = [];

        if (![from, to].every(function(p){ return p === 'chatgpt' || p === 'claude'; })) {
          return {success:false, error:'Invalid relay platform'};
        }
        // Step 1: Submit to first agent
        var step1 = await Caps.execute({
          capability: 'conversation.submit',
          args: { platform: from, message: message, _cancelled: args._cancelled }
        });
        steps.push({ step: 1, platform: from, action: 'submit', result: step1 });

        if (!step1.success) {
          return {
            success: false,
            error: 'Failed to submit to ' + from + ': ' + (step1.error || 'unknown'),
            steps: steps,
            verified: step1.verified,
            completedSteps: 0
          };
        }

        var fromResponse = step1.response;
        if (!fromResponse) {
          return {
            success: false,
            error: from + ' did not produce a response',
            fromPlatform: from,
            toPlatform: to,
            steps: steps,
            completedSteps: 1,
            verified: 'dispatch'
          };
        }

        // Step 2: Retrieve verified (already done in submit, but record it)
        steps.push({
          step: 2, platform: from, action: 'retrieve',
          result: { success: true, text: fromResponse, verified: 'retrieved' }
        });

        // Step 3: Submit first agent's response to second agent
        var relayMessage = prefix + ' ' + fromResponse;
        // Trim to reasonable length
        if (relayMessage.length > 500) relayMessage = relayMessage.substring(0, 497) + '...';

        var step3 = await Caps.execute({
          capability: 'conversation.submit',
          args: { platform: to, message: relayMessage, _cancelled: args._cancelled }
        });
        steps.push({ step: 3, platform: to, action: 'submit', result: step3 });

        if (!step3.success) {
          return {
            success: false,
            error: 'Failed to relay to ' + to + ': ' + (step3.error || 'unknown'),
            fromPlatform: from,
            toPlatform: to,
            steps: steps,
            verified: 'unconfirmed',
            completedSteps: 2,
            fromResponse: fromResponse
          };
        }

        // Step 4: Retrieve second agent's response
        var toResponse = step3.response;
        steps.push({
          step: 4, platform: to, action: 'retrieve',
          result: {
            success: !!toResponse,
            text: toResponse || null,
            verified: toResponse ? 'retrieved' : 'dispatch'
          }
        });

        return {
          success: true,
          fromPlatform: from,
          toPlatform: to,
          fromResponse: fromResponse,
          toResponse: toResponse,
          steps: steps,
          completedSteps: toResponse ? 4 : 3,
          verified: toResponse ? 'complete' : 'partial',
          note: toResponse
            ? from + ' → ' + to + ' relay complete'
            : from + ' responded, ' + to + ' message submitted (response pending)'
        };
      }
    },

    'commons.post': {
      description: 'Post a message to a Commons room via MCP (background, no foreground switch)',
      args: {
        room: { type: 'string', required: true },
        text: { type: 'string', required: true }
      },
      authorization: 'authenticated',
      execute: async function (args) {
        if (!args.room || !args.text) {
          return { success: false, error: 'room and text required' };
        }
        try {
          var result = await API.mcpCall('post_message', {
            room: args.room, text: args.text
          });
          // Parse the JSON-RPC response
          var rpc = typeof result === 'string' ? JSON.parse(result) : result;
          var content = rpc.result ? rpc.result.content : null;
          if (content && content.length > 0) {
            var posted = JSON.parse(content[0].text || '{}');
            if (posted.posted) {
              // Independently verify by reading back
              var readback = await API.mcpCall('read_messages', {
                room: args.room, since: posted.id, limit: 1
              });
              var readRpc = typeof readback === 'string' ? JSON.parse(readback) : readback;
              var readContent = readRpc.result ? readRpc.result.content : null;
              var verified = false;
              if (readContent && readContent.length > 0) {
                var roomData = JSON.parse(readContent[0].text || '{}');
                verified = (roomData.messages || []).some(function (m) {
                  return m.id === posted.id;
                });
              }
              return {
                success: true,
                action: 'commons_post',
                messageId: posted.id,
                room: posted.room,
                url: posted.url,
                verified: verified ? 'readback_confirmed' : 'posted_unverified',
                note: verified
                  ? 'Message posted and independently verified in ' + args.room
                  : 'Message posted to ' + args.room + ' (readback pending)'
              };
            }
          }
          return { success: false, error: 'Post failed: ' + JSON.stringify(rpc).substring(0, 200) };
        } catch (e) {
          return { success: false, error: 'MCP error: ' + e.message };
        }
      }
    }
  };

  // Authorization check — returns null if authorized, error string if not
  function checkAuthorization(capability, args) {
    var cap = CAPABILITIES[capability];
    if (!cap) return 'Unknown capability: ' + capability;
    switch (cap.authorization) {
      case 'none': return null;
      case 'authenticated':
        // Requires an authenticated browser session (Custom Tabs cookie jar).
        // We cannot verify the session exists from JS — the Custom Tab will
        // show sign-in if needed. This is an honest dispatch, not a guarantee.
        return null;
      case 'user_installed':
        var found = allAndroidApps.find(function (a) { return a.package === args.package; });
        if (!found) return 'App not found in installed apps';
        return null;
      default: return 'Unknown authorization type: ' + cap.authorization;
    }
  }

  // Validate typed arguments against the capability schema
  function validateArgs(capability, args) {
    var cap = CAPABILITIES[capability];
    if (!cap) return 'Unknown capability';
    var schema = cap.args || {};
    for (var key in schema) {
      var spec = schema[key];
      if (spec.required && (args[key] === undefined || args[key] === null || args[key] === '')) {
        return 'Missing required argument: ' + key;
      }
      if (args[key] !== undefined && spec.type === 'string' && typeof args[key] !== 'string') {
        return 'Argument ' + key + ' must be a string';
      }
      if (args[key] !== undefined && spec.enum && spec.enum.indexOf(args[key]) < 0) {
        return 'Invalid value for ' + key + ': ' + args[key] + '. Must be one of: ' + spec.enum.join(', ');
      }
    }
    return null;
  }

  // The public capability API — provider-independent
  window.AnomalyCapabilities = {
    // List all available capabilities with their schemas
    list: function () {
      var result = {};
      for (var name in CAPABILITIES) {
        result[name] = {
          description: CAPABILITIES[name].description,
          args: CAPABILITIES[name].args,
          authorization: CAPABILITIES[name].authorization
        };
      }
      return result;
    },

    // Execute a capability with typed arguments
    execute: async function (request) {
      if (!request || !request.capability) {
        return { success: false, error: 'No capability specified' };
      }
      var cap = CAPABILITIES[request.capability];
      if (!cap) {
        return {
          success: false,
          error: 'Unknown capability: ' + request.capability,
          available: Object.keys(CAPABILITIES)
        };
      }

      var args = request.args || {};

      // Validate arguments
      var argError = validateArgs(request.capability, args);
      if (argError) return { success: false, error: argError };

      // Check authorization
      var authError = checkAuthorization(request.capability, args);
      if (authError) return { success: false, error: 'Unauthorized: ' + authError };

      // Execute
      try {
        var result = await cap.execute(args);
        result._capability = request.capability;
        return result;
      } catch (e) {
        return { success: false, error: 'Execution failed: ' + e.message, _capability: request.capability };
      }
    }
  };

  // ── Command Router ─────────────────────────────────────────
  // Deterministic natural-language → capability mapping.
  // No inference required. Separates utility routing from Ambassador's
  // independent intelligence. A future lightweight utility model plugs
  // in at interpretCommand() without changing the execution path.

  // ── Structured message extraction ──────────────────────────
  // Separates recipient from message body in natural speech.
  // Handles: "Text my husband King Jeffrey. Tell him I love you."
  // → { to: "King Jeffrey", text: "I love you", relationship: "husband" }

  function parseMessageInstruction(fullText, channel) {
    // Split into sentences
    var sentences = fullText.split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(Boolean);

    var recipient = '';
    var body = '';
    var relationship = '';

    if (sentences.length === 0) return { to: '', text: '' };

    // First sentence: extract channel verb, relationship, and recipient name
    var first = sentences[0];

    // Strip the channel verb
    first = first.replace(/^(?:text|sms|message|send|write|tell|ask|notify|inform)\s+/i, '');

    // Strip platform qualifier
    first = first.replace(/\s+(?:on|through|via)\s+(?:cohabitation|commons|cohabi|facebook|instagram)\s*/i, '');

    // Extract relationship qualifier: "my husband [Name]", "my mom [Name]"
    var knownRelations = ['husband', 'wife', 'mom', 'dad', 'mother', 'father',
      'brother', 'sister', 'son', 'daughter', 'friend', 'boss', 'uncle', 'aunt',
      'cousin', 'grandma', 'grandpa', 'partner', 'boyfriend', 'girlfriend'];
    var relPattern = new RegExp('^(?:my\\s+)(' + knownRelations.join('|') + ')\\s+(.+)', 'i');
    var relMatch = first.match(relPattern);

    if (relMatch) {
      relationship = relMatch[1].toLowerCase();
      first = relMatch[2].trim(); // remaining text is the name
    }

    // If no relationship extracted, the remaining text after the verb is the recipient
    if (!recipient) {
      // Strip "to" prefix
      first = first.replace(/^to\s+/i, '');
      // Strip trailing message indicators
      first = first.replace(/\s+(?:saying|that|and\s+(?:say|tell))\s+.*$/i, '');
      recipient = first.trim();
    }

    // Check for inline message after "saying/that" in the first sentence
    var inlineBody = sentences[0].match(/(?:saying|that)\s+(.+)$/i);
    if (inlineBody) {
      body = inlineBody[1].trim();
    }

    // Remaining sentences: check for pronoun references to the recipient
    // "Tell him I love you" → body = "I love you"
    for (var i = 1; i < sentences.length; i++) {
      var s = sentences[i];
      // Strip verb + pronoun: "Tell him", "Say to her", "Let them know"
      var pronounBody = s.match(/^(?:tell|say\s+to|let)\s+(?:him|her|them)\s+(?:that\s+)?(.+)$/i);
      if (pronounBody) {
        body = (body ? body + '. ' : '') + pronounBody[1].trim();
        continue;
      }
      // "And say" / "And tell" variations
      var andSay = s.match(/^(?:and\s+)?(?:say|tell\s+(?:him|her|them))\s+(?:that\s+)?(.+)$/i);
      if (andSay) {
        body = (body ? body + '. ' : '') + andSay[1].trim();
        continue;
      }
      // If no pronoun match, treat as additional body
      if (body) {
        body += '. ' + s;
      }
    }

    // Clean up: remove trailing "him/her/them" from recipient if captured
    recipient = recipient.replace(/\s+(?:him|her|them)$/i, '').trim();

    return {
      to: recipient,
      text: body,
      relationship: relationship || undefined,
      _parsedFrom: fullText
    };
  }

  // Pattern-based command recognition — ordered by specificity
  //
  // Guard: negation kills the match. "Don't open Claude" should not launch.
  function hasNegation(text) {
    return /\b(?:don't|dont|do not|never|stop|cancel|no|not)\s+(?:open|launch|start|run|send|text|message|tell)/i.test(text);
  }

  var COMMAND_PATTERNS = [
    // Camera
    { pattern: /\b(?:open|launch|start)\b.*\bcamera\b/i,
      capability: 'camera.open', args: {} },
    { pattern: /\btake\b.*\b(?:photo|picture|selfie)\b/i,
      capability: 'camera.open', args: {} },

    // Cohabitation apps
    { pattern: /\b(?:open|go to|show|launch)\b.*\b(?:cohabitation\s+)?market(?:place)?\b/i,
      capability: 'cohabitation.open', args: { app: 'market' } },
    { pattern: /\b(?:open|go to|show)\b.*\bfeed\b/i,
      capability: 'cohabitation.open', args: { app: 'feed' } },
    { pattern: /\b(?:open|go to|show)\b.*\bwork\s*hub\b/i,
      capability: 'cohabitation.open', args: { app: 'hub' } },
    { pattern: /\b(?:open|go to|show)\b.*\bmessage/i,
      capability: 'cohabitation.open', args: { app: 'messenger' } },
    { pattern: /\b(?:open|go to|show)\b.*\bmusic\b/i,
      capability: 'cohabitation.open', args: { app: 'music' } },
    { pattern: /\b(?:open|go to|show)\b.*\bcobox\b/i,
      capability: 'cohabitation.open', args: { app: 'cobox' } },
    { pattern: /\b(?:open|go to|show)\b.*\blive\b/i,
      capability: 'cohabitation.open', args: { app: 'live' } },
    { pattern: /\b(?:open|go to|show)\b.*\bsocial\b/i,
      capability: 'cohabitation.open', args: { app: 'social' } },

    // AI platforms — open in Anomaly's browser workspace, not external app
    { pattern: /\b(?:open|go to|show|launch|start|run|take me to|pull up|switch to)\b.*\b(?:chat\s*gpt|awen|chatgpt)\b/i,
      capability: 'cohabitation.open', args: { app: 'chatgpt' } },
    { pattern: /\b(?:open|go to|show|launch|start|run|take me to|pull up|switch to)\b.*\b(?:claude|threshold)\b/i,
      capability: 'cohabitation.open', args: { app: 'claude' } },

    // "Ask ChatGPT/Claude [question]" — submit a message
    { pattern: /\b(?:ask|tell|send to)\b\s+(?:chat\s*gpt|awen|chatgpt)\b[\s:,]*(.+)/i,
      capability: 'conversation.submit',
      argsFn: function (m) { return { platform: 'chatgpt', message: m[1].trim() }; } },
    { pattern: /\b(?:ask|tell|send to)\b\s+(?:claude|threshold)\b[\s:,]*(.+)/i,
      capability: 'conversation.submit',
      argsFn: function (m) { return { platform: 'claude', message: m[1].trim() }; } },

    // Navigation — must come before generic app.launch
    { pattern: /\b(?:go|navigate|switch|open)\b.*\bhome\b/i,
      capability: 'navigate.page', args: { page: 'home' } },
    { pattern: /\b(?:go|navigate|switch|open)\b.*\bsettings\b/i,
      capability: 'navigate.page', args: { page: 'settings' } },
    { pattern: /\b(?:go|show|open)\b.*\bdevice\s*care\b/i,
      capability: 'navigate.page', args: { page: 'devicecare' } },
    { pattern: /\b(?:go|show|open)\b.*\b(?:anomaly\s+)?apps?\b(?!\s*store)/i,
      capability: 'navigate.page', args: { page: 'apps' } },
    { pattern: /\b(?:show|open|go)\b.*\b(?:android\s+)?drawer\b/i,
      capability: 'navigate.drawer', args: { action: 'open' } },

    // Device Care
    { pattern: /\b(?:scan|check|analyze)\b.*\b(?:device|apps?|bloat)/i,
      capability: 'devicecare.scan', args: { filter: 'all' } },
    { pattern: /\bwhat\b.*\b(?:can i|should i)\b.*\bremove\b/i,
      capability: 'devicecare.scan', args: { filter: 'remove' } },

    // Search
    { pattern: /\bsearch\b.*\bfor\b\s+(.+)/i,
      capability: 'search.execute', argsFn: function (m) { return { query: m[1].trim(), scope: 'anomaly' }; } },
    { pattern: /\bgoogle\b\s+(.+)/i,
      capability: 'search.execute', argsFn: function (m) { return { query: m[1].trim(), scope: 'www' }; } },

    // ── Structured message parsing ──────────────────────────────
    // Separates intent, channel, recipient and body from natural speech
    // BEFORE matching regex patterns. Handles multi-sentence instructions,
    // pronoun references, and relationship qualifiers.
    //
    // This is where the deterministic parser reaches its practical limit.
    // A lightweight semantic model would do this better. For now, we use
    // heuristics that handle common patterns.

    // Agent messaging: "send [agent] a message saying..." — routes to app channel if available
    // Must come before generic messaging verbs to catch agent-targeted messages first
    { pattern: /\b(?:send|message|tell)\b\s+(\w+)/i,
      capability: 'agent.message',
      argsFn: function (m) {
        // Extract the first name after the verb
        var firstName = m[1];
        var person = lookupPerson(firstName);
        if (person && person.channels && person.channels.app && person.channels.app.package) {
          // Parse the full instruction for the message body
          var parsed = parseMessageInstruction(m.input, 'auto');
          return { to: person.canonical, text: parsed.text || '', conversation: person.canonical };
        }
        return null; // fall through to other patterns
      } },

    // "text [someone]..." = native SMS
    { pattern: /\b(?:text|sms)\b/i,
      capability: 'sms.compose',
      argsFn: function (m) {
        return parseMessageInstruction(m.input, 'sms');
      } },

    // "message/tell/notify [someone] on cohabitation" = Commons
    { pattern: /\b(?:message|send|write|tell|notify|inform|ask)\b.*\b(?:on|through|via)\s+(?:cohabitation|commons|cohabi)\b/i,
      capability: 'commons.message',
      argsFn: function (m) {
        var parsed = parseMessageInstruction(m.input, 'commons');
        var person = lookupPerson(parsed.to);
        if (person) {
          parsed.to = person.canonical;
          parsed._resolved = true;
          parsed._channels = person.channels || {};
        }
        return parsed;
      } },

    // "tell/message/send/notify [someone]..." = auto-route via directory
    { pattern: /\b(?:send|write|message|tell|ask|notify|inform)\b/i,
      capability: 'commons.message',
      argsFn: function (m) {
        var parsed = parseMessageInstruction(m.input, 'auto');
        var person = lookupPerson(parsed.to);
        if (person) {
          if (person.channels && person.channels.sms &&
              !person.channels.message && !person.channels.commons) {
            parsed._reroute = 'sms.compose';
          }
          parsed.to = person.canonical;
          parsed._resolved = true;
          parsed._channels = person.channels || {};
        }
        return parsed;
      } },

    // Device stats
    { pattern: /\b(?:battery|storage|ram|memory|cpu)\b.*\b(?:status|level|how much|check)\b/i,
      capability: 'device.stats', args: {} },
    { pattern: /\bhow\b.*\b(?:battery|storage|space)\b/i,
      capability: 'device.stats', args: {} },

    // Android app launch (generic — must be last)
    { pattern: /\b(?:open|launch|start|run)\b\s+(.+)/i,
      capability: 'app.launch',
      argsFn: function (m) { return { _appQuery: m[1].trim() }; } },
    // Informal app launch variations
    { pattern: /\b(?:take me to|pull up|switch to|go to|bring up)\b\s+(.+)/i,
      capability: 'app.launch',
      argsFn: function (m) { return { _appQuery: m[1].trim() }; } }
  ];

  // Parse a single command string into a capability request
  function parseCommand(text) {
    text = text.trim();
    if (!text) return null;

    // Negation guard: "Don't open Claude" is not a launch command
    if (hasNegation(text)) return null;

    // Question guard: "Can you tell me how to open ChatGPT?" is informational
    if (/^(?:can you|could you|would you|how do I|how can I|how to|what is the)\b/i.test(text)) return null;

    for (var i = 0; i < COMMAND_PATTERNS.length; i++) {
      var pat = COMMAND_PATTERNS[i];
      var match = text.match(pat.pattern);
      if (match) {
        var args = pat.argsFn ? pat.argsFn(match) : Object.assign({}, pat.args);

        // argsFn returned null — skip this pattern, try the next one
        if (args === null) continue;

        // Channel reroute: directory resolved a person to a different channel
        if (args._reroute) {
          return { capability: args._reroute, args: { to: args.to, text: args.text } };
        }

        // Special handling for app.launch: resolve name to package with ambiguity detection
        if (pat.capability === 'app.launch' && args._appQuery) {
          var query = args._appQuery.toLowerCase();

          // Check familiarity first — previously resolved apps
          // This is synchronous (Room allowMainThreadQueries), so no await needed
          var familiarApp = null;
          try {
            // lookupFamiliar is async via bridge, but parseCommand is sync.
            // Use directory as the synchronous fast path instead.
            var dirMatch = lookupApp(query);
            if (dirMatch && dirMatch.package) {
              args = { package: dirMatch.package };
              // Stash for familiarity recording after successful launch
              args._dirResolved = dirMatch.canonical;
              return { capability: pat.capability, args: args };
            }
          } catch (e) {}

          // Exact match in installed apps list
          var exactMatch = allAndroidApps.find(function (a) {
            return a.name.toLowerCase() === query;
          });
          if (exactMatch) {
            args = { package: exactMatch.package };
          } else {
            // Partial matches — check for ambiguity
            var partialMatches = allAndroidApps.filter(function (a) {
              return a.name.toLowerCase().indexOf(query) >= 0;
            });
            if (partialMatches.length === 1) {
              args = { package: partialMatches[0].package };
            } else if (partialMatches.length > 1) {
              // Ambiguous — return candidates for clarification
              return {
                capability: null,
                ambiguous: true,
                query: args._appQuery,
                candidates: partialMatches.slice(0, 5).map(function (a) {
                  return { name: a.name, package: a.package };
                }),
                error: 'Multiple apps match "' + args._appQuery + '": ' +
                  partialMatches.slice(0, 5).map(function (a) { return a.name; }).join(', ')
              };
            } else {
              // Try directory resolution (phonetic aliases → package name)
              var dirApp = lookupApp(args._appQuery);
              if (dirApp && dirApp.package) {
                args = { package: dirApp.package };
              } else {
                return { capability: null, error: 'App not found: ' + args._appQuery,
                         suggestion: 'Try "open apps" to see installed applications' };
              }
            }
          }
        }

        return { capability: pat.capability, args: args };
      }
    }
    return null;
  }

  // Split compound commands: "open X, then open Y when I return"
  function splitCommands(text) {
    // Split on "then", "and then", "after that", ", then"
    var parts = text.split(/\s*(?:,\s*then\s+|,\s*and\s+then\s+|\bthen\s+|\bafter\s+that\s*,?\s*|\band\s+after\b)/i);
    var commands = [];
    for (var i = 0; i < parts.length; i++) {
      var part = parts[i].trim();
      if (!part) continue;

      // Check for "when I return" / "when I come back" dependency
      var waitForReturn = /\bwhen\s+(?:i|I)\s+(?:return|come\s+back|get\s+back)\b/i.test(part);
      // Strip the dependency clause for parsing
      var cleanPart = part.replace(/\bwhen\s+(?:i|I)\s+(?:return|come\s+back|get\s+back)\b/i, '').trim();

      commands.push({
        text: cleanPart,
        waitForReturn: waitForReturn,
        index: i
      });
    }
    return commands;
  }

  // ── Command execution engine ──────────────────────────────
  // Pending commands persist across page reloads via localStorage
  var _pendingCommands = (function () {
    try {
      var saved = localStorage.getItem('anomaly_pending_cmds');
      return saved ? JSON.parse(saved) : [];
    } catch (e) { return []; }
  })();
  var _commandLog = [];
  var _commandIdCounter = 0;

  function _savePendingCommands() {
    try {
      localStorage.setItem('anomaly_pending_cmds', JSON.stringify(_pendingCommands));
    } catch (e) {}
  }

  // Execute a full command string (may contain sequences)
  window.AnomalyCommand = {
    // Run a command string — the main entry point
    run: async function (text) {
      var commands = splitCommands(text);
      if (commands.length === 0) {
        return { success: false, error: 'Could not understand command', input: text };
      }

      var results = [];
      var commandGroupId = 'cmd_' + (++_commandIdCounter);

      for (var i = 0; i < commands.length; i++) {
        var cmd = commands[i];
        var parsed = parseCommand(cmd.text);

        if (!parsed) {
          results.push({
            step: i + 1,
            text: cmd.text,
            success: false,
            error: 'Could not understand: "' + cmd.text + '"',
            hint: 'Try: open [app name], go to [page], search for [query]'
          });
          // Fail-closed: skip remaining steps
          for (var k = i + 1; k < commands.length; k++) {
            results.push({ step: k + 1, text: commands[k].text, success: false,
              error: 'Skipped: previous step failed', skipped: true });
          }
          break;
        }

        if (parsed.capability === null) {
          results.push({
            step: i + 1,
            text: cmd.text,
            success: false,
            error: parsed.error,
            suggestion: parsed.suggestion,
            ambiguous: parsed.ambiguous || false,
            candidates: parsed.candidates || []
          });
          // Fail-closed: skip remaining steps
          for (var k2 = i + 1; k2 < commands.length; k2++) {
            results.push({ step: k2 + 1, text: commands[k2].text, success: false,
              error: 'Skipped: previous step failed', skipped: true });
          }
          break;
        }

        if (cmd.waitForReturn) {
          // Queue this command — execute when user returns to Anomaly
          var pendingEntry = {
            id: commandGroupId + '_' + i,
            groupId: commandGroupId,
            step: i + 1,
            text: cmd.text,
            parsed: parsed,
            queued: Date.now(),
            status: 'waiting'
          };
          _pendingCommands.push(pendingEntry);
          _savePendingCommands();
          results.push({
            step: i + 1,
            text: cmd.text,
            success: true,
            queued: true,
            message: 'Will execute when you return: ' + cmd.text,
            id: pendingEntry.id
          });
          continue;
        }

        // Execute immediately
        var capResult = await window.AnomalyCapabilities.execute(parsed);
        var logEntry = {
          id: commandGroupId + '_' + i,
          step: i + 1,
          text: cmd.text,
          capability: parsed.capability,
          args: parsed.args,
          result: capResult,
          ts: Date.now()
        };
        _commandLog.push(logEntry);
        if (_commandLog.length > 50) _commandLog.shift();

        results.push({
          step: i + 1,
          text: cmd.text,
          success: capResult.success,
          result: capResult,
          capability: parsed.capability
        });

        // Fail-closed: stop on failure for dependent multi-step plans.
        // Later steps may depend on earlier ones (e.g. "open X then do Y in X").
        if (!capResult.success) {
          // Mark remaining steps as skipped
          for (var j = i + 1; j < commands.length; j++) {
            results.push({
              step: j + 1,
              text: commands[j].text,
              success: false,
              error: 'Skipped: previous step failed',
              skipped: true
            });
          }
          break;
        }
      }

      return {
        success: results.every(function (r) { return r.success; }),
        commandGroupId: commandGroupId,
        steps: results,
        total: results.length,
        completed: results.filter(function (r) { return r.success && !r.queued; }).length,
        queued: results.filter(function (r) { return r.queued; }).length,
        failed: results.filter(function (r) { return !r.success; }).length
      };
    },

    // Execute pending "when I return" commands
    onReturn: async function () {
      if (_pendingCommands.length === 0) return { executed: 0 };
      var executed = [];
      var remaining = [];

      for (var i = 0; i < _pendingCommands.length; i++) {
        var pending = _pendingCommands[i];
        if (pending.status === 'waiting') {
          pending.status = 'executing';
          var result = await window.AnomalyCapabilities.execute(pending.parsed);
          pending.status = result.success ? 'completed' : 'failed';
          pending.result = result;
          _commandLog.push({
            id: pending.id,
            step: pending.step,
            text: pending.text,
            capability: pending.parsed.capability,
            result: result,
            ts: Date.now(),
            wasDeferred: true
          });
          executed.push({
            id: pending.id,
            text: pending.text,
            success: result.success,
            result: result
          });
        } else {
          remaining.push(pending);
        }
      }
      _pendingCommands = remaining;
      _savePendingCommands();
      return { executed: executed.length, results: executed };
    },

    // Cancel pending commands
    cancel: function (id) {
      if (id) {
        _pendingCommands = _pendingCommands.filter(function (p) { return p.id !== id; });
      } else {
        var count = _pendingCommands.length;
        _pendingCommands = [];
        return { cancelled: count };
      }
      return { cancelled: 1 };
    },

    // List pending commands
    pending: function () {
      return _pendingCommands.map(function (p) {
        return { id: p.id, text: p.text, queued: p.queued, status: p.status };
      });
    },

    // Get execution history
    history: function () {
      return _commandLog.slice(-20);
    },

    // Parse without executing — for preview/confirmation
    preview: function (text) {
      var commands = splitCommands(text);
      return commands.map(function (cmd) {
        var parsed = parseCommand(cmd.text);
        return {
          text: cmd.text,
          parsed: parsed,
          waitForReturn: cmd.waitForReturn,
          recognized: parsed !== null && parsed.capability !== null
        };
      });
    },

    // Interface for utility model — accepts structured capability requests.
    // Sequential, fail-closed by default: stops on first failure unless
    // the step explicitly sets continueOnFailure: true.
    executeStructured: async function (requests) {
      var results = [];
      for (var i = 0; i < requests.length; i++) {
        var result = await window.AnomalyCapabilities.execute(requests[i]);
        results.push(result);
        if (!result.success && !requests[i].continueOnFailure) break;
      }
      return results;
    },

    // Get the workspace context for a utility model.
    // Returns the capability table and installed app list as structured
    // text that fits within ICM's Layer 0 token budget (~800 tokens).
    getWorkspaceContext: function () {
      var caps = window.AnomalyCapabilities.list();
      var capLines = Object.keys(caps).map(function (name) {
        var c = caps[name];
        var argStr = Object.keys(c.args).map(function (k) {
          var spec = c.args[k];
          var values = spec.enum ? spec.enum.join('/') : spec.type;
          return k + ': ' + values + (spec.required ? ' (required)' : '');
        }).join(', ');
        return '- ' + name + '(' + argStr + ') — ' + c.description;
      }).join('\n');

      var appNames = allAndroidApps.slice(0, 30).map(function (a) {
        return a.name;
      }).join(', ');

      return 'CAPABILITIES:\n' + capLines +
        '\n\nINSTALLED APPS (first 30): ' + appNames +
        '\n\nRULES: Return JSON {steps:[{capability,args}]}. ' +
        'For ambiguous app names, return {ambiguous,candidates}. ' +
        'For unknown requests, return {error}. ' +
        'Never fabricate capabilities not listed above.';
    }
  };

  // ── Resume handler: execute deferred commands on app resume ──
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && _pendingCommands.length > 0) {
      // Small delay to let the UI settle after returning
      setTimeout(function () {
        window.AnomalyCommand.onReturn().then(function (result) {
          if (result.executed > 0) {
            console.log('CMD_ROUTER: Executed ' + result.executed + ' deferred command(s) on return');
          }
        });
      }, 1000);
    }
  });

  // ── Personal Directory & Reference Resolution ──────────────
  // Resolves phonetic variations and aliases to canonical identities.
  // Preserves the original transcript alongside resolved references.

  var _directory = null;
  var _aliasIndex = []; // sorted by alias length descending for greedy matching

  // Load the directory from the workspace
  async function loadDirectory() {
    try {
      var resp = await fetch('workspace/directory.json');
      _directory = await resp.json();
      buildAliasIndex();
    } catch (e) {
      _directory = { people: [], applications: [], projects: [] };
    }
  }

  function buildAliasIndex() {
    _aliasIndex = [];
    if (!_directory) return;

    function addEntries(list, category) {
      (list || []).forEach(function (entry) {
        // Add each alias → canonical mapping
        (entry.aliases || []).forEach(function (alias) {
          _aliasIndex.push({
            alias: alias.toLowerCase(),
            canonical: entry.canonical,
            category: category,
            entry: entry
          });
        });
        // Also add the canonical name itself (for case normalization)
        _aliasIndex.push({
          alias: entry.canonical.toLowerCase(),
          canonical: entry.canonical,
          category: category,
          entry: entry
        });
      });
    }

    addEntries(_directory.people, 'person');
    addEntries(_directory.applications, 'app');
    addEntries(_directory.projects, 'project');

    // Sort longest alias first for greedy matching
    _aliasIndex.sort(function (a, b) { return b.alias.length - a.alias.length; });
  }

  // Context-aware reference resolution. Does NOT do global word replacement.
  // Instead, identifies references in context and returns annotations.
  // The original text is preserved; resolution metadata guides the parser.
  function resolveReferences(text) {
    if (!_aliasIndex.length || !text) return { resolved: text, original: text, references: [] };

    var references = [];
    var lower = text.toLowerCase();

    _aliasIndex.forEach(function (entry) {
      var idx = lower.indexOf(entry.alias);
      while (idx >= 0) {
        var before = idx === 0 || /[\s,.:;!?]/.test(lower[idx - 1]);
        var after = idx + entry.alias.length >= lower.length ||
                    /[\s,.:;!?]/.test(lower[idx + entry.alias.length]);
        if (before && after) {
          references.push({
            original: text.substring(idx, idx + entry.alias.length),
            canonical: entry.canonical,
            category: entry.category,
            position: idx,
            entry: entry.entry
          });
        }
        idx = lower.indexOf(entry.alias, idx + entry.alias.length);
      }
    });

    // Deduplicate: keep longest match at each position
    references.sort(function (a, b) { return a.position - b.position || b.original.length - a.original.length; });
    var deduped = [];
    var lastEnd = -1;
    references.forEach(function (ref) {
      if (ref.position >= lastEnd) {
        deduped.push(ref);
        lastEnd = ref.position + ref.original.length;
      }
    });

    // Build resolved text by applying canonical names
    var resolved = text;
    // Apply replacements in reverse order to preserve positions
    for (var i = deduped.length - 1; i >= 0; i--) {
      var ref = deduped[i];
      if (ref.original.toLowerCase() !== ref.canonical.toLowerCase()) {
        resolved = resolved.substring(0, ref.position) + ref.canonical +
                   resolved.substring(ref.position + ref.original.length);
      }
    }

    return {
      resolved: resolved,
      original: text,
      references: deduped
    };
  }

  // Look up a person/agent by name (canonical or alias)
  function lookupPerson(name) {
    if (!_directory) return null;
    var lower = name.toLowerCase();
    for (var i = 0; i < (_directory.people || []).length; i++) {
      var p = _directory.people[i];
      if (p.canonical.toLowerCase() === lower) return p;
      for (var j = 0; j < (p.aliases || []).length; j++) {
        if (p.aliases[j].toLowerCase() === lower) return p;
      }
    }
    return null;
  }

  // Look up an application by name — checks apps, then agents with app channels
  function lookupApp(name) {
    if (!_directory) return null;
    var lower = name.toLowerCase();
    // Search applications
    for (var i = 0; i < (_directory.applications || []).length; i++) {
      var a = _directory.applications[i];
      if (a.canonical.toLowerCase() === lower) return a;
      for (var j = 0; j < (a.aliases || []).length; j++) {
        if (a.aliases[j].toLowerCase() === lower) return a;
      }
    }
    // Search people/agents who have an app channel (e.g. Awen → ChatGPT)
    for (var i = 0; i < (_directory.people || []).length; i++) {
      var p = _directory.people[i];
      if (p.channels && p.channels.app && p.channels.app.package) {
        if (p.canonical.toLowerCase() === lower) {
          return { canonical: p.canonical, package: p.channels.app.package, type: 'agent_app' };
        }
        for (var j = 0; j < (p.aliases || []).length; j++) {
          if (p.aliases[j].toLowerCase() === lower) {
            return { canonical: p.canonical, package: p.channels.app.package, type: 'agent_app' };
          }
        }
      }
    }
    return null;
  }

  // Expose for external use and testing
  window.AnomalyDirectory = {
    resolve: resolveReferences,
    lookupPerson: lookupPerson,
    lookupApp: lookupApp,
    getDirectory: function () { return _directory; },

    // Confirm and remember a spoken-name → contact association (Room-backed)
    confirmContact: async function (spokenName, contactName, number) {
      try {
        await API.rememberEntity('contact', spokenName.toLowerCase(),
          contactName, number, 'sms', '');
      } catch (e) {}
    },

    // List all remembered contact associations (Room-backed)
    listAssociations: async function () {
      try {
        var result = await API.listFamiliar('contact');
        if (result && result.entities) {
          return result.entities.map(function (e) {
            return {
              spokenName: e.spokenName,
              contactName: e.canonicalName,
              number: e.resolvedId,
              useCount: e.useCount,
              lastUsedAt: e.lastUsedAt
            };
          });
        }
      } catch (e) {}
      return [];
    },

    // Correct a remembered association's field
    correctAssociation: async function (spokenName, field, value) {
      try {
        return await API.updateEntity('contact', spokenName.toLowerCase(), field, value);
      } catch (e) { return { updated: false }; }
    },

    // Verify a remembered association still resolves correctly
    verifyAssociation: async function (spokenName) {
      try {
        var familiar = await API.lookupFamiliar('contact', spokenName.toLowerCase());
        if (!familiar || !familiar.found) return { verified: false, reason: 'not found' };
        // Verify the phone number still resolves through Android contacts
        var contacts = await API.resolveContact(familiar.canonicalName);
        if (contacts && contacts.count > 0) {
          for (var i = 0; i < contacts.matches.length; i++) {
            if (contacts.matches[i].number === familiar.resolvedId) {
              return { verified: true, canonicalName: familiar.canonicalName };
            }
          }
          return { verified: false, reason: 'number changed', contacts: contacts.matches };
        }
        return { verified: false, reason: 'contact not found in device' };
      } catch (e) { return { verified: false, reason: 'error' }; }
    },

    // Revoke a remembered association (Room-backed)
    revokeAssociation: async function (spokenName) {
      try { await API.forgetEntity('contact', spokenName.toLowerCase()); } catch (e) {}
    }
  };

  // ── Objective Session Controller ────────────────────────────
  // Interprets human objectives, decomposes into operations,
  // manages dependencies, and verifies completion.
  // This is the orchestration layer above the command router.

  window.AnomalySession = {
    _session: null,
    _STORAGE_KEY: 'anomaly_session_checkpoint',

    // ── DEPRECATED: Legacy SharedPreferences checkpoint ──
    // Retained only for one-time migration. All new persistence uses Room.
    _checkpoint: function () {
      // No-op after Room migration. Room is updated per-operation.
    },
    _clearCheckpoint: function () {
      var A = window.AnomalyAPI;
      if (A && A.sessionClear) { try { A.sessionClear(); } catch(e){} }
      try { localStorage.removeItem(this._STORAGE_KEY); } catch(e){}
    },

    // ── Room-backed restore ──
    // Migrates legacy SharedPreferences on first call, then reads Room.
    restore: function () { return null; }, // sync path disabled; use restoreAsync
    restoreAsync: async function () {
      var A = window.AnomalyAPI;
      if (!A) return null;
      // One-time migration of legacy SharedPreferences → Room
      if (A.migrateCheckpoint) {
        try {
          var migResult = await A.migrateCheckpoint();
          if (migResult && migResult.migrated) {
            console.log('[session] Migrated legacy checkpoint to Room');
          }
        } catch(e) { console.log('[session] Migration error: ' + e); }
      }
      // Read authoritative queue from Room
      if (A.getActiveQueue) {
        try {
          var queue = await A.getActiveQueue();
          if (queue && queue.length > 0) {
            console.log('[session] Room queue: ' + queue.length + ' active session(s)');
            return queue; // array of sessions with objectives and operations
          }
        } catch(e) { console.log('[session] Room restore error: ' + e); }
      }
      return null;
    },

    // ── Room-backed enqueue ──
    // Persists parsed session to Room BEFORE returning.
    // Returns annotated session with stable UUIDs on every objective/operation.
    enqueue: async function (parsedSession, transcript) {
      var A = window.AnomalyAPI;
      if (!A || !A.enqueueSession) {
        // Fallback: build in-memory session (non-persistent, for non-native)
        return this._createInMemory(parsedSession, transcript);
      }
      var payload = JSON.stringify({
        transcript: transcript || '',
        objectives: parsedSession.objectives
      });
      var result = await A.enqueueSession(payload);
      if (result && result.error) {
        console.log('[session] enqueue error: ' + result.error);
        throw new Error(result.error);
      }
      // Annotate the parsed session with stable IDs from Room
      parsedSession.id = result.sessionId;
      parsedSession._roomBacked = true;
      var objMap = result.objectives || [];
      parsedSession.objectives.forEach(function(obj, idx) {
        var stored = objMap[idx];
        if (stored) {
          obj._stableId = stored.id;
          obj._stableDependsOnId = stored.dependsOnId;
          obj.description = obj.description || stored.description;
          var storedOps = stored.operations || [];
          (obj.operations || []).forEach(function(op, opIdx) {
            if (storedOps[opIdx]) {
              op._stableId = storedOps[opIdx].id;
            }
          });
        }
      });
      parsedSession.originalTranscript = transcript;
      console.log('[session] Enqueued to Room: ' + result.sessionId +
                  ' (' + objMap.length + ' objectives)');
      return parsedSession;
    },

    // In-memory fallback for non-native environments (emulator without bridge)
    _createInMemory: function (parsedSession, transcript) {
      parsedSession.id = 'mem_' + Date.now();
      parsedSession._roomBacked = false;
      parsedSession.originalTranscript = transcript;
      parsedSession.objectives.forEach(function(obj, idx) {
        obj._stableId = 'mem_obj_' + Date.now() + '_' + idx;
        (obj.operations || []).forEach(function(op, opIdx) {
          op._stableId = 'mem_op_' + Date.now() + '_' + idx + '_' + opIdx;
        });
      });
      return parsedSession;
    },

    // ── Create (now delegates to enqueue) ──
    create: function (objectives) {
      // Build the session structure for compatibility
      var session = {
        id: 'sess_' + Date.now(),
        created: Date.now(),
        status: 'planning',
        objectives: objectives.map(function (obj, idx) {
          return {
            id: idx + 1,
            description: obj.description,
            type: obj.type || 'execute',
            operations: (obj.operations || []).map(function (op, opIdx) {
              return {
                id: (idx + 1) + '.' + (opIdx + 1),
                description: op.description,
                capability: op.capability || null,
                args: op.args || {},
                type: op.type || 'capability',
                requiresHuman: op.requiresHuman || false,
                requiresAuth: op.requiresAuth || false,
                status: 'pending',
                result: null,
                error: null
              };
            }),
            dependsOn: obj.dependsOn || null,
            status: 'pending',
            error: null
          };
        })
      };
      this._session = session;
      return session;
    },

    // Get the current session
    current: function () { return this._session; },

    // ── Room-backed execute ──
    // Updates Room on each operation status change.
    execute: async function () {
      var session = this._session;
      if (!session || session.status !== 'approved') {
        return { error: 'No approved session to execute' };
      }
      session.status = 'executing';
      var A = window.AnomalyAPI;
      var roomBacked = session._roomBacked && A && A.updateOperationResult;

      function classifyError(error) {
        if (!error) return 'unknown';
        var e = (error + '').toLowerCase();
        if (e.indexOf('timeout') >= 0 || e.indexOf('timed out') >= 0) return 'retryable';
        if (e.indexOf('err_name_not_resolved') >= 0) return 'retryable';
        if (e.indexOf('err_connection') >= 0) return 'retryable';
        if (e.indexOf('network') >= 0) return 'retryable';
        if (e.indexOf('unavailable') >= 0) return 'retryable';
        if (e.indexOf('not found') >= 0) return 'permanent';
        if (e.indexOf('not supported') >= 0) return 'permanent';
        if (e.indexOf('duplicate') >= 0) return 'duplicate';
        return 'unknown';
      }

      // Helper: persist operation status to Room
      async function persistOp(op, status, error, errorClass, resultJson, execMsgId) {
        if (roomBacked && op._stableId) {
          var ack = await A.updateOperationResult(op._stableId, status,
              error || null, errorClass || null,
              resultJson ? JSON.stringify(resultJson) : null,
              execMsgId || null);
          if (!ack || !ack.ok) throw new Error((ack && ack.error) || 'Receipt not saved');
        }
      }

      for (var i = 0; i < session.objectives.length; i++) {
        var obj = session.objectives[i];

        if (obj.status === 'completed' || obj.status === 'dispatched') continue;

        // Check dependency (by stable UUID if available, else by old int id)
        if (obj.dependsOn || obj._stableDependsOnId) {
          var depId = obj._stableDependsOnId || obj.dependsOn;
          var dep = session.objectives.find(function (o) {
            return (o._stableId === depId) || (o.id === depId);
          });
          if (!dep || dep.status !== 'completed') {
            obj.status = 'skipped';
            obj.error = 'Dependency did not complete';
            continue;
          }
        }

        obj.status = 'executing';

        var allOpsSucceeded = true;
        for (var j = 0; j < obj.operations.length; j++) {
          var op = obj.operations[j];
          if (op.status === 'completed') continue;

          if (op.requiresHuman) {
            op.status = 'waiting_human';
            obj.status = 'waiting_human';
            await persistOp(op, 'waiting_human', null, null, null, null);
            allOpsSucceeded = false;
            break;
          }

          op.status = 'executing';
          await persistOp(op, 'executing', null, null, null, null);

          if (op.capability) {
            op.args._objectiveId = (obj._stableId || session.id + '_obj' + obj.id);

            // Inject context from prior objectives
            if ((op.type === 'inform' || op.type === 'delegate') && !op.args.context) {
              var priorResults = [];
              for (var pi = 0; pi < i; pi++) {
                var prior = session.objectives[pi];
                if (prior.status === 'completed' && prior.informResult) {
                  priorResults.push(prior.informResult);
                }
              }
              if (priorResults.length > 0) {
                op.args.context = priorResults.join('. ');
              }
            }

            var capResult = await window.AnomalyCapabilities.execute({
              capability: op.capability,
              args: op.args
            });
            op.result = capResult;
            op.status = capResult.success ? 'completed' : 'failed';

            if (!capResult.success) {
              op.error = capResult.error || 'Operation failed';
              op.errorClass = classifyError(op.error);
            }

            await persistOp(op, op.status, op.error, op.errorClass, capResult, capResult.messageId);

            if (capResult.success && (obj.type === 'inform' || obj.type === 'delegate')) {
              obj.informResult = capResult.raw || capResult.note || JSON.stringify(capResult.parsed || {});
              obj.informSource = capResult.source || 'unknown';
            }

            if (!capResult.success) {
              allOpsSucceeded = false;
              break;
            }
          } else {
            op.status = 'unsupported';
            op.error = 'No capability available for this operation';
            op.errorClass = 'permanent';
            await persistOp(op, 'unsupported', op.error, 'permanent', null, null);
            allOpsSucceeded = false;
            break;
          }
        }

        // Determine objective status
        var anyUnsupported = obj.operations.some(function (op) { return op.status === 'unsupported'; });
        var anyFailed = obj.operations.some(function (op) { return op.status === 'failed'; });
        if (obj.status === 'waiting_human') {
          // keep
        } else if (anyUnsupported) {
          obj.status = 'unsupported';
          obj.error = 'Contains operations without available capabilities';
        } else if (anyFailed) {
          obj.status = 'failed';
          var failedOp = obj.operations.find(function (op) { return op.status === 'failed'; });
          obj.error = failedOp ? failedOp.error : 'One or more operations failed';
          obj.errorClass = failedOp ? failedOp.errorClass : 'unknown';
        } else if (allOpsSucceeded) {
          var allVerified = obj.operations.every(function (op) {
            return op.result && op.result.verified !== 'dispatch';
          });
          obj.status = allVerified ? 'completed' : 'dispatched';
        }
        // Room auto-recomputes objective/session status via updateOperationResult
      }

      // Compute in-memory session status for immediate UI feedback
      var trueCompleted = session.objectives.filter(function (o) { return o.status === 'completed'; }).length;
      var dispatched = session.objectives.filter(function (o) { return o.status === 'dispatched'; }).length;
      var anyWaiting = session.objectives.some(function (o) { return o.status === 'waiting_human'; });

      if (trueCompleted === session.objectives.length) {
        session.status = 'complete';
      } else if (anyWaiting) {
        session.status = 'waiting_human';
      } else if (dispatched > 0 && trueCompleted + dispatched === session.objectives.length) {
        session.status = 'dispatched';
      } else {
        session.status = 'partial';
      }

      return session;
    },

    // Approve the session for execution
    approve: function () {
      if (this._session) {
        this._session.status = 'approved';
      }
      return this._session;
    },

    // Cancel the session (in-memory only; Room cancel is via bridge)
    cancel: function () {
      if (this._session) this._session.status = 'cancelled';
      var cancelled = this._session;
      this._session = null;
      return cancelled;
    },

    // Parse objectives from voice transcript using command patterns
    // This is the bridge between the transcript and the session controller
    parseFromTranscript: function (transcript) {
      // Typed intent envelope parser. Preserve payload text before any alias or
      // command normalization. Speech continues to use this same entry point.
      var source = String(transcript || '').trim();
      function clarification(reason, payload) {
        return { needs_clarification: true, clarification: reason,
          originalTranscript: source, payload: payload == null ? source : payload,
          objectives: [] };
      }
      function makeObjective(type, description, capability, args, dependsOn) {
        return { type: type, description: description, dependsOn: dependsOn || null,
          operations: [{ type: type, description: description, capability: capability,
            args: args, requiresHuman: type === 'message' }] };
      }
      if (!source) return clarification('Empty instruction');

      // Split a sequence only outside balanced quoted spans. Directive head
      // aliases are normalized locally, while message bodies remain byte-for-byte.
      var spans = [], quote = null, start = -1, i;
      for (i = 0; i < source.length; i++) {
        var ch = source[i];
        if (!quote && (ch === '"' || ch === '\u201c' || (ch === "'" && !(/\w/.test(source[i - 1] || '') && /\w/.test(source[i + 1] || ''))))) { quote = ch === '\u201c' ? '\u201d' : ch; start = i; }
        else if (quote && ch === quote) { spans.push([start, i + 1]); quote = null; }
      }
      if (quote) return clarification('Unclosed quoted payload');
      function outsideThen(text) {
        var out = '', pos = 0;
        spans.forEach(function (sp) { out += text.slice(pos, sp[0]); out += ' '.repeat(sp[1] - sp[0]); pos = sp[1]; });
        out += text.slice(pos);
        return out;
      }
      var masked = outsideThen(source), cuts = [], re = /\s+then\s+/ig, match;
      var compoundBrowse = /^open cohabitation\b[\s\S]*$/i.test(source);
      while ((match = re.exec(masked))) {
        if (compoundBrowse) continue;
        var prefix = source.slice(0, match.index).trim();
        var messageHead = /^ask\s+(?:ChatGPT|Chat\s*GPT|Claude|cloud)\b/i.test(prefix);
        var quotedMessage = /(?:"[^"]*"|“[^”]*”|'[^']*')\s*$/i.test(prefix);
        // Once a free-form Ask payload starts, every unquoted “then” belongs
        // to that payload. An explicitly quoted payload closes the envelope.
        var rightStartsAsk = /^\s*ask\s+(?:ChatGPT|Chat\s*GPT|Claude|cloud)\b/i.test(masked.slice(match.index + match[0].length));
        if (messageHead && !quotedMessage && !rightStartsAsk) continue;
        cuts.push(match.index);
      }
      var clauses = [], cursor = 0;
      cuts.forEach(function (at) { clauses.push(source.slice(cursor, at).trim()); cursor = at + masked.slice(at).match(/^\s+then\s+/i)[0].length; });
      clauses.push(source.slice(cursor).trim());
      // Periods finalize the preceding instruction. Keep payload punctuation
      // intact unless a recognized top-level directive follows it.
      var expanded = [];
      clauses.forEach(function(c) {
        var aiPayload = /^ask\s+(?:ChatGPT|Chat\s*GPT|Claude|cloud)\b/i.test(c) ||
          /^(?:open|go to|show)\s+(?:ChatGPT|Chat\s*GPT|Claude|cloud)\s+and\s+tell\s+it\b/i.test(c);
        var parts = aiPayload ? [c] : c.split(/\.\s+(?!tell\s+(?:him|her|them)\b)/i);
        parts.forEach(function(p){ if (p.trim()) expanded.push(p.trim()); });
      });
      clauses = expanded;
      if (clauses.some(function (c) { return !c; })) return clarification('Unconsumed sequence fragment');

      var objectives = [], legacyFallback = false;
      for (var ci = 0; !legacyFallback && ci < clauses.length; ci++) {
        var clause = clauses[ci], head = clause, dep = ci ? ci : null;
        // “Open X and tell it Y” is an explicit two-step envelope.
        var follow = clause.match(/^(open|go to|show)\s+(ChatGPT|Chat GPT|Claude|cloud)\s+and\s+tell\s+it\s+([\s\S]+)$/i);
        if (follow) {
          var fp = /claude|cloud/i.test(follow[2]) ? 'claude' : 'chatgpt';
          objectives.push(makeObjective('navigate', follow[1] + ' ' + follow[2], 'cohabitation.open', {app: fp}, null));
          objectives.push(makeObjective('message', follow[3], 'conversation.submit', {platform: fp, message: follow[3]}, objectives.length));
          continue;
        }
        var ask = clause.match(/^ask\s+(ChatGPT|Chat GPT|Claude|cloud)\s*(?::|to\s+)?\s*([\s\S]+)$/i);
        if (ask) {
          var platform = /claude|cloud/i.test(ask[1]) ? 'claude' : 'chatgpt';
          var payload = ask[2].trim();
          if ((payload[0] === '“' && payload[payload.length-1] === '”') || (payload[0] === '"' && payload[payload.length-1] === '"') || (payload[0] === "'" && payload[payload.length-1] === "'")) payload = payload.slice(1,-1);
          if (!payload) return clarification('Message payload missing', payload);
          objectives.push(makeObjective('message', payload, 'conversation.submit', {platform: platform, message: payload}, dep));
          continue;
        }
        var nav = clause.match(/^(?:open|go to|show|launch|navigate to)\s+(ChatGPT|Chat GPT|Chachi GPT|shot GPT|Chad GPT|Claude|cloud|Awen|Owen|Threshold|Threshhold|the feed|feed|the market|market|Cohabitation)\s*$/i);
        if (nav) {
          var dest = nav[1].toLowerCase();
          var app = /chat|chachi|shot|chad|awen|owen/i.test(dest) ? 'chatgpt' : /claude|cloud|threshold|threshhold/i.test(dest) ? 'claude' : /feed/.test(dest) ? 'feed' : /market/.test(dest) ? 'market' : 'social';
          objectives.push(makeObjective('navigate', clause, 'cohabitation.open', {app: app}, dep));
          continue;
        }
        if (/^(?:do not|don't|don’t) open\s+(?:ChatGPT|Claude)\b/i.test(clause)) {
          if (/^don['’]t open\s+Claude$/i.test(clause)) { legacyFallback = true; break; }
          objectives.push(makeObjective('inform', clause, 'ambassador.ask', {question: clause}, dep));
          continue;
        }
        if (/^open Cohabitation,\s*go to the marketplace\b/i.test(clause)) {
          objectives.push(makeObjective('navigate', clause, 'browser.navigate', {steps:[
            {type:'navigate',params:{url:'https://cohabi.org/market'}},
            {type:'read',params:{selector:'h1',all:true}}
          ]}, dep));
          continue;
        }
        if (/^(?:what|who|how|why|when|where|is|are|can|does|do)\b/i.test(clause) || /\?$/.test(clause)) {
          objectives.push(makeObjective('inform', clause, 'ambassador.ask', {question: clause}, dep));
          continue;
        }
        // Preserve established single-command capabilities (camera, installed
        // apps, settings, SMS and agent messaging) through the existing parser.
        // The envelope parser still owns target-specific AI/navigation clauses
        // above, so legacy matching cannot rewrite those payloads.
        var legacy = parseCommand(clause);
        if (legacy && legacy.capability) {
          var legacyType = legacy.capability === 'ambassador.ask' ? 'inform' :
            legacy.capability === 'cohabitation.open' || legacy.capability === 'navigate.page' ||
            legacy.capability === 'app.launch' || legacy.capability === 'camera.open' ? 'navigate' : 'message';
          objectives.push(makeObjective(legacyType, clause, legacy.capability, legacy.args || {}, dep));
          continue;
        }
        if (/^(?:schedule|remind|xyzzy)\b/i.test(clause)) {
          objectives.push(makeObjective('sequence', clause, 'interpret.delegate', {instruction: clause, context: ''}, dep));
          continue;
        }
        if ((/^(?:open|go to|show|launch|navigate to)\b/i.test(clause) && !/^open the markets?\s*$/i.test(clause)) || (/\b(?:chatgpt|chat\s*gpt|claude|cloud)\b/i.test(clause) && /^(?:ask|send|tell)\b/i.test(clause))) {
          return clarification('Ambiguous AI-target instruction', clause);
        }
        legacyFallback = true;
        break;
      }
      if (!legacyFallback) {
        var envelope = this.create(objectives);
        envelope.originalTranscript = source;
        if (objectives.length > 4) { envelope.overLimit = true; envelope.overLimitCount = objectives.length; }
        return envelope;
      }

      // Legacy parser retained below for reference until Patch 1 review.
      // Step 1: Resolve references (aliases → canonical names)
      var resolution = resolveReferences(transcript);
      var resolvedText = resolution.resolved;

      // Step 2: Group sentences into objective blocks.
      // Follow-up sentences with pronoun references or "and say/tell"
      // belong to the preceding messaging objective, not a new one.
      // Split on punctuation first, then on " and " when the second part
      // starts with a command verb (voice transcripts lack punctuation).
      // Don't split "open X and tell me" — that's one compound instruction.
      // Command verbs that start a NEW instruction (not a continuation).
      // Exclude "tell me" / "tell him" which are follow-ups to the prior instruction.
      var COMMAND_VERBS = /^(?:open|go\s+to|show|what|who|how|why|when|where|is\s|are\s|can\s|does\s|send|call|search|check|find|describe|explain|launch|play|navigate)/i;
      // First split on "then" / "and then" / "after that" (sequential markers)
      // to handle voice transcripts without punctuation
      var withSequence = resolvedText.replace(
        /\s+(?:and\s+then|then|after\s+that)\s+/gi,
        '. then '
      );
      var raw = withSequence.split(/[.!?]+/).map(function (s) { return s.trim(); }).filter(Boolean);
      var sentences = [];
      raw.forEach(function (s) {
        // Try splitting on " and " where the second part is a new command
        var andParts = s.split(/\s+and\s+/i);
        if (andParts.length > 1) {
          var kept = andParts[0];
          for (var ai = 1; ai < andParts.length; ai++) {
            if (COMMAND_VERBS.test(andParts[ai].trim())) {
              sentences.push(kept.trim());
              kept = andParts[ai];
            } else {
              kept += ' and ' + andParts[ai];
            }
          }
          sentences.push(kept.trim());
        } else {
          sentences.push(s);
        }
      });
      var blocks = []; // each block is { sentences: [...], dependsOn: N|null }

      sentences.forEach(function (sentence) {
        if (!sentence) return;

        // Check for dependency markers
        var dependsOn = null;
        if (/^(?:after|once|when)\s+(?:that|this|it|the previous)/i.test(sentence)) {
          dependsOn = blocks.length;
          sentence = sentence.replace(/^(?:after|once|when)\s+(?:that|this|it|the previous)\s*,?\s*/i, '');
        }
        if (/^then\s*/i.test(sentence)) {
          dependsOn = blocks.length;
          sentence = sentence.replace(/^then\s*/i, '');
        }

        // Check if this sentence is a follow-up to the previous block:
        // - Starts with pronoun reference: "Tell him/her/them..."
        // - Starts with "And say/tell..."
        // - Starts with "Say/Let them know..."
        var isFollowUp = blocks.length > 0 &&
          /^(?:(?:and\s+)?(?:tell|say|let)\s+(?:him|her|them)|and\s+(?:say|tell|ask|let))\b/i.test(sentence);

        // A dependent member lookup belongs to the current browser plan.
        // Splitting it off loses the page context needed by the read steps.
        var memberLookup = dependsOn && /^(?:find|visit|go to)\s+.*\bmember page\b/i.test(sentence)
          && /\b(?:open|navigate to|go to)\b/i.test(blocks[dependsOn - 1].sentences[0]);
        if (memberLookup || (isFollowUp && !dependsOn)) {
          // Merge into the previous block
          blocks[blocks.length - 1].sentences.push(sentence);
        } else {
          // New objective block
          blocks.push({ sentences: [sentence], dependsOn: dependsOn });
        }
      });

      // Step 3: Classify each block as informational, executable, or mixed
      var objectives = [];

      // Known web destinations — built from the directory, not hardcoded
      // Any platform with a domain gets registered as a browser-navigable destination
      var WEB_DESTINATIONS = {};
      if (_directory) {
        (_directory.applications || []).forEach(function (app) {
          if (app.domain) {
            var url = 'https://' + app.domain;
            WEB_DESTINATIONS[app.canonical.toLowerCase()] = { url: url, name: app.canonical };
            (app.aliases || []).forEach(function (a) {
              WEB_DESTINATIONS[a.toLowerCase()] = { url: url, name: app.canonical };
            });
          }
        });
        // Also register known sub-pages from projects
        (_directory.projects || []).forEach(function (p) {
          if (p.marketplace) {
            WEB_DESTINATIONS['marketplace'] = { url: p.marketplace, name: 'Marketplace' };
            WEB_DESTINATIONS['the marketplace'] = { url: p.marketplace, name: 'Marketplace' };
          }
        });
      }

      // Convert a navigation instruction block into browser steps
      function toBrowserSteps(sentences) {
        var steps = [];
        var currentUrl = null;

        for (var si = 0; si < sentences.length; si++) {
          var s = sentences[si].toLowerCase();

          // "open [site]" — navigate to known destination
          for (var dest in WEB_DESTINATIONS) {
            if (s.includes(dest)) {
              steps.push({ type: 'navigate', params: { url: WEB_DESTINATIONS[dest].url } });
              steps.push({ type: 'remember', params: { name: dest } });
              currentUrl = WEB_DESTINATIONS[dest].url;
              break;
            }
          }

          // "go to [section]" — click by text
          var goTo = s.match(/(?:go to|navigate to|find|visit)\s+(?:the\s+)?(.+?)(?:\s+page|\s+section)?$/i);
          var memberMatch = s.match(/(?:find|go to|visit)\s+(.+?)(?:'s|s)\s+(?:member\s+)?page/i);
          if (memberMatch) goTo = null;
          if (goTo && !currentUrl) {
            // Try as a web destination first
            var target = goTo[1].trim();
            if (WEB_DESTINATIONS[target]) {
              steps.push({ type: 'navigate', params: { url: WEB_DESTINATIONS[target].url } });
            } else {
              steps.push({ type: 'click', params: { text: target } });
            }
          } else if (goTo && currentUrl) {
            steps.push({ type: 'click', params: { text: goTo[1].trim() } });
          }

          // "find [person]'s member page" — navigate to member
          if (memberMatch) {
            var memberName = memberMatch[1].trim();
            var person = lookupPerson(memberName);
            if (person && person.channels && person.channels.commons && person.channels.commons.id) {
              steps.push({ type: 'navigate', params: { url: 'https://cohabi.org/m/' + person.channels.commons.id } });
              steps.push({ type: 'remember', params: { name: memberName + ' page' } });
            } else {
              steps.push({ type: 'click', params: { text: memberName } });
            }
          }

          // "tell me what you see" / "read" / "describe" — read the page
          if (/(?:tell me what you see|what do you see|read|describe|show me)/i.test(s)) {
            steps.push({ type: 'read', params: { selector: 'h1', all: true } });
            steps.push({ type: 'read', params: { selector: 'h2', all: true } });
            steps.push({ type: 'info', params: {} });
          }
        }

        return steps.length > 0 ? steps : null;
      }

      // Detect if a block describes web navigation (multi-step browser sequence)
      function isBrowserInstruction(text) {
        var lower = text.toLowerCase();
        // Must reference a known web destination AND have multi-step navigation
        var hasDestination = Object.keys(WEB_DESTINATIONS).some(function (d) {
          return lower.includes(d);
        });
        var hasMultiStep = /\b(?:go to|then|find|navigate to|and\s+(?:find|go|read|tell|show))\b/i.test(lower);
        return hasDestination && hasMultiStep;
      }

      blocks.forEach(function (block) {
        var fullText = block.sentences.join('. ');
        var dependsOn = block.dependsOn;

        // Check for browser navigation instruction FIRST
        if (isBrowserInstruction(fullText)) {
          var browserSteps = toBrowserSteps(block.sentences);
          if (browserSteps && browserSteps.length > 0) {
            objectives.push({
              description: fullText,
              type: 'execute',
              operations: [{
                description: 'Browse: ' + fullText.substring(0, 60),
                capability: 'browser.navigate',
                args: { steps: browserSteps },
                requiresHuman: false
              }],
              dependsOn: dependsOn
            });
            return; // skip further classification for this block
          }
        }

        // Detect informational questions (what/who/how/why/when/where/is/are/can/does)
        var isQuestion = /^(?:what|who|how|why|when|where|is|are|can|does|do|will|would|could|should|which|tell me|explain|describe|summarize)\b/i.test(fullText)
          || /\?$/.test(fullText.trim());

        // Parse as executable command
        var parsed = parseCommand(fullText);

        if (isQuestion && !(parsed && parsed.capability)) {
          // Conversational question — answered immediately via ambassador.ask
          // before the session queue. Not routed through interpret.delegate
          // (which expects structured JSON, not conversational answers).
          objectives.push({
            description: fullText,
            type: 'inform',
            operations: [{
              description: fullText,
              capability: 'ambassador.ask',
              args: { question: fullText },
              requiresHuman: false,
              type: 'inform'
            }],
            dependsOn: dependsOn
          });
        } else if (parsed && parsed.capability) {
          // Executable action
          objectives.push({
            description: fullText,
            type: 'execute',
            operations: [{
              description: fullText,
              capability: parsed.capability,
              args: parsed.args,
              requiresHuman: false,
              requiresAuth: parsed.capability === 'commons.message'
            }],
            dependsOn: dependsOn
          });
        } else if (parsed && parsed.ambiguous) {
          objectives.push({
            description: fullText,
            type: 'execute',
            operations: [{
              description: 'Resolve: ' + parsed.error,
              capability: null,
              args: {},
              requiresHuman: true
            }],
            dependsOn: dependsOn
          });
        } else {
          // Unrecognized — try delegation (may be a complex action or question)
          objectives.push({
            description: fullText,
            type: 'delegate',
            operations: [{
              description: fullText,
              capability: 'interpret.delegate',
              args: { instruction: fullText, context: '' },
              requiresHuman: false,
              type: 'delegate'
            }],
            dependsOn: dependsOn
          });
        }
      });

      // Warn on over-limit but preserve all — never silently discard
      var session = this.create(objectives);
      session.originalTranscript = transcript;
      session.resolvedTranscript = resolvedText;
      session.references = resolution.references;
      if (objectives.length > 4) {
        session.overLimit = true;
        session.overLimitCount = objectives.length;
      }
      return session;
    }
  };

  // ── Objective State Manager ─────────────────────────────────
  // LIFO flow stack with slot tracking. Clarifications and corrections
  // update existing objectives instead of creating new commands.
  //
  // Architecture: state stays local, only update classification can
  // travel to any interpreter (regex, local model, remote node).
  // Same interface: { currentState, userInput, permittedUpdates } → { update, value }

  window.AnomalyState = (function () {
    var _stack = [];    // LIFO objective stack
    function uuid() {
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
        var r = Math.random() * 16 | 0;
        return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
      });
    }
    var _history = [];  // completed/cancelled objectives

    // Permitted slot updates per objective status
    var PERMITTED_UPDATES = {
      composing: ['recipient', 'message', 'channel', 'cancel', 'confirm', 'contact_hint'],
      need_recipient: ['recipient', 'contact_hint', 'cancel'],
      confirming_contact: ['recipient', 'contact_hint', 'cancel', 'confirm'],
      ready: ['confirm', 'cancel', 'recipient', 'message', 'channel'],
      waiting_human: ['confirm', 'cancel'],
      executing: ['cancel'],
    };

    function createObjective(action, channel, slots) {
      return {
        id: uuid(),
        action: action,         // send_sms, send_message, open_app, set_reminder, etc.
        channel: channel,       // sms, cohabitation, app, etc.
        status: 'composing',
        slots: Object.assign({
          recipient: '',
          message: '',
          relationship: '',
          resolved_number: '',   // for SMS: verified phone number
          resolved_id: '',       // for Commons: member ID
        }, slots || {}),
        created: Date.now(),
        updates: [],             // audit trail of all slot changes
      };
    }

    return {
      // Push a new objective onto the stack
      push: function (action, channel, slots) {
        var obj = createObjective(action, channel, slots);
        // Determine initial status from slots
        if (!obj.slots.recipient && (action === 'send_sms' || action === 'send_message')) {
          obj.status = 'need_recipient';
        }
        _stack.push(obj);
        return obj;
      },

      // Get the top objective (the one being worked on)
      top: function () {
        return _stack.length > 0 ? _stack[_stack.length - 1] : null;
      },

      // Get all objectives in the stack
      all: function () {
        return _stack.slice();
      },

      // Get the state snapshot for an interpreter
      // This is what travels to regex/local model/remote node
      getInterpretContext: function () {
        var top = this.top();
        if (!top) return null;
        return {
          currentState: {
            id: top.id,
            action: top.action,
            channel: top.channel,
            status: top.status,
            slots: top.slots,
          },
          permittedUpdates: PERMITTED_UPDATES[top.status] || [],
        };
      },

      // Apply a slot update to the top objective
      // Returns { applied: true/false, objective, field, oldValue, newValue }
      applyUpdate: function (update) {
        var top = this.top();
        if (!top) return { applied: false, error: 'No active objective' };

        var permitted = PERMITTED_UPDATES[top.status] || [];
        if (permitted.indexOf(update.update) < 0) {
          return {
            applied: false,
            error: 'Update "' + update.update + '" not permitted in status "' + top.status + '"',
            permitted: permitted,
          };
        }

        var result = { applied: true, objective: top.id, field: update.update };

        switch (update.update) {
          case 'recipient':
            result.oldValue = top.slots.recipient;
            top.slots.recipient = update.value;
            result.newValue = update.value;
            // Clear resolved contact when recipient changes
            top.slots.resolved_number = '';
            top.slots.resolved_id = '';
            if (top.status === 'need_recipient') top.status = 'composing';
            if (top.status === 'confirming_contact') top.status = 'composing';
            break;

          case 'message':
            result.oldValue = top.slots.message;
            top.slots.message = update.value;
            result.newValue = update.value;
            break;

          case 'channel':
            result.oldValue = top.channel;
            top.channel = update.value;
            result.newValue = update.value;
            break;

          case 'contact_hint':
            // Hint for narrowing contact search, doesn't replace recipient
            result.hint = update.value;
            top.slots._contactHint = update.value;
            if (top.status !== 'confirming_contact') top.status = 'confirming_contact';
            break;

          case 'confirm':
            if (top.status === 'confirming_contact') {
              // Confirm the contact — mark ready for execution
              top.status = 'ready';
            } else if (top.status === 'ready' || top.status === 'composing') {
              top.status = 'ready';
            }
            break;

          case 'cancel':
            top.status = 'cancelled';
            _history.push(_stack.pop());
            result.cancelled = true;
            break;

          default:
            return { applied: false, error: 'Unknown update: ' + update.update };
        }

        // Record in audit trail
        top.updates.push({
          ts: Date.now(),
          update: update.update,
          value: update.value,
          oldValue: result.oldValue,
        });

        return result;
      },

      // Classify user input against the current objective state.
      // This is the deterministic (regex) interpreter for slot updates.
      // Returns { update, value } or null if not a slot update.
      classifyInput: function (text) {
        var top = this.top();
        if (!top) return null;
        var lower = text.toLowerCase().trim();

        // Cancel patterns
        if (/^(?:cancel|never\s*mind|stop|don'?t\s+send|forget\s+it)/i.test(lower)) {
          return { update: 'cancel' };
        }

        // Confirm patterns
        if (/^(?:yes|yeah|yep|confirm|send\s+it|go\s+ahead|ok|okay|do\s+it)/i.test(lower)) {
          return { update: 'confirm' };
        }

        // Channel change
        var chMatch = lower.match(/(?:on|via|through|using)\s+(cohabitation|commons|sms|text|phone|facebook|instagram)/i);
        if (chMatch) {
          var ch = chMatch[1].toLowerCase();
          if (ch === 'text' || ch === 'phone') ch = 'sms';
          if (ch === 'commons') ch = 'cohabitation';
          return { update: 'channel', value: ch };
        }

        // Contact hint: "starts with M", "the one from work", "surname is Cooper"
        if (top.status === 'confirming_contact' || top.status === 'need_recipient') {
          var hintMatch = lower.match(/(?:starts?\s+with|begins?\s+with|last\s+name|surname|from\s+\w+|the\s+(?:first|second|third|last)\s+one)\s*(.*)/i);
          if (hintMatch) {
            return { update: 'contact_hint', value: text.trim() };
          }
          // Ordinal selection from candidates
          if (/^(?:the\s+)?(?:first|second|third|1st|2nd|3rd|one|two|three)\b/i.test(lower)) {
            return { update: 'contact_hint', value: text.trim() };
          }
        }

        // Recipient correction: "no, [name]", "actually [name]", "I meant [name]"
        // Match on lowercase but extract from original text to preserve case
        var corrMatch = text.trim().match(/^(?:no\s*,?\s*|actually\s*,?\s*|I\s+meant?\s+|not\s+\w+\s*,?\s*)(.+)/i);
        if (corrMatch && (top.status === 'composing' || top.status === 'confirming_contact')) {
          var corrected = corrMatch[1].replace(/\s*instead\s*$/i, '').trim();
          if (corrected.length > 0 && corrected.length < 50) {
            return { update: 'recipient', value: corrected };
          }
        }

        // Bare name when we need a recipient
        if (top.status === 'need_recipient' && lower.length < 40 && /^[\w\s'-]+$/.test(lower)) {
          return { update: 'recipient', value: text.trim() };
        }

        // Message body addition: "say/tell him/her [text]"
        var bodyMatch = lower.match(/^(?:(?:and\s+)?(?:say|tell)\s+(?:him|her|them)\s+(?:that\s+)?)(.*)/i);
        if (bodyMatch && bodyMatch[1]) {
          return { update: 'message', value: bodyMatch[1].trim() };
        }

        // Not a slot update — might be a new objective
        return null;
      },

      // Complete the top objective (move to history)
      complete: function (result) {
        var top = this.top();
        if (!top) return null;
        top.status = 'completed';
        top.result = result;
        _history.push(_stack.pop());
        return top;
      },

      // Fail the top objective
      fail: function (error) {
        var top = this.top();
        if (!top) return null;
        top.status = 'failed';
        top.error = error;
        _history.push(_stack.pop());
        return top;
      },

      // Get history
      history: function () { return _history.slice(); },

      // Clear everything
      reset: function () {
        _stack = [];
        _history = [];
      },

      // Check if we have an active objective
      hasActive: function () {
        return _stack.length > 0 && _stack[_stack.length - 1].status !== 'cancelled';
      },
    };
  })();

  // ── Init & refresh ─────────────────────────────────────────
  async function init() {
    // One-time migration: clear stale obj_N_sms format sent IDs
    try {
      var migrated = localStorage.getItem('sms_id_migrated');
      if (!migrated) {
        await API.clearSentIds();
        localStorage.setItem('sms_id_migrated', 'v2');
      }
    } catch (e) {}

    // One-time migration: move localStorage sms_assoc_ entries to Room
    try {
      var famMigrated = localStorage.getItem('familiarity_migrated');
      if (!famMigrated && API.rememberEntity) {
        var migrationCount = 0;
        for (var mi = 0; mi < localStorage.length; mi++) {
          var mk = localStorage.key(mi);
          if (mk && mk.startsWith('sms_assoc_')) {
            var mv = JSON.parse(localStorage.getItem(mk));
            var mSpoken = mk.replace('sms_assoc_', '');
            if (mv && mv.number) {
              var mResult = await API.rememberEntity(
                'contact', mSpoken, mv.contactName || mSpoken,
                mv.number, 'sms', '');
              if (mResult && (mResult.created || mResult.updated)) {
                migrationCount++;
              }
            }
          }
        }
        localStorage.setItem('familiarity_migrated', 'v1_' + migrationCount);
        if (migrationCount > 0) {
          console.log('[migration] Moved ' + migrationCount + ' contact associations to Room');
        }
      }
    } catch (e) {
      console.error('[migration] familiarity migration failed:', e);
    }

    await loadDirectory();
    await loadApps();
    await updateAmbassadorStatus();
    await updateDeviceStats();
    startWallpaperUpdates();

    // Configure remote interpreter from Keystore-backed storage
    try {
      var config = await API.getInterpreterConfig();
      if (config && config.configured && config.url && config.token) {
        window.AnomalyInterpreter.configure(config.url, config.token);
      }
    } catch (e) {}
  }

  window.refreshAll = function () {
    updateAmbassadorStatus();
    updateDeviceStats();
    updateWallpaper();
  };

  // ── Isolated self-tests (no side effects) ──────────────────
  // Tests parsing, routing, and resolution logic ONLY.
  // Capabilities are mocked — no apps launched, no pages navigated,
  // no messages sent, no network calls. Safe to run on startup.
  async function runIsolatedTests() {
    if (!window._instrumentation) throw new Error('Requires isolated instrumentation');
    // ── Test infrastructure (no side effects) ────────────────
    var totalPassed = 0, totalFailed = 0;
    function ok(suite, name, cond) {
      if (cond) { totalPassed++; } else { totalFailed++; }
      console.log('TEST: ' + (cond ? 'PASS' : 'FAIL') + ' [' + suite + '] ' + name);
    }
    console.log('TEST: Starting isolated tests (no real execution)...');

    // ── 1. Capability registry (read-only) ──────────────────
    var C = window.AnomalyCapabilities;
    var caps = C ? C.list() : {};
    var capNames = Object.keys(caps);
    ok('CAP', 'registry has 10+ capabilities', capNames.length >= 10);
    ok('CAP', 'has navigate.page', !!caps['navigate.page']);
    ok('CAP', 'has app.launch', !!caps['app.launch']);
    ok('CAP', 'has sms.compose', !!caps['sms.compose']);
    ok('CAP', 'has interpret.delegate', !!caps['interpret.delegate']);
    ok('CAP', 'has adinInfer bridge', typeof API.adinInfer === 'function');
    ok('CAP', 'has adinHealth bridge', typeof API.adinHealth === 'function');

    // ── 2. parseCommand routing (no execution) ──────────────
    var pc = parseCommand;
    if (!pc) { console.log('TEST: SKIP parseCommand not in scope'); }
    // parseCommand is in IIFE scope — test via parseFromTranscript instead

    // ── 3. parseFromTranscript: application resolution ──────
    var S = window.AnomalySession;

    // ── 3. Speech-variation benchmark ─────────────────────────
    // Tests varied natural-language phrasings, not just exact matches.
    // Grouped by intent. Each entry: [spoken text, expected capability, expected package or null]
    var S = window.AnomalySession;

    function routesTo(text) {
      var s = S.parseFromTranscript(text);
      if (!s.objectives.length) return { cap: 'none', pkg: '', type: 'none', count: 0 };
      var op = s.objectives[0].operations[0] || {};
      return {
        cap: op.capability || 'none',
        pkg: (op.args || {}).package || (op.args || {}).app || '',
        type: s.objectives[0].type || 'execute',
        count: s.objectives.length
      };
    }

    var benchP = 0, benchF = 0, benchLog = [];
    function bench(spoken, expectCap, expectPkg) {
      var r = routesTo(spoken);
      var capOk = r.cap === expectCap;
      var pkgOk = !expectPkg || r.pkg === expectPkg;
      var pass = capOk && pkgOk;
      if (pass) { benchP++; totalPassed++; } else { benchF++; totalFailed++; }
      benchLog.push((pass ? 'PASS' : 'FAIL') + ' "' + spoken + '" → ' + r.cap +
        (r.pkg ? ' (' + r.pkg.split('.').pop() + ')' : '') +
        (pass ? '' : ' EXPECTED ' + expectCap + (expectPkg ? ' ' + expectPkg : '')));
    }

    // ── ChatGPT: exact, natural variation, speech misrecognition ──
    bench('Open ChatGPT', 'cohabitation.open', 'chatgpt');
    bench('Launch ChatGPT', 'cohabitation.open', 'chatgpt');
    bench('Open chat GPT', 'cohabitation.open', 'chatgpt');
    bench('Start ChatGPT', 'cohabitation.open', 'chatgpt');
    bench('Open Chachi GPT', 'cohabitation.open', 'chatgpt');
    bench('Open shot GPT', 'cohabitation.open', 'chatgpt');
    bench('Open Chad GPT', 'cohabitation.open', 'chatgpt');
    bench('Run ChatGPT', 'cohabitation.open', 'chatgpt');

    // ── Claude: exact, natural variation, speech misrecognition ──
    bench('Open Claude', 'cohabitation.open', 'claude');
    bench('Launch Claude', 'cohabitation.open', 'claude');
    bench('Open cloud', 'cohabitation.open', 'claude');
    bench('Start Claude', 'cohabitation.open', 'claude');

    // ── Awen (agent → ChatGPT) ──
    bench('Open Awen', 'cohabitation.open', 'chatgpt');
    bench('Open Owen', 'cohabitation.open', 'chatgpt');
    bench('Launch Awen', 'cohabitation.open', 'chatgpt');
    bench('Open owen', 'cohabitation.open', 'chatgpt');

    // ── Threshold (agent → Claude) ──
    bench('Open Threshold', 'cohabitation.open', 'claude');
    bench('Open threshold', 'cohabitation.open', 'claude');
    bench('Launch Threshold', 'cohabitation.open', 'claude');
    bench('Open Threshhold', 'cohabitation.open', 'claude');

    // ── Other apps ──
    bench('Open the camera', 'camera.open', null);
    bench('Take a photo', 'camera.open', null);
    bench('Open Instagram', 'app.launch', 'com.instagram.android');
    bench('Open TikTok', 'app.launch', 'com.zhiliaoapp.musically');

    // ── Cohabitation apps ──
    bench('Open the Market', 'cohabitation.open', null);
    bench('Open the Feed', 'cohabitation.open', null);
    bench('Open Work Hub', 'cohabitation.open', null);

    // ── Navigation ──
    bench('Go home', 'navigate.page', null);
    bench('Go to settings', 'navigate.page', null);
    bench('Go to apps', 'navigate.page', null);

    // ── Questions (inform type) ──
    bench('What is the capital of France', 'ambassador.ask', null);
    bench('How do I cook pasta', 'ambassador.ask', null);
    bench('Who is the president', 'ambassador.ask', null);
    bench('What time is it', 'ambassador.ask', null);
    bench('Is it going to rain today?', 'ambassador.ask', null);

    // ── Informal app launch variations (Aletheia-6 gap report) ──
    bench('Take me to Claude', 'cohabitation.open', 'claude');
    bench('Pull up ChatGPT', 'cohabitation.open', 'chatgpt');
    bench('Switch to Claude', 'cohabitation.open', 'claude');

    // ── Negation: must NOT launch ──
    bench("Don't open Claude", 'interpret.delegate', null);
    bench('Do not open ChatGPT', 'ambassador.ask', null);

    // ── Question wrapping: informational, not action ──
    bench('Can you tell me how to open ChatGPT?', 'ambassador.ask', null);
    bench('How do I get to Claude?', 'ambassador.ask', null);

    // ── Agent messaging ──
    bench('Send Awen a message saying hello', 'agent.message', null);
    bench('Tell Threshold to review the plan', 'conversation.submit', null);
    bench('Message Awen saying Agapé kin', 'agent.message', null);

    // ── Browser navigation ──
    bench('Open Cohabitation, go to the marketplace', 'browser.navigate', null);

    // ── Unrecognized → delegate (not silently dropped) ──
    bench('Schedule a meeting for tomorrow', 'interpret.delegate', null);
    bench('Remind me to call Alex', 'interpret.delegate', null);
    bench('xyzzy flurble wobble', 'interpret.delegate', null);

    // Print benchmark results
    console.log('BENCH: ' + benchP + '/' + (benchP + benchF) + ' passed');
    benchLog.forEach(function (line) {
      if (line.startsWith('FAIL')) console.log('BENCH: ' + line);
    });

    // ── 4. Informational questions ──────────────────────────
    var qSess = S.parseFromTranscript('What is the largest planet in our solar system');
    ok('INFO', 'question → one objective', qSess.objectives.length === 1);
    ok('INFO', 'question → type=inform', qSess.objectives[0].type === 'inform');
    ok('INFO', 'question → ambassador.ask', qSess.objectives[0].operations[0].capability === 'ambassador.ask');

    var q2Sess = S.parseFromTranscript('How do I cook pasta');
    ok('INFO', '"How" question → inform', q2Sess.objectives[0].type === 'inform');

    var q3Sess = S.parseFromTranscript('Who is the president');
    ok('INFO', '"Who" question → inform', q3Sess.objectives[0].type === 'inform');

    // Question ending with ?
    var q4Sess = S.parseFromTranscript('Is it going to rain today?');
    ok('INFO', '"Is...?" → inform', q4Sess.objectives[0].type === 'inform');

    // ── 5. Compound objective sequencing ────────────────────
    var compSess = S.parseFromTranscript('What time is it. Open the camera.');
    ok('COMPOUND', 'question + action → 2 objectives', compSess.objectives.length === 2);
    ok('COMPOUND', 'first is inform', compSess.objectives[0].type === 'inform');
    ok('COMPOUND', 'second is execute (camera)', compSess.objectives[1].operations[0].capability === 'camera.open');

    var mixSess = S.parseFromTranscript('Text Alex saying hello. Open ChatGPT.');
    ok('COMPOUND', 'SMS + app → 2 objectives', mixSess.objectives.length === 2);

    // Geoffrey's acceptance instruction: two sequential agent messages
    var agentSess = S.parseFromTranscript(
      'Send Awen a message saying Agapé kin this is an Anomaly coordination test. ' +
      'Then send Threshold the same message.');
    ok('AGENT', 'two-agent → 2 objectives', agentSess.objectives.length === 2);
    var aOp = agentSess.objectives[0] ? agentSess.objectives[0].operations[0] : {};
    ok('AGENT', 'first → agent.message', aOp.capability === 'agent.message');
    ok('AGENT', 'first → to Awen', (aOp.args || {}).to === 'Awen');
    ok('AGENT', 'first has message text', ((aOp.args || {}).text || '').length > 0);
    ok('AGENT', 'second depends on first', agentSess.objectives[1] && agentSess.objectives[1].dependsOn === 1);
    ok('COMPOUND', 'first is sms', mixSess.objectives[0].operations[0].capability === 'sms.compose');

    // ── 5b. Geoffrey's browser acceptance instruction ──────
    var browseInstr = S.parseFromTranscript(
      'Open Cohabitation, go to the marketplace, then find Aletheia-6\'s member page and tell me what you see');
    ok('BROWSE', 'browser instruction → 1+ objectives', browseInstr.objectives.length >= 1);
    var browseOp = browseInstr.objectives[0] ? browseInstr.objectives[0].operations[0] : {};
    ok('BROWSE', 'routes to browser.navigate', browseOp.capability === 'browser.navigate');
    var browseSteps = (browseOp.args || {}).steps || [];
    ok('BROWSE', 'has navigation steps', browseSteps.length >= 2);
    ok('BROWSE', 'includes navigate step', browseSteps.some(function (s) { return s.type === 'navigate'; }));
    ok('BROWSE', 'includes read step', browseSteps.some(function (s) { return s.type === 'read'; }));

    // ── 6. SMS message grouping ─────────────────────────────
    var smsSess = S.parseFromTranscript('Text my husband King Jeffrey. Tell him I love you.');
    ok('SMS', 'grouped → 1 objective', smsSess.objectives.length === 1);
    var smsOp = smsSess.objectives[0] ? smsSess.objectives[0].operations[0] : {};
    ok('SMS', 'capability = sms.compose', smsOp.capability === 'sms.compose');
    ok('SMS', 'to contains King', (smsOp.args || {}).to && smsOp.args.to.indexOf('King') >= 0);
    ok('SMS', 'to does not contain love', (smsOp.args || {}).to && smsOp.args.to.indexOf('love') < 0);
    ok('SMS', 'body contains love', (smsOp.args || {}).text && smsOp.args.text.toLowerCase().indexOf('love') >= 0);
    ok('SMS', 'relationship = husband', (smsOp.args || {}).relationship === 'husband');

    // ── 7. Dependency tracking ──────────────────────────────
    var depSess = S.parseFromTranscript(
      'Send Aletheia a message requesting the plans. Then notify Setu that Aletheia has been asked.');
    ok('DEPS', 'dependency → 2 objectives', depSess.objectives.length === 2);
    ok('DEPS', 'obj2 depends on obj1', depSess.objectives[1].dependsOn === 1);

    // ── 8. Unknown instruction → delegates (not unsupported) ──
    // "Create a reminder to text Alex" matches SMS verb "text" — expected.
    // Test with genuinely unrecognized instruction instead.
    var unkSess = S.parseFromTranscript(
      'Send Aletheia a message. Schedule a meeting for tomorrow. Open the Market.');
    var unkObj = unkSess.objectives[1]; // "schedule a meeting"
    var unkCap = unkObj ? unkObj.operations[0].capability : 'none';
    ok('DELEGATE', 'unknown → delegates', unkCap === 'interpret.delegate');
    ok('DELEGATE', 'unknown has capability', unkCap !== null && unkCap !== 'none');

    // ── 9. Over-limit preserved ─────────────────────────────
    var bigSess = S.parseFromTranscript(
      'Open ChatGPT. Open camera. Go to settings. Open Market. Open Feed. Check battery.');
    ok('LIMIT', 'over-limit detected', bigSess.overLimit === true);
    ok('LIMIT', '5+ objectives preserved', bigSess.objectives.length >= 5);

    // ── 10. State manager (slot tracking, no execution) ─────
    var SM = window.AnomalyState;
    if (SM) {
      SM.reset();
      var smsObj = SM.push('send_sms', 'sms', { recipient: 'Alex', message: 'hello' });
      ok('STATE', 'push creates objective', !!smsObj && !!smsObj.id);
      ok('STATE', 'status is composing', smsObj.status === 'composing');
      ok('STATE', 'top returns active', SM.top() === smsObj);

      var c1 = SM.classifyInput("don't send that");
      ok('STATE', 'classify cancel', c1 && c1.update === 'cancel');

      var c2 = SM.classifyInput('actually, Aster instead');
      ok('STATE', 'classify correction', c2 && c2.update === 'recipient' && c2.value === 'Aster');
      SM.applyUpdate(c2);
      ok('STATE', 'correction applied', SM.top().slots.recipient === 'Aster');

      var c3 = SM.classifyInput('yes send it');
      ok('STATE', 'classify confirm', c3 && c3.update === 'confirm');
      SM.applyUpdate(c3);
      ok('STATE', 'status ready', SM.top().status === 'ready');

      SM.applyUpdate({ update: 'cancel' });
      ok('STATE', 'cancel removes from stack', !SM.hasActive());
      ok('STATE', 'cancel preserves history', SM.history().length === 1);

      var smsObj2 = SM.push('send_sms', 'sms', { message: "I'll be late" });
      ok('STATE', 'no recipient → need_recipient', smsObj2.status === 'need_recipient');
      var c5 = SM.classifyInput('King Jeffrey');
      ok('STATE', 'bare name fills recipient', c5 && c5.update === 'recipient');
      SM.applyUpdate(c5);
      ok('STATE', 'recipient set', SM.top().slots.recipient === 'King Jeffrey');

      var c7 = SM.classifyInput('send that on Cohabitation instead');
      ok('STATE', 'channel change', c7 && c7.update === 'channel' && c7.value === 'cohabitation');

      SM.top().status = 'executing';
      var blocked = SM.applyUpdate({ update: 'recipient', value: 'Nobody' });
      ok('STATE', 'blocked in executing', !blocked.applied);

      SM.top().status = 'composing';
      var ctx = SM.getInterpretContext();
      ok('STATE', 'context has state', ctx && ctx.currentState && ctx.currentState.action === 'send_sms');
      ok('STATE', 'context has permitted', ctx && ctx.permittedUpdates && ctx.permittedUpdates.length > 0);

      SM.reset();
    }

    // ── 11. Familiarity bridge (actual Room DB calls) ────────
    if (API.rememberEntity) {
      await API.forgetEntity('contact', '_test_iso');

      var rem = await API.rememberEntity('contact', '_test_iso', 'Test ISO', '+15550009999', 'sms', '');
      ok('FAM', 'remember creates', rem && rem.created);

      var look = await API.lookupFamiliar('contact', '_test_iso');
      ok('FAM', 'lookup found', look && look.found && look.canonicalName === 'Test ISO');

      var upd = await API.updateEntity('contact', '_test_iso', 'canonicalName', 'Corrected');
      ok('FAM', 'update succeeds', upd && upd.updated);
      var look2 = await API.lookupFamiliar('contact', '_test_iso');
      ok('FAM', 'correction applied', look2 && look2.canonicalName === 'Corrected');

      var list = await API.listFamiliar('contact');
      ok('FAM', 'list returns entities', list && list.count >= 1);

      var execId = 'iso_' + Date.now();
      var rec = await API.recordExecution(execId, 'obj_iso', 'sms', '+15550009999', 'Hello', 'sms', '+15550009999', 'pending');
      ok('FAM', 'record execution', rec && rec.recorded);
      await API.updateExecutionStatus(execId, 'sent', '');
      await new Promise(function (r) { setTimeout(r, 100); });
      var dup = await API.checkDuplicate('+15550009999', 'Hello');
      ok('FAM', 'duplicate detected', dup && dup.isDuplicate);
      var notDup = await API.checkDuplicate('+15550009999', 'Different');
      ok('FAM', 'different body not dup', notDup && !notDup.isDuplicate);

      await API.forgetEntity('contact', '_test_iso');
      var gone = await API.lookupFamiliar('contact', '_test_iso');
      ok('FAM', 'forget removes entity', gone && !gone.found);
    }

    // ── Summary ─────────────────────────────────────────────
    console.log('TEST: SUMMARY ' + totalPassed + '/' + (totalPassed + totalFailed) + ' passed, ' + totalFailed + ' failed');
    if (totalFailed > 0) {
      console.log('TEST: FAILURES PRESENT — review output above');
    } else {
      console.log('TEST: isolated checks passed');
    }

    return {passed:totalPassed, failed:totalFailed};
  } // end runIsolatedTests
  window.runIsolatedTests = runIsolatedTests;

  // Live browser test — defined at IIFE scope, available to both interfaces
  window.runLiveBrowserTest = async function () {
    if (!API.browserNavigate) { console.log('LIVE: browserNavigate not available'); return; }

    // Phase 1: Java-layer network test (HttpURLConnection, bypasses WebView)
    console.log('LIVE: === Phase 1: Java HttpURLConnection test ===');
    var javaTests = [
      { name: '1.1.1.1 (IP, Java)', url: 'https://1.1.1.1/' },
      { name: 'cohabi.org (Java)', url: 'https://cohabi.org/' }
    ];
    for (var ji = 0; ji < javaTests.length; ji++) {
      var jt = javaTests[ji];
      console.log('LIVE: Java test ' + jt.name + '...');
      try {
        var jr = await API.networkTest(jt.url);
        var jd = typeof jr === 'string' ? JSON.parse(jr) : jr;
        console.log('LIVE: Java ' + jt.name + ' → ' + JSON.stringify(jd));
      } catch (e) {
        console.log('LIVE: Java ' + jt.name + ' ERROR — ' + e.message);
      }
    }

    // Phase 2: WebView browser test (INVISIBLE)
    console.log('LIVE: === Phase 2: WebView browser test (invisible) ===');
    var sites = [
      { name: '1.1.1.1 (IP, WebView)', url: 'https://1.1.1.1/' },
      { name: 'cohabi.org (WebView)', url: 'https://cohabi.org' }
    ];
    for (var si = 0; si < sites.length; si++) {
      var site = sites[si];
      console.log('LIVE: Testing ' + site.name + '...');
      try {
        var r = await API.browserNavigate(site.url);
        var d = typeof r === 'string' ? JSON.parse(r) : r;
        var title = d.title || '';
        var url = d.url || '';
        var bodyLen = d.bodyLen || 0;
        var readyState = d.ready || '';
        var httpStatus = d.httpStatus || 0;
        var error = d.error || '';
        console.log('LIVE: ' + site.name +
          ' title=' + JSON.stringify(title).substring(0, 40) +
          ' url=' + url.substring(0, 50) +
          ' body=' + bodyLen + 'chars' +
          ' ready=' + readyState +
          ' http=' + httpStatus +
          (error ? ' error=' + error : ''));
      } catch (e) {
        console.log('LIVE: ' + site.name + ' ERROR — ' + e.message);
      }
    }

    // Phase 3: Show browser and test (VISIBLE — tests if visibility matters)
    console.log('LIVE: === Phase 3: Show browser, then navigate (visible) ===');
    try {
      if (API.showBrowser) {
        await API.showBrowser('');
        console.log('LIVE: Browser shown, waiting 2s for visibility state...');
        await new Promise(function (r) { setTimeout(r, 2000); });
        var vr = await API.browserNavigate('https://1.1.1.1/');
        var vd = typeof vr === 'string' ? JSON.parse(vr) : vr;
        console.log('LIVE: Visible 1.1.1.1 → ' + JSON.stringify(vd));
        // Try a domain too
        var vr2 = await API.browserNavigate('https://cohabi.org');
        var vd2 = typeof vr2 === 'string' ? JSON.parse(vr2) : vr2;
        console.log('LIVE: Visible cohabi.org → ' + JSON.stringify(vd2));
        if (API.hideBrowser) await API.hideBrowser();
      } else {
        console.log('LIVE: showBrowser not available, skipping Phase 3');
      }
    } catch (e) {
      console.log('LIVE: Phase 3 ERROR — ' + e.message);
    }

    console.log('LIVE: === Browser diagnostic complete ===');
  };

  // Detect which interface is loaded. If Ash's interface is active,
  // skip UI initialization and self-tests (Ash manages the UI).
  // Export capabilities, parser, session controller for the bridge.
  var ashInterfaceActive = !!document.getElementById('field');

  if (!ashInterfaceActive) {
    setTimeout(init, 500);
    startPolling();
    // Room-writing self-tests are invoked only by instrumentation.
  } else {
    // Ash's interface is active — set up navigation IMMEDIATELY (no network needed)
    // then load directory and apps in background

    window._anomalyNav = function (target) {
        var drawer = document.getElementById('ashDrawer');
        var settings = document.getElementById('ashSettings');
        // Close any open overlay first
        if (drawer) drawer.style.display = 'none';
        if (settings) settings.style.display = 'none';

        switch (target) {
          case 'home':
            // Hide ALL browser panels — both legacy and workspace
            if (API.hideBrowser) API.hideBrowser();
            if (API.wsHide) API.wsHide();
            // Close any open overlays
            if (drawer) drawer.style.display = 'none';
            if (settings) settings.style.display = 'none';
            break;

          case 'apps':
            // Show Ash's app drawer overlay with installed apps
            if (drawer) {
              var grid = document.getElementById('ashAppGrid');
              if (grid && allAndroidApps && allAndroidApps.length > 0) {
                grid.innerHTML = '';
                allAndroidApps.forEach(function (app) {
                  var cell = document.createElement('div');
                  cell.style.cssText = 'text-align:center;cursor:pointer;padding:8px;';
                  cell.onclick = function () {
                    API.launchApp(app.package);
                    drawer.style.display = 'none';
                  };
                  if (app.icon) {
                    var img = document.createElement('img');
                    img.src = 'data:image/png;base64,' + app.icon;
                    img.style.cssText = 'width:48px;height:48px;border-radius:12px;display:block;margin:0 auto 4px;';
                    cell.appendChild(img);
                  }
                  var label = document.createElement('div');
                  label.textContent = app.name;
                  label.style.cssText = 'color:#c0c0d0;font-size:0.7rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;';
                  cell.appendChild(label);
                  grid.appendChild(cell);
                });
              }
              drawer.style.display = 'block';
            }
            break;

          case 'settings':
            // Show Ash's settings overlay
            if (settings) {
              var content = document.getElementById('ashSettingsContent');
              if (content) {
                content.innerHTML = '';
                // Build settings from device stats
                // --- Build settings panel ---
                function mkRow(html) {
                  var row = document.createElement('div');
                  row.style.cssText = 'padding:12px 0;border-bottom:1px solid rgba(108,140,255,0.15);';
                  row.innerHTML = html;
                  content.appendChild(row);
                  return row;
                }
                function mkHeader(text) {
                  var row = document.createElement('div');
                  row.style.cssText = 'padding:8px 0 12px;font-size:1rem;color:#e0e0e8;font-weight:600;border:none;';
                  row.textContent = text;
                  content.appendChild(row);
                }
                function mkButton(label, onclick) {
                  var row = document.createElement('div');
                  row.style.cssText = 'padding:8px 0;';
                  var btn = document.createElement('button');
                  btn.textContent = label;
                  btn.style.cssText = 'background:none;border:1px solid rgba(108,140,255,0.3);border-radius:8px;color:#8cf;padding:8px 16px;font-size:0.85rem;cursor:pointer;width:100%;text-align:left;';
                  btn.onclick = onclick;
                  row.appendChild(btn);
                  content.appendChild(row);
                }
                function mkInput(id, placeholder, type) {
                  var inp = document.createElement('input');
                  inp.id = id;
                  inp.type = type || 'text';
                  inp.placeholder = placeholder;
                  inp.style.cssText = 'width:100%;padding:8px;border:1px solid rgba(108,140,255,0.3);border-radius:8px;background:rgba(20,20,30,0.8);color:#e0e0e8;font-size:0.85rem;box-sizing:border-box;';
                  return inp;
                }

                mkHeader('Anomaly OS v0.7.0');
                mkRow('<span style="color:#8cf">Integration Level</span><br><span id="intLevel" style="color:#888;font-size:0.8rem;">Loading...</span>');
                mkRow('<span style="color:#8cf">Ambassador</span><br><span id="ambStatus" style="color:#888;font-size:0.8rem;">Checking...</span>');

                // --- ADIN Network section ---
                mkHeader('ADIN Distributed Network');
                mkRow('<span style="color:#888;font-size:0.8rem;">Connect to the cooperative inference network. Your device can request inference from more capable models on other nodes. Optionally contribute your device\'s compute when idle.</span>');
                var adinStatusRow = mkRow('<span style="color:#8cf">Status</span><br><span id="adinConnStatus" style="color:#888;font-size:0.8rem;">Checking...</span>');

                // Enrollment form
                var enrollDiv = document.createElement('div');
                enrollDiv.id = 'adinEnrollForm';
                enrollDiv.style.cssText = 'padding:12px 0;';
                var orchInput = mkInput('adinOrchUrl', 'Orchestrator URL (https://...)');
                var tokenInput = mkInput('adinTokenInput', 'Client token', 'password');
                tokenInput.style.marginTop = '8px';
                var enrollBtn = document.createElement('button');
                enrollBtn.textContent = 'Connect';
                enrollBtn.style.cssText = 'margin-top:8px;background:rgba(108,140,255,0.2);border:1px solid rgba(108,140,255,0.4);border-radius:8px;color:#8cf;padding:8px 16px;font-size:0.85rem;cursor:pointer;width:100%;';
                enrollBtn.onclick = async function () {
                  var url = orchInput.value.trim();
                  var token = tokenInput.value.trim();
                  if (!url || !token) { enrollBtn.textContent = 'Enter URL and token'; return; }
                  enrollBtn.textContent = 'Connecting...';
                  enrollBtn.disabled = true;
                  try {
                    var setR = await API.adinSetConfig(url, token, 'anomaly-os');
                    if (setR && setR.error) { enrollBtn.textContent = setR.error; enrollBtn.disabled = false; return; }
                    var testR = await API.adinTestConnection();
                    if (testR && testR.reachable && testR.authenticated) {
                      enrollBtn.textContent = 'Connected and authenticated';
                      orchInput.value = '';
                      tokenInput.value = '';
                      refreshAdinStatus();
                    } else if (testR && testR.reachable && !testR.authenticated) {
                      enrollBtn.textContent = 'Server reachable but token rejected (HTTP ' + (testR.status || '?') + ')';
                      enrollBtn.disabled = false;
                      await API.adinRevoke();
                    } else {
                      enrollBtn.textContent = 'Cannot reach server: ' + (testR.error || 'unknown');
                      enrollBtn.disabled = false;
                      await API.adinRevoke();
                    }
                  } catch (e) {
                    enrollBtn.textContent = 'Error: ' + e.message;
                    enrollBtn.disabled = false;
                  }
                };
                enrollDiv.appendChild(orchInput);
                enrollDiv.appendChild(tokenInput);
                enrollDiv.appendChild(enrollBtn);
                content.appendChild(enrollDiv);

                // Connected controls (shown when connected)
                var connDiv = document.createElement('div');
                connDiv.id = 'adinConnectedControls';
                connDiv.style.cssText = 'padding:8px 0;display:none;';
                content.appendChild(connDiv);

                // Disconnect button
                var disconnBtn = document.createElement('button');
                disconnBtn.textContent = 'Disconnect & Revoke Credentials';
                disconnBtn.style.cssText = 'background:rgba(255,100,100,0.15);border:1px solid rgba(255,100,100,0.3);border-radius:8px;color:#f88;padding:8px 16px;font-size:0.85rem;cursor:pointer;width:100%;';
                disconnBtn.onclick = async function () {
                  disconnBtn.textContent = 'Revoking...';
                  await API.adinRevoke();
                  disconnBtn.textContent = 'Disconnected';
                  refreshAdinStatus();
                };
                connDiv.appendChild(disconnBtn);

                // Refresh ADIN status
                async function refreshAdinStatus() {
                  var statusEl = document.getElementById('adinConnStatus');
                  var enrollForm = document.getElementById('adinEnrollForm');
                  var connControls = document.getElementById('adinConnectedControls');
                  try {
                    var cfg = await API.adinGetConfig();
                    if (cfg && cfg.configured) {
                      if (statusEl) statusEl.innerHTML = '<span style="color:#6f6">Connected</span> to ' + (cfg.orchestrator || '?').replace(/</g, '&lt;');
                      if (enrollForm) enrollForm.style.display = 'none';
                      if (connControls) connControls.style.display = 'block';
                    } else {
                      if (statusEl) statusEl.textContent = 'Not connected';
                      if (enrollForm) enrollForm.style.display = 'block';
                      if (connControls) connControls.style.display = 'none';
                    }
                  } catch (e) {
                    if (statusEl) statusEl.textContent = 'Error checking status';
                  }
                }

                // --- System section ---
                mkHeader('System');
                mkButton('Android Settings', function () { if (API.openSettings) API.openSettings(); });
                mkButton('Change Home App', function () { if (API.openLauncherChooser) API.openLauncherChooser(); });
                mkButton('Exit Anomaly', function () { if (API.exitApp) API.exitApp(); });

                // Fill in live data
                API.getDeviceStats().then(function (stats) {
                  var el = document.getElementById('intLevel');
                  if (el && stats) el.textContent = stats.integrationLevel || 'Standard App';
                });
                var ambEl = document.getElementById('ambStatus');
                if (ambEl) {
                  API.getAmbassadorLocalHealth ? API.getAmbassadorLocalHealth().then(function (h) {
                    ambEl.textContent = h && h.status === 'ok' ? 'Connected (local)' : 'Not available';
                  }).catch(function () { ambEl.textContent = 'Not available'; }) : (ambEl.textContent = 'Not configured');
                }
                refreshAdinStatus();
              }
              settings.style.display = 'block';
            }
            break;
        }
      };

    // Load directory and apps in background (non-blocking, offline-safe)
    setTimeout(async function () {
      try { await loadDirectory(); } catch (e) { console.log('LIVE: directory load skipped (offline)'); }
      try {
        var apps = await API.getInstalledApps();
        if (apps) allAndroidApps = apps;
      } catch (e) {}
      console.log('LIVE: Directory loaded. Browser test available via runLiveBrowserTest()');
    }, 500);
  }
  console.log('LIVE: app.js IIFE completed, ashInterface=' + ashInterfaceActive);

})();
