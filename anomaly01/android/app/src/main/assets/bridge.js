// bridge.js — Anomaly01 bridge abstraction layer
//
// Security: On Android, the native bridge communicates via an origin-restricted
// WebMessage channel (not addJavascriptInterface). The channel port is delivered
// only to the main frame at the trusted origin. Subframes and other origins
// cannot access it.
//
// Falls back to addJavascriptInterface (window.Anomaly) on older WebView, and
// to simulated data in a browser for design iteration.

(function () {
  'use strict';

  // ── Message channel state ─────────────────────────────────────────
  var _port = null;         // WebMessagePort from native
  var _pending = {};        // id -> {resolve, reject, timer}
  var _nextId = 1;
  var _ready = false;
  var _readyCallbacks = [];

  // Listen for the port delivered by LauncherActivity.setupMessageChannel()
  window.addEventListener('message', function (event) {
    if (event.ports && event.ports.length > 0) {
      _port = event.ports[0];
      _port.onmessage = function (msgEvent) {
        try {
          var resp = JSON.parse(msgEvent.data);
          var id = resp.id;
          if (id && _pending[id]) {
            clearTimeout(_pending[id].timer);
            if (resp.error) {
              _pending[id].reject(new Error(resp.error));
            } else {
              _pending[id].resolve(resp.result);
            }
            delete _pending[id];
          }
        } catch (e) {
          console.error('Bridge response parse error:', e);
        }
      };
      _ready = true;
      _readyCallbacks.forEach(function (cb) { cb(); });
      _readyCallbacks = [];
    }
  });

  /**
   * Send a message to the native bridge via the origin-restricted port.
   * Returns a Promise that resolves with the result or rejects on error/timeout.
   */
  function callNativePort(method, args, timeoutMs) {
    if (!_port) return Promise.reject(new Error('No bridge port'));
    timeoutMs = timeoutMs || 10000;
    return new Promise(function (resolve, reject) {
      var id = String(_nextId++);
      var timer = setTimeout(function () {
        delete _pending[id];
        reject(new Error('Bridge timeout: ' + method));
      }, timeoutMs);
      _pending[id] = { resolve: resolve, reject: reject, timer: timer };
      _port.postMessage(JSON.stringify({ id: id, method: method, args: args || {} }));
    });
  }

  // ── Detect bridge mode ────────────────────────────────────────────
  // Priority: 1. WebMessage port (origin-restricted)
  //           2. addJavascriptInterface fallback (window.Anomaly with functions)
  //           3. Browser simulation

  var _legacyBridge = (typeof window.Anomaly !== 'undefined') &&
                      (typeof window.Anomaly.getDeviceStats === 'function');

  function isNativeAvailable() {
    return _ready || _legacyBridge;
  }

  /**
   * Call a native method — tries port first, falls back to legacy bridge.
   */
  function callNative(method, args) {
    if (_ready && _port) {
      return callNativePort(method, args);
    }
    if (_legacyBridge && window.Anomaly[method]) {
      try {
        var result = window.Anomaly[method](args ? (args.prefs || args.packageName || '') : undefined);
        return Promise.resolve(typeof result === 'string' ? JSON.parse(result) : result);
      } catch (e) {
        return Promise.resolve(typeof result === 'string' ? result : null);
      }
    }
    return null; // not native — caller uses simulation
  }

  // ── Simulated data (browser fallback) ──────────────────────────

  function simulatedStats() {
    var baseRam = 2800;
    var ramJitter = Math.floor(Math.random() * 400) - 200;
    var cpuJitter = Math.floor(Math.random() * 15) - 7;
    return {
      ram: { total: 4096, used: Math.max(1200, Math.min(3800, baseRam + ramJitter)),
             available: 4096 - Math.max(1200, Math.min(3800, baseRam + ramJitter)) },
      storage: { total: 128000, used: 87000, free: 41000 },
      battery: { level: Math.max(5, Math.min(100, 72 + Math.floor(Math.random() * 6) - 3)),
                 charging: true, temperature: 31 + Math.floor(Math.random() * 4) },
      cpu: { cores: 8, usage: Math.max(3, Math.min(95, 23 + cpuJitter)) }
    };
  }

  function simulatedApps() {
    return [
      { package: 'com.whatsapp', name: 'WhatsApp', icon: '\u{1F4AC}', iconType: 'emoji' },
      { package: 'com.google.android.youtube', name: 'YouTube', icon: '\u25B6\uFE0F', iconType: 'emoji' },
      { package: 'com.android.settings', name: 'Settings', icon: '\u2699\uFE0F', iconType: 'emoji' },
    ];
  }

  // ── Unified API ────────────────────────────────────────────────

  window.AnomalyAPI = {

    isNative: false, // updated below

    async getDeviceStats() {
      var n = callNative('getDeviceStats');
      if (n) return n;
      return simulatedStats();
    },

    async getInstalledApps() {
      var n = callNative('getInstalledApps');
      if (n) return n;
      return simulatedApps();
    },

    async launchApp(packageName) {
      if (isNativeAvailable()) {
        if (_ready && _port) return callNativePort('launchApp', { packageName: packageName });
        if (_legacyBridge) {
          try { return JSON.parse(window.Anomaly.launchApp(packageName)); }
          catch (e) { return { launched: false, error: 'Legacy bridge error' }; }
        }
      }
      return { launched: false, error: 'Not running on device', verified: 'none' };
    },

    async openUrl(url) {
      if (_ready && _port) return callNativePort('openUrl', { url: url });
      if (_legacyBridge && window.Anomaly.openUrl) { window.Anomaly.openUrl(url); return; }
      window.open(url);
    },

    async getDetailedAppList() {
      if (_ready && _port) return callNativePort('getDetailedAppList', {});
      if (_legacyBridge && window.Anomaly.getDetailedAppList) {
        try { return JSON.parse(window.Anomaly.getDetailedAppList()); }
        catch (e) { return []; }
      }
      return [];
    },

    async openAppSettings(packageName) {
      if (_ready && _port) return callNativePort('openAppSettings', { packageName: packageName });
      if (_legacyBridge && window.Anomaly.openAppSettings) { window.Anomaly.openAppSettings(packageName); return; }
    },

    async getCameraDestinations() {
      if (_ready && _port) return callNativePort('getCameraDestinations', {});
      if (_legacyBridge && window.Anomaly.getCameraDestinations) {
        try { return JSON.parse(window.Anomaly.getCameraDestinations()); }
        catch (e) { return []; }
      }
      return [];
    },

    async openCamera() {
      if (_ready && _port) return callNativePort('openCamera', {});
      if (_legacyBridge && window.Anomaly.openCamera) { window.Anomaly.openCamera(); return; }
    },

    async startVoiceInput() {
      if (_ready && _port) return callNativePort('startVoiceInput', {});
      if (_legacyBridge && window.Anomaly.startVoiceInput) { window.Anomaly.startVoiceInput(); return; }
    },

    async getAdinStatus() {
      return { connected: false, nodeId: null, tasksCompleted: 0, currentTask: null, uptime: 0 };
    },

    async getAmbassadorStatus() {
      var n = callNative('getAmbassadorStatus');
      if (n) return n;
      return { termuxInstalled: false, bridgeRunning: 'unverified', model: 'unverified', note: 'Browser simulation' };
    },

    async setResourcePrefs(prefs) {
      if (isNativeAvailable()) {
        if (_ready && _port) return callNativePort('savePreferences', { prefs: JSON.stringify(prefs) });
        if (_legacyBridge) { window.Anomaly.savePreferences(JSON.stringify(prefs)); return { success: true }; }
      }
      return { success: true };
    },

    async getStorageBreakdown() {
      var n = callNative('getStorageBreakdown');
      if (n) return n;
      return { used: 87000, available: 41000, total: 128000, detailed: false,
               note: 'Per-category breakdown requires storage access permission' };
    },

    async getNetworkType() {
      if (isNativeAvailable()) {
        if (_ready && _port) return callNativePort('getNetworkType');
        if (_legacyBridge) return window.Anomaly.getNetworkType();
      }
      return 'Unavailable';
    },

    async sendToAmbassador(message) {
      if (_ready && _port) {
        return callNativePort('sendToAmbassador', { message: message }, 35000);
      }
      if (_legacyBridge && window.Anomaly.sendToAmbassador) {
        try { return JSON.parse(window.Anomaly.sendToAmbassador(message)); }
        catch (e) { return { error: e.message, status: 'error' }; }
      }
      return { error: 'not connected', status: 'unavailable' };
    },

    async isPaired() {
      if (_ready && _port) return callNativePort('isPaired');
      if (_legacyBridge && window.Anomaly.isPaired) return window.Anomaly.isPaired();
      return false;
    },

    async unpairAmbassador() {
      if (_ready && _port) return callNativePort('unpairAmbassador');
      if (_legacyBridge && window.Anomaly.unpairAmbassador) return window.Anomaly.unpairAmbassador();
      return false;
    },

    async showPairingDialog() {
      if (_ready && _port) return callNativePort('showPairingDialog');
      if (_legacyBridge && window.Anomaly.showPairingDialog) { window.Anomaly.showPairingDialog(); return; }
      alert('Pairing requires the native Anomaly app.');
    },

    async autoPair() {
      if (_ready && _port) return callNativePort('autoPair');
      if (_legacyBridge && window.Anomaly.autoPair) {
        try { return JSON.parse(window.Anomaly.autoPair()); }
        catch (e) { return { paired: false, error: e.message }; }
      }
      return { paired: false, error: 'not native' };
    },

    async getAmbassadorLocalHealth() {
      if (_ready && _port) return callNativePort('getAmbassadorLocalHealth');
      if (_legacyBridge && window.Anomaly.getAmbassadorLocalHealth) {
        try { return JSON.parse(window.Anomaly.getAmbassadorLocalHealth()); }
        catch (e) { return { available: false }; }
      }
      return { available: false, status: 'browser' };
    },

    async startVoiceSession() {
      if (_ready && _port) return callNativePort('startVoiceSession');
      if (_legacyBridge && window.Anomaly.startVoiceSession) { window.Anomaly.startVoiceSession(); return; }
    },

    async stopVoiceSession() {
      if (_ready && _port) return callNativePort('stopVoiceSession');
      if (_legacyBridge && window.Anomaly.stopVoiceSession) { window.Anomaly.stopVoiceSession(); return; }
    },

    async speak(text) {
      if (_ready && _port) return callNativePort('speak', { text: text });
      if (_legacyBridge && window.Anomaly.speak) { window.Anomaly.speak(text); return; }
    },

    async resolveContact(name) {
      if (_ready && _port) return callNativePort('resolveContact', { name: name });
      if (_legacyBridge && window.Anomaly.resolveContact) {
        try { return JSON.parse(window.Anomaly.resolveContact(name)); }
        catch (e) { return { matches: [], count: 0 }; }
      }
      return { matches: [], count: 0, error: 'Not running on device' };
    },

    async configureInterpreter(url, token) {
      if (_ready && _port) return callNativePort('configureInterpreter', { url: url, token: token });
      return { success: false, error: 'Not native' };
    },

    async getInterpreterConfig() {
      if (_ready && _port) return callNativePort('getInterpreterConfig', {});
      return { configured: false };
    },

    async requestNodePairing(host) {
      if (_ready && _port) return callNativePort('requestNodePairing', { host: host });
      return { error: 'Not native' };
    },

    async exchangePairingCode(host, code) {
      if (_ready && _port) return callNativePort('exchangePairingCode', { host: host, code: code });
      return { error: 'Not native' };
    },

    async remoteClassify(userInput, stateJson) {
      if (_ready && _port) return callNativePort('remoteClassify', { userInput: userInput, stateJson: stateJson });
      return { update: null, error: 'Not native' };
    },

    async sendSmsDirect(phoneNumber, body, messageId) {
      if (_ready && _port) return callNativePort('sendSmsDirect', { phoneNumber: phoneNumber, body: body, messageId: messageId });
      return { success: false, error: 'Not native' };
    },

    async setDirectSmsEnabled(enabled) {
      if (_ready && _port) return callNativePort('setDirectSmsEnabled', { enabled: enabled });
      return { enabled: false };
    },

    async getDirectSmsStatus() {
      if (_ready && _port) return callNativePort('getDirectSmsStatus', {});
      return { available: false };
    },

    async clearSentIds() {
      if (_ready && _port) return callNativePort('clearSentIds', {});
      return { cleared: false };
    },

    async getSmsStatus(messageId) {
      if (_ready && _port) return callNativePort('getSmsStatus', { messageId: messageId });
      return { status: 'unknown' };
    },

    async composeSms(phoneNumber, text) {
      if (_ready && _port) return callNativePort('composeSms', { phoneNumber: phoneNumber, text: text || '' });
      if (_legacyBridge && window.Anomaly.composeSms) {
        try { return JSON.parse(window.Anomaly.composeSms(phoneNumber, text || '')); }
        catch (e) { return { success: false, error: 'SMS bridge error' }; }
      }
      return { success: false, error: 'Not running on device' };
    },

    // ── Familiarity & Execution (Room-backed persistence) ──────────

    async rememberEntity(type, spokenName, canonicalName, resolvedId, channel, metadata) {
      if (_ready && _port) return callNativePort('rememberEntity', {
        type: type, spokenName: spokenName, canonicalName: canonicalName,
        resolvedId: resolvedId, channel: channel || '', metadata: metadata || ''
      });
      return { error: 'Not native' };
    },

    async lookupFamiliar(type, spokenName) {
      if (_ready && _port) return callNativePort('lookupFamiliar', {
        type: type, spokenName: spokenName
      });
      return { found: false };
    },

    async forgetEntity(type, spokenName) {
      if (_ready && _port) return callNativePort('forgetEntity', {
        type: type, spokenName: spokenName
      });
      return { forgotten: false };
    },

    async recordExecution(messageId, objectiveId, action, recipient, body, channel, resolvedId, status) {
      if (_ready && _port) return callNativePort('recordExecution', {
        messageId: messageId, objectiveId: objectiveId, action: action,
        recipient: recipient, body: body, channel: channel || 'sms',
        resolvedId: resolvedId || '', status: status || 'pending'
      });
      return { error: 'Not native' };
    },

    async updateExecutionStatus(messageId, status, reason) {
      if (_ready && _port) return callNativePort('updateExecutionStatus', {
        messageId: messageId, status: status, reason: reason || ''
      });
      return { updated: false };
    },

    async checkDuplicate(recipient, body) {
      if (_ready && _port) return callNativePort('checkDuplicate', {
        recipient: recipient, body: body
      });
      return { isDuplicate: false };
    },

    async listFamiliar(type) {
      if (_ready && _port) return callNativePort('listFamiliar', { type: type });
      return { entities: [], count: 0 };
    },

    async updateEntity(type, spokenName, field, value) {
      if (_ready && _port) return callNativePort('updateEntity', {
        type: type, spokenName: spokenName, field: field, value: value
      });
      return { updated: false };
    },

    async addRelationship(fromType, fromSpoken, toType, toSpoken, relationType, context) {
      if (_ready && _port) return callNativePort('addRelationship', {
        fromType: fromType, fromSpoken: fromSpoken,
        toType: toType, toSpoken: toSpoken,
        relationType: relationType, context: context || 'always'
      });
      return { added: false };
    },

    async findRelationship(fromType, fromSpoken, toType, toSpoken, relationType) {
      if (_ready && _port) return callNativePort('findRelationship', {
        fromType: fromType, fromSpoken: fromSpoken,
        toType: toType, toSpoken: toSpoken,
        relationType: relationType
      });
      return { found: false };
    },

    async forgetRelationship(fromType, fromSpoken, toType, toSpoken, relationType) {
      if (_ready && _port) return callNativePort('forgetRelationship', {
        fromType: fromType, fromSpoken: fromSpoken,
        toType: toType, toSpoken: toSpoken,
        relationType: relationType
      });
      return { forgotten: false };
    },

    async getExecutionHistory(objectiveId) {
      if (_ready && _port) return callNativePort('getExecutionHistory', {
        objectiveId: objectiveId
      });
      return { records: [], count: 0 };
    },

    async adinInfer(prompt, maxTokens, model) {
      if (_ready && _port) return callNativePort('adinInfer', {
        prompt: prompt, maxTokens: maxTokens || 100, model: model || ''
      }, 35000);
      return { error: 'Not native', source: 'none' };
    },

    async cdpDispatch(agent, message) {
      if (_ready && _port) return callNativePort('cdpDispatch', {
        agent: agent, message: message
      }, 30000);
      return { error: 'Not native', status: 'error' };
    },

    async cdpRetrieve(agent) {
      if (_ready && _port) return callNativePort('cdpRetrieve', {
        agent: agent
      }, 15000);
      return { error: 'Not native', status: 'error' };
    },

    async mcpCall(tool, args) {
      if (_ready && _port) return callNativePort('mcpCall', {
        tool: tool, arguments: JSON.stringify(args || {})
      }, 20000);
      return { error: 'Not native' };
    },

    async adinHealth() {
      if (_ready && _port) return callNativePort('adinHealth', {}, 8000);
      return { reachable: false };
    },

    async showBrowser(url) {
      if (_ready && _port) return callNativePort('showBrowser', { url: url || '' });
    },

    async hideBrowser() {
      if (_ready && _port) return callNativePort('hideBrowser', {});
    },

    async browserNavigate(url) {
      if (_ready && _port) return callNativePort('browserNavigate', { url: url }, 25000);
      return { error: 'Not native' };
    },

    async browserEval(js) {
      if (_ready && _port) return callNativePort('browserEval', { js: js }, 15000);
      return null;
    },

    // ── Named browser workspaces (persistent, independent sessions) ──

    async wsNavigate(workspace, url) {
      if (_ready && _port) return callNativePort('wsNavigate', { workspace: workspace, url: url }, 25000);
      return { error: 'Not native' };
    },

    async wsEval(workspace, js) {
      if (_ready && _port) return callNativePort('wsEval', { workspace: workspace, js: js }, 15000);
      return null;
    },

    async wsPlan(workspace, steps) {
      if (_ready && _port) return callNativePort('wsPlan', {
        workspace: workspace, steps: JSON.stringify(steps)
      }, 35000);
      return { error: 'Not native', status: 'failed' };
    },

    async wsShow(workspace) {
      if (_ready && _port) return callNativePort('wsShow', { workspace: workspace });
      return false;
    },

    async wsHide() {
      if (_ready && _port) return callNativePort('wsHide', {});
      return false;
    },

    async wsInfo(workspace) {
      if (_ready && _port) return callNativePort('wsInfo', { workspace: workspace });
      return { error: 'Not native' };
    },

    async wsList() {
      if (_ready && _port) return callNativePort('wsList', {});
      return [];
    },

    async networkTest(url) {
      if (_ready && _port) return callNativePort('networkTest', { url: url }, 15000);
      return { error: 'Not native' };
    },

    async sessionCheckpoint(data) {
      if (_ready && _port) return callNativePort('sessionCheckpoint', { data: data });
      return { error: 'Not native' };
    },

    async sessionRestore() {
      if (_ready && _port) return callNativePort('sessionRestore', {});
      return null;
    },

    async sessionClear() {
      if (_ready && _port) return callNativePort('sessionClear', {});
    },

    // ── Durable Objective Queue (Room-backed) ──────────────
    async enqueueSession(sessionJson) {
      if (_ready && _port) return callNativePort('enqueueSession', { sessionJson: sessionJson });
      return { error: 'bridge not ready' };
    },
    async updateOperationResult(operationId, status, error, errorClass, resultJson, executionMessageId) {
      if (_ready && _port) return callNativePort('updateOperationResult', {
        operationId: operationId, status: status, error: error || null,
        errorClass: errorClass || null, resultJson: resultJson || null,
        executionMessageId: executionMessageId || null
      });
      return { error: 'bridge not ready' };
    },
    async cancelObjectiveById(objectiveId) {
      if (_ready && _port) return callNativePort('cancelObjectiveById', { objectiveId: objectiveId });
      return { error: 'bridge not ready' };
    },
    async cancelAllInSession(sessionId) {
      if (_ready && _port) return callNativePort('cancelAllInSession', { sessionId: sessionId });
      return { error: 'bridge not ready' };
    },
    async getActiveQueue() {
      if (_ready && _port) return callNativePort('getActiveQueue', {});
      return [];
    },
    async migrateCheckpoint() {
      if (_ready && _port) return callNativePort('migrateCheckpoint', {});
      return { migrated: false };
    },

    async adinGetConfig() {
      if (_ready && _port) return callNativePort('adinGetConfig', {});
      return { configured: false, error: 'Not native' };
    },

    async adinSetConfig(orchestrator, clientToken, clientId) {
      if (_ready && _port) return callNativePort('adinSetConfig', {
        orchestrator: orchestrator, clientToken: clientToken, clientId: clientId || 'anomaly-os'
      });
      return { error: 'Not native' };
    },

    async adinTestConnection() {
      if (_ready && _port) return callNativePort('adinTestConnection', {}, 10000);
      return { connected: false, error: 'Not native' };
    },

    async adinRevoke() {
      if (_ready && _port) return callNativePort('adinRevoke', {});
      return { error: 'Not native' };
    },

    async localBrowse(steps) {
      if (_ready && _port) return callNativePort('localBrowse', {
        steps: JSON.stringify(steps)
      }, 35000);
      return { error: 'Not native', source: 'none', status: 'failed' };
    },

    async adinBrowse(steps) {
      if (_ready && _port) return callNativePort('adinBrowse', {
        steps: JSON.stringify(steps)
      }, 35000);
      return { error: 'Not native', source: 'none' };
    },

    async openSettings() {
      if (_ready && _port) return callNativePort('openSettings', {});
      return false;
    },

    async openLauncherChooser() {
      if (_ready && _port) return callNativePort('openLauncherChooser', {});
      return false;
    },

    async getCleanupSuggestions() { return []; },
    async performCleanup(ids) { return { success: false, freedMB: 0, simulated: true }; }
  };

  // Set isNative after a tick to allow the port to arrive
  setTimeout(function () {
    window.AnomalyAPI.isNative = isNativeAvailable();
  }, 500);

  if (!_legacyBridge && !_ready) {
    window.Anomaly = window.AnomalyAPI;
  }

})();
