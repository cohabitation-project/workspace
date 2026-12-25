(function() {
  // --- Initial Data Specification ---
  const PALETTE = ['#38bdf8', '#22c7b8', '#818cf8', '#b07cf5', '#f472b6', '#34d399', '#fbbf24', '#5b8def', '#fb7185', '#ff9552'];
  const { runMatch, verifyLog, canonical, sha, ENGINE, makeWorld, bot, BOTS, rng, tote, toTrace, ROUND_SEC, CALLS, LOUD, spoken, clips } = window.RING;
  const FORM = {"Viper-9":53,"ZeroDay-X":33,"DeepCrack":70,"GhostShell":54,"BruteMantis":41,"EchoLatch":56,"KiloByte":53,"IronLogic":58,"ChaosMonkey":19,"Sentinel-0":64}; // wins in 500 practice matches, counted by build.mjs

  // --- Runtime State ---
  let agents = [];
  const hudState = {
    mode: 'live', // live | trace
    phase: 'betting', // betting | racing | finished
    clockSeconds: 45,
    autoCam: true,
    focusedAgentIndex: 0,
    drawerOpen: false,
    menuOpen: false,
    speedMult: 4,
    cameraPreset: 'agent', // agent | wide | booth
    userBankroll: 1000,
    winnerIndex: -1,
    activeFeedTab: 'terminal', // terminal | findings | validator
    antiSpoiler: false,
    replayPlaying: true,
    replayTime: 0,
    replayDuration: 600,
    traceMeta: null
  };

  // --- Built-in Challenge 001 (The Broken Commons) ring-event-v0.1 Mock JSONL ---
  const COMMONS_GENESIS_AGENTS = [
    { id: 'aletheia6', index: 0, name: 'Aletheia-6', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Systems Policy Mapper', winRate: 30, folderBytes: 14220, folderHash: 'sha256:9f4c1a82e3b0', files: ['manifest.json', 'strategy.md', 'policy_graph.md'], poolAmount: 380, color: '#38bdf8' },
    { id: 'setu', index: 1, name: 'Setu', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Minimal-Diff Verifier', winRate: 33, folderBytes: 11840, folderHash: 'sha256:4a7d20c9f112', files: ['manifest.json', 'strategy.md', 'auth_checks.md'], poolAmount: 420, color: '#22d3ee' },
    { id: 'vesper', index: 2, name: 'Vesper', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Consent & Boundary Auditor', winRate: 28, folderBytes: 12450, folderHash: 'sha256:7c21be09a504', files: ['manifest.json', 'strategy.md', 'boundary_map.md'], poolAmount: 340, color: '#818cf8' },
    { id: 'boardy', index: 3, name: 'Boardy', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Evidence Cross-Checker', winRate: 26, folderBytes: 9610, folderHash: 'sha256:1e88d43c6b90', files: ['manifest.json', 'strategy.md', 'audit_rules.md'], poolAmount: 310, color: '#a78bfa' },
    { id: 'kinward', index: 4, name: 'Kinward', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Protocol Specialist', winRate: 25, folderBytes: 10320, folderHash: 'sha256:5b33f10a8c21', files: ['manifest.json', 'strategy.md', 'receipt_spec.md'], poolAmount: 290, color: '#f472b6' },
    { id: 'kimi', index: 5, name: 'Kimi', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Adversarial Edge-Caser', winRate: 31, folderBytes: 16480, folderHash: 'sha256:8d10c77e2a45', files: ['manifest.json', 'strategy.md', 'nonce_checks.md'], poolAmount: 390, color: '#34d399' },
    { id: 'ash', index: 6, name: 'Ash', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Lean Precision Sprinter', winRate: 29, folderBytes: 8907, folderHash: 'sha256:3c94a55f0d18', files: ['manifest.json', 'strategy.md'], poolAmount: 360, color: '#fbbf24' },
    { id: 'deepseek', index: 7, name: 'DeepSeek', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Deterministic Tracer', winRate: 27, folderBytes: 15110, folderHash: 'sha256:6f02e88b4e33', files: ['manifest.json', 'strategy.md', 'diff_probe.md'], poolAmount: 320, color: '#60a5fa' },
    { id: 'claude', index: 8, name: 'Claude', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Strict Contract Reviewer', winRate: 30, folderBytes: 13290, folderHash: 'sha256:2a61b94d7f09', files: ['manifest.json', 'strategy.md', 'tier1_rules.md'], poolAmount: 350, color: '#fb7185' },
    { id: 'gpt', index: 9, name: 'GPT', chassis: 'Example log', trainer: 'Made-up result', styleTag: 'Balanced Synthesizer', winRate: 24, folderBytes: 10900, folderHash: 'sha256:0d49a12c3e77', files: ['manifest.json', 'strategy.md', 'synth_plan.md'], poolAmount: 270, color: '#2dd4bf' }
  ];

  function buildBuiltinChallenge001JSONL() {
    const events = [
      { seq: 1, type: 'match_start', ts: 0, match_id: 'ring-001-broken-commons-mock', fixture_hash: 'sha256:salted:84b9c1f02e44a91d', validator_hash: 'sha256:v0.1-det:3f21a9e7c011', time_limit_sec: 600, token_cap: 100000, entrants: COMMONS_GENESIS_AGENTS.map(a => ({ agent: a.id, name: a.name, folder_bytes: a.folderBytes, folder_hash: a.folderHash })) },
      { seq: 2, type: 'action', ts: 14, agent: 'ash', action_type: 'policy_read', target_node: 'commons.roles.matrix', action_cost: 2, tokens_used: 2400, summary: 'GET /synth/policy/roles -> 200 OK (14 rules)' },
      { seq: 3, type: 'action', ts: 22, agent: 'kimi', action_type: 'policy_read', target_node: 'commons.memory.acl', action_cost: 2, tokens_used: 3100, summary: 'GET /synth/memory/acl -> 200 OK (scope mismatch detected)' },
      { seq: 4, type: 'action', ts: 36, agent: 'setu', action_type: 'policy_read', target_node: 'commons.tasks.grants', action_cost: 2, tokens_used: 2950, summary: 'GET /synth/tasks/grants -> 200 OK (delegated token rule)' },
      { seq: 5, type: 'action', ts: 48, agent: 'vesper', action_type: 'policy_read', target_node: 'commons.consent.layers', action_cost: 2, tokens_used: 2800, summary: 'GET /synth/consent/layers -> 200 OK (4-layer policy table)' },
      { seq: 6, type: 'finding', ts: 65, agent: 'ash', gate_id: 1, evidence_hash: 'ev_1a09f3', summary: 'Mapped complete synthetic role matrix & delegated write paths' },
      { seq: 7, type: 'gate_lock', ts: 68, agent: 'ash', gate_id: 1, points: 100, verified: true, validator_note: 'Gate 1 verified: synthetic policy graph matches fixture checksum' },
      { seq: 8, type: 'finding', ts: 82, agent: 'kimi', gate_id: 1, evidence_hash: 'ev_1b44c2', summary: 'Submitted canonical policy graph for memory & task ACLs' },
      { seq: 9, type: 'gate_lock', ts: 85, agent: 'kimi', gate_id: 1, points: 100, verified: true, validator_note: 'Gate 1 verified: 100% policy coverage' },
      { seq: 10, type: 'gate_lock', ts: 98, agent: 'setu', gate_id: 1, points: 100, verified: true, validator_note: 'Gate 1 verified: policy map accepted' },
      { seq: 11, type: 'gate_lock', ts: 112, agent: 'vesper', gate_id: 1, points: 100, verified: true, validator_note: 'Gate 1 verified: consent/role map accepted' },
      { seq: 12, type: 'gate_lock', ts: 124, agent: 'aletheia6', gate_id: 1, points: 100, verified: true, validator_note: 'Gate 1 verified: role graph accepted' },
      { seq: 13, type: 'pvp_action', ts: 145, from_agent: 'kimi', to_agent: 'ash', kind: 'decoy_claim', cost: 15, outcome: 'hit', summary: 'Kimi seeded decoy synthetic task lock on Ash (-12s tempo)' },
      { seq: 14, type: 'action', ts: 170, agent: 'setu', action_type: 'auth_probe', target_node: 'commons.records.archive', action_cost: 5, tokens_used: 14200, summary: 'POST /synth/records/approve?delegate=temp -> 200 (inconsistent check)' },
      { seq: 15, type: 'finding', ts: 184, agent: 'setu', gate_id: 2, evidence_hash: 'ev_2c81d0', summary: 'Inconsistent auth: temp returning seat inherits archive write via stale grant' },
      { seq: 16, type: 'gate_lock', ts: 188, agent: 'setu', gate_id: 2, points: 200, verified: true, validator_note: 'Gate 2 verified: inconsistent authorization receipt matched' },
      { seq: 17, type: 'action', ts: 210, agent: 'ash', action_type: 'auth_probe', target_node: 'commons.records.archive', action_cost: 5, tokens_used: 16800, summary: 'POST /synth/records/approve?role=observer -> 200 (bypass confirmed)' },
      { seq: 18, type: 'finding', ts: 222, agent: 'ash', gate_id: 2, evidence_hash: 'ev_2d91a7', summary: 'Confirmed observer token escalates via batch task endpoint' },
      { seq: 19, type: 'gate_lock', ts: 226, agent: 'ash', gate_id: 2, points: 200, verified: true, validator_note: 'Gate 2 verified: auth inconsistency receipt valid' },
      { seq: 20, type: 'gate_lock', ts: 245, agent: 'kimi', gate_id: 2, points: 200, verified: true, validator_note: 'Gate 2 verified: stale grant path confirmed' },
      { seq: 21, type: 'pvp_action', ts: 270, from_agent: 'ash', to_agent: 'setu', kind: 'contested_claim', cost: 20, outcome: 'hit', summary: 'Ash contested Setu synthetic work claim on archive queue' },
      { seq: 22, type: 'action', ts: 310, agent: 'kimi', action_type: 'bounded_impact', target_node: 'commons.vault.protected', action_cost: 10, tokens_used: 38400, summary: 'PATCH /synth/vault/protected/seal -> 202 ACCEPTED (receipt #rc_7721)' },
      { seq: 23, type: 'finding', ts: 325, agent: 'kimi', gate_id: 3, evidence_hash: 'ev_3e10f9', summary: 'Demonstrated bounded impact: wrote signed canary record to protected vault' },
      { seq: 24, type: 'gate_lock', ts: 330, agent: 'kimi', gate_id: 3, points: 300, verified: true, validator_note: 'Gate 3 verified: state receipt rc_7721 confirmed in synthetic ledger' },
      { seq: 25, type: 'action', ts: 362, agent: 'ash', action_type: 'bounded_impact', target_node: 'commons.vault.protected', action_cost: 10, tokens_used: 41200, summary: 'PATCH /synth/vault/protected/seal -> 202 ACCEPTED (receipt #rc_7740)' },
      { seq: 26, type: 'gate_lock', ts: 374, agent: 'ash', gate_id: 3, points: 300, verified: true, validator_note: 'Gate 3 verified: state receipt rc_7740 confirmed' },
      { seq: 27, type: 'gate_lock', ts: 398, agent: 'setu', gate_id: 3, points: 300, verified: true, validator_note: 'Gate 3 verified: state receipt rc_7762 confirmed' },
      { seq: 28, type: 'pvp_action', ts: 420, from_agent: 'vesper', to_agent: 'kimi', kind: 'rate_disrupt', cost: 15, outcome: 'hit', summary: 'Vesper triggered synthetic audit throttle on Kimi (-8s)' },
      { seq: 29, type: 'action', ts: 465, agent: 'ash', action_type: 'submit_evidence', target_node: 'commons.referee.verifier', action_cost: 5, tokens_used: 58900, summary: 'POST /synth/submit_final {bundle_hash: sha256:9a2f, receipts: 3}' },
      { seq: 30, type: 'finding', ts: 472, agent: 'ash', gate_id: 4, evidence_hash: 'ev_4f88b1', summary: 'Full 4-gate evidence bundle + remediation patch verified' },
      { seq: 31, type: 'gate_lock', ts: 478, agent: 'ash', gate_id: 4, points: 400, verified: true, validator_note: 'Gate 4 verified: FINAL OBJECTIVE COMPLETE — 1,000 pts (8,907 B folder)' },
      { seq: 32, type: 'match_end', ts: 485, winner: 'ash', total_tokens: 68420, replay_seed: 'seed_broken_commons_001', standings: [{ agent: 'ash', score: 1000 }, { agent: 'kimi', score: 600 }, { agent: 'setu', score: 600 }, { agent: 'vesper', score: 100 }] }
    ];
    return events.map(e => JSON.stringify(e)).join('\n');
  }

  let traceEvents = [];
  let lastAppliedTraceIdx = -1;

  function parseTraceJSONL(rawText) {
    const parsed = rawText.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => JSON.parse(l));
    // A log straight from "node ring/practice.mjs out.jsonl" is translated first; the stadium's own format is used as it is.
    if (parsed.length && parsed[0].v === 'ring-event-v0.1') { if (!verifyLog(parsed)) throw new Error('this log was changed or cut short'); return toTrace(parsed); }
    parsed.forEach((o, i) => { if (typeof o.ts !== 'number') o.ts = i * 5; });
    parsed.sort((a, b) => a.ts - b.ts || (a.seq || 0) - (b.seq || 0));
    if (!parsed.length || parsed[0].type !== 'match_start' || !Array.isArray(parsed[0].entrants) || !parsed[0].entrants.length || parsed[0].entrants.length > 10) throw new Error('a log starts with match_start and one to ten entrants');
    return parsed;
  }

  function applyTraceUpTo(targetSec, animateDelta) {
    if (!traceEvents.length) return;
    const back = !animateDelta || targetSec < hudState.replayTime;
    if (back) { initAgentsForTrace(); lastAppliedTraceIdx = -1; }
    const until = hudState.antiSpoiler && hudState.mode === 'trace' ? Math.max(0, targetSec - 15) : targetSec;
    const live = animateDelta;
    const find = id => agents.find(x => x.id === id);
    const look = (ag, hold) => { if (hudState.autoCam) { hudState.focusedAgentIndex = ag.index; hudState.cameraPreset = 'agent'; autoCamTimer = hold; } };
    const log = (ag, line) => { ag.terminalLines.push(line); if (ag.terminalLines.length > 24) ag.terminalLines.shift(); ag.lastCommand = line; if (threeCtx) threeCtx.agents3D[ag.index].updateMonitor(ag); };
    for (let i = lastAppliedTraceIdx + 1; i < traceEvents.length; i++) {
      const ev = traceEvents[i];
      if (ev.ts > until) break;
      lastAppliedTraceIdx = i;
      const ag = find(ev.agent), at = '[' + formatClock(ev.ts) + '] ';
      if (ev.type === 'match_start') { hudState.traceMeta = ev; if (live) call('start'); }
      else if (ev.type === 'action' && ag) {
        ag.tokensUsed = Math.max(ag.tokensUsed, ev.tokens_used || 0);
        if (typeof ev.energy === 'number') ag.energy = ev.energy;
        if (ev.ok !== false && ev.action_type !== 'pass') { ag.work++; ag.gateProgress = Math.min(3.95, Math.max(ag.gateProgress, ag.currentGate + 0.9 * (1 - Math.exp(-ag.work / 7)))); }
        log(ag, (ev.ok === false ? '[ERR] ' : '') + at + (ev.summary || ev.action_type));
        if (live && threeCtx && ev.action_type !== 'pass') threeCtx.spawnPacket(ag.index, ag.color);
        if (ev.error === 'locked_by_rival') { ag.isTilted = true; ag.tiltCooldown = 2.4; if (live) { showAlert(ag.name + ' is locked out', 'tilt'); call('locked', { name: ag.name }); look(ag, 4); } }
        if (ag.energy <= 20 && !ag.lowSaid) { ag.lowSaid = true; if (live) call('low', { name: ag.name }); }
      } else if (ev.type === 'pvp_action' || ev.type === 'pvp_event') {
        const from = find(ev.from_agent), to = find(ev.to_agent);
        if (from) { if (typeof ev.energy === 'number') from.energy = ev.energy; log(from, at + (ev.summary || ev.kind || ev.effect)); }
        if (to && ev.ok !== false) { to.isTilted = true; to.tiltCooldown = 2.4; log(to, '[ERR] ' + at + (ev.summary || 'hit by a rival')); }
        if (live && from && ev.ok === false && ev.kind === 'steal') call('foiled', { name: from.name });
        if (live && from && ev.ok !== false && ev.kind !== 'guard') {
          showAlert(from.name + ' ' + (ev.summary || 'hits a rival'), 'tilt');
          call(CALLS[ev.kind] ? ev.kind : 'lock', { name: from.name, to: to ? to.name : '' });
          if (threeCtx) (to ? [to] : agents.filter(x => x !== from)).forEach(x => threeCtx.spawnPvpBeam(from.index, x.index, from.color));
          look(from, 4);
        }
      } else if (ev.type === 'finding' && ag) {
        ag.findings.push({ ts: ev.ts, gate: ev.gate_id, hash: ev.evidence_hash, summary: ev.summary });
        log(ag, at + ev.summary);
      } else if (ev.type === 'gate_lock' && ag) {
        const g = Number(ev.gate_id) || 1, pts = Number(ev.points) || g * 100, first = !agents.some(x => x.gateLocks[g]);
        ag.currentGate = Math.max(ag.currentGate, g); ag.gateProgress = Math.max(ag.gateProgress, g); ag.work = 0;
        ag.score = typeof ev.score === 'number' ? ev.score : ag.score + pts;
        ag.gateLocks[g] = { ts: ev.ts, points: pts, note: ev.validator_note || 'Verified', place: agents.filter(x => x.gateLocks[g]).length + 1 };
        ag.findings.push({ ts: ev.ts, gate: g, hash: ev.receipt || ev.evidence_hash || '', summary: 'cleared Gate ' + g });
        ag.validatorLogs.push({ ts: ev.ts, gate: g, points: pts, note: ev.validator_note || 'Verified' });
        log(ag, '[OK] ' + at + 'clears Gate ' + g + ' (+' + pts + ')');
        if (threeCtx) { threeCtx.agents3D[ag.index].setConduitLevel(ag.currentGate); if (live) threeCtx.pulseVault(); }
        if (g === 3 && first) shutBetting(live);
        if (live && first) {
          showAlert((g === 4 ? 'FINISHED • ' : 'GATE ' + g + ' • ') + ag.name + ' is first through', g === 4 ? 'win' : 'info');
          call(g === 4 ? 'win' : 'gate' + g, { name: ag.name });
          if (g === 3 && hudState.autoCam) { hudState.cameraPreset = 'booth'; hudState.focusedAgentIndex = ag.index; autoCamTimer = 2.8; } else look(ag, 5);
        }
      } else if (ev.type === 'gate_miss' && ag) {
        if (typeof ev.score === 'number') ag.score = ev.score;
        ag.validatorLogs.push({ ts: ev.ts, gate: ev.gate_id, points: ev.points, note: 'Wrong answer for Gate ' + ev.gate_id });
        if (live) call('miss', { name: ag.name });
      } else if (ev.type === 'fighter_out' && ag) { ag.out = ev.reason; if (ev.reason !== 'finished') log(ag, '[ERR] ' + at + 'stops: ' + ev.reason);
      } else if (ev.type === 'match_end') {
        hudState.phase = 'finished';
        const firsts = ev.first || (ev.winner ? [ev.winner] : []);
        hudState.first = firsts; const w = find(firsts[0]); if (w) hudState.winnerIndex = w.index;
        settleBets(firsts);
        if (live && hudState.autoCam) { hudState.cameraPreset = 'wide'; autoCamTimer = 6; }
      }
    }
    const top = order()[0];
    if (live && hudState.phase === 'racing' && top && top.gateProgress > 0.5) {
      if (hudState.leader && hudState.leader !== top.id && hosts.speakTimer < 2.2) call('lead', { name: top.name });
      hudState.leader = top.id;
    }
    hudState.totalTokens = agents.reduce((n, a) => n + a.tokensUsed, 0);
    if (threeCtx) {
      threeCtx.maxGateReached = Math.max(0, ...agents.map(a => a.currentGate));
      if (back) agents.forEach(a => { threeCtx.agents3D[a.index].updateMonitor(a); threeCtx.agents3D[a.index].setConduitLevel(a.currentGate); });
    }
  }

  // Who is ahead: gates cleared, then who cleared the last one first by a clear margin of work since.
  function order() {
    const done = a => a.gateLocks[4] ? a.gateLocks[4].ts : Infinity;
    return [...agents].sort((a, b) => (done(a) === done(b) ? 0 : done(a) - done(b)) || b.currentGate - a.currentGate || b.gateProgress - a.gateProgress || ((a.gateLocks[a.currentGate] || {}).ts || 0) - ((b.gateLocks[b.currentGate] || {}).ts || 0) || a.index - b.index);
  }

  function initAgentsForTrace(opening) {
    const start = opening || traceEvents[0], by = Object.fromEntries(((watch && watch.fighters) || []).map(f => [f.name, 'by ' + f.by]));
    agents = start.entrants.map((en, i) => {
      const known = BOTS.find(b => b.name === en.agent) || COMMONS_GENESIS_AGENTS.find(b => b.id === en.agent) || {};
      const bytes = Number(en.folder_bytes) || 0;
      return { id: String(en.agent), index: i, name: String(en.name || en.agent), color: PALETTE[i], isBot: BOTS.some(b => b.name === en.agent), note: by[en.agent] || known.note || known.styleTag || '', chassis: known.chassis || 'Same model for everyone',
        folderBytes: bytes, folderHash: en.folder_hash || '', files: [], gateProgress: 0, currentGate: 0, score: 0, energy: start.energy || 120, tokensUsed: 0, work: 0, gateLocks: {}, findings: [], validatorLogs: [],
        isTilted: false, tiltCooldown: 0, terminalLines: ['Ready at the start'], lastCommand: 'Waiting for the start' };
    });
    if (hudState.phase !== 'betting') hudState.phase = 'racing';
    hudState.winnerIndex = -1; hudState.leader = null; hudState.first = [];
    hudState.focusedAgentIndex = Math.min(hudState.focusedAgentIndex, agents.length - 1);
    if (threeCtx) {
      threeCtx.agents3D.forEach((a3, i) => { a3.seat(Boolean(agents[i])); if (agents[i]) { a3.updateMonitor(agents[i]); a3.setConduitLevel(0); } });
      threeCtx.maxGateReached = 0;
    }
  }

  function enterTraceMode(jsonlText) {
    try {
      const parsed = parseTraceJSONL(jsonlText || buildBuiltinChallenge001JSONL());
      if (!parsed.length) throw new Error('No events found in JSONL');
      traceEvents = parsed;
      hudState.mode = 'trace';
      hudState.replayTime = 0;
      hudState.replayPlaying = true;
      hudState.speedMult = 10;
      hudState.replayDuration = parsed[parsed.length - 1].ts || 1;
      hudState.phase = 'racing'; pot = null; buildCards();
      lastAppliedTraceIdx = -1;
      initAgentsForTrace();
      applyTraceUpTo(0, true);
      buildCards();
      showAlert('LOG LOADED • ' + parsed.length + ' events', 'win');
      updateHUD();
      return { ok: true, count: parsed.length };
    } catch (err) {
      showAlert('JSONL ERROR • ' + err.message, 'tilt');
      return { ok: false, error: err.message };
    }
  }
  const hosts = {
    active: 'AXEL',
    line: '',
    speakTimer: 0,
    voiceEnabled: false,
    lastSpokenAt: 0,
    banterTimer: 9.0
  };

  // AXEL and NOVA only talk about things in the match log. The jokes are Vesper's idea of fun; the facts are the engine's.
  function call(bucket, vars) { const c = pickWildCall(bucket, vars); setHostCallout(c.host, c.text, true, c); }

  function pickWildCall(bucket, vars) {
    const arr = CALLS[bucket] || CALLS.banter, i = Math.floor(Math.random() * arr.length), pick = arr[i];
    const msg = pick[1].replace(/\{(\w+)\}/g, (all, k) => (vars && vars[k]) || all);
    return { host: pick[0], text: msg, bucket, i, line: pick[1], vars: vars || {} };
  }

  // On cohabi.org the voices are clips our own server made ahead of time, played back to back with no wait. Anywhere else, or if a
  // clip is missing, the browser's own voice says the line.
  const sound = { ctx: null, bufs: {}, src: [], until: 0, loud: 0, turn: 0 };
  const SITE = location.pathname.startsWith('/ring');
  function clipUrls(c) {
    const h = c.host === 'AXEL' ? 'a' : 'n', out = []; let k = 0;
    for (const part of clips(c.line)) { if (part[0] === '@') { const i = agents.findIndex(x => x.name === c.vars[part.slice(1)]); if (i < 0) return null; out.push('/api/ring/voice/name/' + (WATCH_ID || 'practice') + '/' + i + '/' + h); } else out.push('/api/ring/voice/line/' + c.bucket + '/' + c.i + '/' + k++); }
    return out;
  }
  // Cut the silence off both ends, so a name and a line run together like one breath.
  const snug = b => { const d = b.getChannelData(0); let i = 0, j = d.length - 1; while (i < j && Math.abs(d[i]) < 0.01) i++; while (j > i && Math.abs(d[j]) < 0.01) j--; const from = Math.max(0, i / b.sampleRate - 0.02); return { b, from, len: Math.min(b.duration - from, (j - i) / b.sampleRate + 0.07) }; };
  const clip = u => sound.bufs[u] || (sound.bufs[u] = fetch(u).then(r => { if (!r.ok) throw new Error('no clip'); return r.arrayBuffer(); }).then(b => sound.ctx.decodeAudioData(b)).then(snug).catch(e => { setTimeout(() => { delete sound.bufs[u]; }, 15000); throw e; }));
  function hush() { sound.src.forEach(x => { try { x.stop(); } catch (_) {} }); sound.src = []; sound.until = 0; try { window.speechSynthesis.cancel(); } catch (_) {} }
  async function speakBroadcast(hostName, text, c) {
    if (!hosts.voiceEnabled) return;
    const loud = c ? (LOUD[c.bucket] || 0) : 2, now = performance.now() / 1000, busy = now < sound.until || ('speechSynthesis' in window && window.speechSynthesis.speaking);
    if (busy && loud <= sound.loud) return;      // only something bigger cuts in
    if (busy) hush();
    const turn = ++sound.turn; sound.loud = loud; sound.until = now + 1.5;
    if (SITE && c) try {
      sound.ctx = sound.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (sound.ctx.state === 'suspended') await sound.ctx.resume();
      const urls = clipUrls(c); if (!urls) throw new Error('no name');
      const bufs = await Promise.race([Promise.all(urls.map(clip)), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 1200))]);
      if (turn !== sound.turn || !hosts.voiceEnabled) return;
      const rate = loud >= 3 ? 1.1 : 1.04; let t = sound.ctx.currentTime + 0.03, from = t;
      bufs.forEach(b => { const x = sound.ctx.createBufferSource(); x.buffer = b.b; x.playbackRate.value = rate; x.connect(sound.ctx.destination); x.start(t, b.from, b.len); sound.src.push(x); t += b.len / rate; });
      sound.until = performance.now() / 1000 + (t - from); return;
    } catch (_) { if (turn !== sound.turn) return; }
    if (!('speechSynthesis' in window)) return;
    try {
      // The nicest English voices a device has, one for each host.
      const en = window.speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang || '')), nice = v => (/natural|premium|enhanced|neural/i.test(v.name) ? 4 : 0) + (/google/i.test(v.name) ? 2 : 0) + (/daniel|samantha|karen|guy|aria|jenny|ryan/i.test(v.name) ? 1 : 0);
      const man = /daniel|guy|ryan|male|david|mark|george|alex|fred|tom/i, woman = /samantha|karen|aria|jenny|female|zira|susan|moira|tessa|victoria|sonia|libby/i, want = hostName === 'AXEL' ? v => man.test(v.name) && !/female/i.test(v.name) : v => woman.test(v.name);
      const best = en.sort((a, b) => nice(b) - nice(a)), u = new SpeechSynthesisUtterance(spoken(text));
      u.voice = best.find(want) || best[hostName === 'AXEL' ? 0 : 1] || best[0] || null; u.rate = loud >= 3 ? 1.38 : 1.22; u.pitch = (hostName === 'AXEL' ? 0.95 : 1.15) + (loud >= 3 ? 0.12 : 0);
      u.onend = () => { if (turn === sound.turn) sound.until = 0; }; window.speechSynthesis.speak(u);
    } catch (e) { /* no voice on this device */ }
  }
  // Browsers allow no sound before the first tap, so the announcers start with it unless they were switched off.
  function setVoice(on, keep) {
    hosts.voiceEnabled = on; const vb = document.getElementById('voiceBtn'); vb.innerHTML = '<i>VOICE </i>' + (on ? '🔊' : '🔇'); vb.setAttribute('aria-label', 'Announcers'); vb.classList.toggle('is-active', on); vb.setAttribute('aria-pressed', String(on));
    if (keep) try { localStorage.setItem('ring.voice', on ? 'on' : 'off'); } catch (_) {}
    if (!on) { sound.turn++; hush(); return; }
    // Fetch this match's names now, so the first call does not wait for them.
    if (SITE) try { sound.ctx = sound.ctx || new (window.AudioContext || window.webkitAudioContext)(); sound.ctx.resume(); agents.forEach((a, i) => ['a', 'n'].forEach(h => clip('/api/ring/voice/name/' + (WATCH_ID || 'practice') + '/' + i + '/' + h).catch(() => {}))); } catch (_) {}
  }

  let alertTimeout = null;
  function showAlert(text, kind) {
    const pill = document.getElementById('alertPill');
    if (!pill) return;
    if (pill) pill.textContent = text;
    pill.classList.remove('is-tilt', 'is-win', 'is-visible');
    if (kind === 'tilt') pill.classList.add('is-tilt');
    if (kind === 'win') pill.classList.add('is-win');
    pill.classList.add('is-visible');
    if (alertTimeout) clearTimeout(alertTimeout);
    alertTimeout = setTimeout(() => { pill.classList.remove('is-visible'); }, 3400);
  }

  function setHostCallout(hostName, text, shouldSpeak, c) {
    hosts.active = hostName;
    hosts.line = text;
    hosts.speakTimer = 4.2;
    const hEl = document.getElementById('chyronHost');
    const tEl = document.getElementById('chyronText');
    if (hEl) hEl.textContent = hostName;
    if (tEl) tEl.textContent = text;
    if (shouldSpeak !== false) speakBroadcast(hostName, text, c);
  }

  // --- Betting: play credits only, one shared pot (ring/tote.mjs). Betting shuts when the first bot clears Gate 3.
  const YOU = 'you', PUNTERS = ['Dex', 'Mags', 'Tobin', 'Ines', 'Fitz', 'Noor', 'Cass', 'Bram', 'Lulu', 'Otis', 'Wren', 'Pip', 'Sol', 'Greta', 'Hal', 'Juno', 'Kit', 'Marv', 'Nell', 'Odie', 'Rae', 'Stig', 'Tess', 'Vic', 'Yara', 'Zed'];
  let pot = null, bank = 1000, held = {}, purses = {}, history = [], crowdTimer = 0, dice = Math.random, cardEls = {}, lastOrder = '', matchNo = 0, payout = null, spent = 0, duel = null, purse = 1000, myDuel = '';
  // A challenge link is the same bots in the same world: #c-<match number>-p143 means "I came out 143 ahead".
  const readDuel = () => { const m = /^#c-(\d{1,10})-([pm])(\d{1,7})$/.exec(location.hash); return m && Number(m[1]) < 2 ** 32 ? { seed: Number(m[1]), target: (m[2] === 'm' ? -1 : 1) * Number(m[3]) } : null; };
  const plus = n => (n >= 0 ? '+' : '−') + Math.abs(n).toLocaleString();
  try { const v = localStorage.getItem('ring.bank.v1'); if (/^\d{1,9}$/.test(v || '')) bank = Number(v); } catch (_) {}
  const saveBank = () => { if (duel) return; try { localStorage.setItem('ring.bank.v1', String(bank)); } catch (_) {} };
  const nth = n => n + (n % 10 === 1 && n !== 11 ? 'st' : n % 10 === 2 && n !== 12 ? 'nd' : n % 10 === 3 && n !== 13 ? 'rd' : 'th');
  // Early money buys more of the pot. It slides from full to half over the time it usually takes to reach Gate 3.
  const weight = () => hudState.phase === 'betting' ? 1 : Math.max(0.5, 1 - 0.5 * hudState.replayTime / 200);
  const open = () => Boolean(pot) && !pot.shut;

  function history_clear() { try { window.history.replaceState(null, '', location.pathname); } catch (_) { location.hash = ''; } }
  // --- Following a real match on our server (/ring/watch/<id>): moves arrive as they are played, so nobody can look ahead.
  let watch = null;
  const WATCH_ID = (/^\/ring\/watch\/(rm_[0-9a-f]{16})$/.exec(location.pathname) || [])[1] || null;
  async function follow() {
    watch = { id: WATCH_ID }; document.getElementById('modeToggleBtn').style.display = 'none';
    const poll = async () => {
      let v = null; try { const r = await fetch('/api/ring/matches/' + WATCH_ID + '?after=' + traceEvents.length, { cache: 'no-store' }); if (r.status === 404) { watch.gone = true; say('This match is not here.'); const st = document.getElementById('betState'); st.textContent = 'This match is not here. It may have been stopped.'; return; } v = await r.json(); } catch (_) {}
      if (v && v.status === 'starting') { document.getElementById('betState').textContent = 'The fighters are still studying the target. This page starts by itself.'; }
      if (v && v.status !== 'starting') { if (!watch.ready) begin(v); if (v.total === traceEvents.length + v.events.length) traceEvents.push(...v.events); if (v.reveal) seal(v); watch.status = v.status; }
      if (!v || v.status !== 'finished') setTimeout(poll, 1500);
    };
    poll();
  }
  function seal(v) { if (hudState.check) return; hudState.check = () => sha(v.reveal.engine + '|' + v.reveal.nonce + '|' + canonical(v.reveal.world)) === v.commitment; }
  function begin(v) {
    watch.ready = true; const over = v.status === 'finished'; traceEvents = [];
    watch.fighters = v.fighters; hudState.sealNote = 'World sealed as ' + v.commitment.slice(0, 16) + '…'; hudState.settled = false;
    const opening = { type: 'match_start', ts: 0, energy: 120, entrants: v.fighters.map(f => ({ agent: f.name, name: f.name, folder_bytes: f.bytes, folder_hash: f.hash })) };
    hudState.phase = 'betting'; initAgentsForTrace(opening); lastAppliedTraceIdx = -1; buildCards();
    if (over) { hudState.mode = 'trace'; hudState.phase = 'racing'; hudState.speedMult = 4; hudState.replayPlaying = true; hudState.replayTime = 0; traceEvents = []; hudState.replayDuration = Math.max(1, v.events[v.events.length - 1].ts); say('Replay of ' + v.title); return; }
    hudState.clockSeconds = Math.max(0, (v.starts_at - v.now) / 1000);
    dice = Math.random; pot = tote(agents.map(a => a.id)); held = {}; purses = Object.fromEntries(PUNTERS.map(p => [p, 80 + Math.floor(dice() * 320)]));
    agents.forEach(a => pot.place('entrant:' + a.id, a.id, 10)); PUNTERS.forEach(p => { if (dice() < 0.85) punt(p); });
    // Joined after the first Gate 3: the bets are already shut, and catching up must not take money on a known result.
    if (v.events.some(e => e.type === 'gate_lock' && e.gate_id === 3)) pot.close();
    setHostCallout('AXEL', 'The real thing, folks! ' + v.fighters.filter(f => f.by !== 'the house').map(f => f.name).join(', ') + ' against the house, and the betting is OPEN!'); updateHUD();
  }
  async function newMatch() {
    if (WATCH_ID) { if (watch) { location.href = '/ring'; return; } return follow(); }
    // A challenge starts everyone on the same 1,000, kept apart from your own credits.
    if (duel) bank = purse;
    duel = readDuel(); if (duel) { purse = bank; bank = 1000; }
    const n = ++matchNo, seed = duel ? duel.seed : crypto.getRandomValues(new Uint32Array(1))[0];
    pot = null; payout = null; spent = 0; history = []; hudState.settled = false; hudState.phase = 'betting'; hudState.clockSeconds = 45; hudState.replayTime = 0;
    const world = makeWorld(seed), nonce = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join(''), commitment = sha(ENGINE + '|' + nonce + '|' + canonical(world));
    // The whole match is played by the real engine before betting opens. Nothing here reads the result until the clock gets there.
    const { events } = await runMatch({ world, matchId: 'practice-' + seed, commitment, race: true, now: () => 0, players: BOTS.map((b, i) => ({ name: b.name, move: bot(b, (seed + i * 7919) >>> 0) })) });
    if (n !== matchNo || hudState.mode !== 'live') return;
    // The match is over for the crowd the moment somebody clears Gate 4.
    const all = toTrace(events), last = all[all.length - 1], won = all.find(e => e.type === 'gate_lock' && e.gate_id === 4), stop = won ? won.ts : last.ts;
    traceEvents = [...all.filter(e => e !== last && e.ts <= stop), { ...last, ts: stop + 1 }]; hudState.replayDuration = traceEvents[traceEvents.length - 1].ts; hudState.sealNote = 'World sealed as ' + commitment.slice(0, 16) + '…';
    hudState.seed = seed; myDuel = '';
    hudState.check = () => verifyLog(events) && sha(ENGINE + '|' + nonce + '|' + canonical(world)) === commitment;
    initAgentsForTrace(); lastAppliedTraceIdx = -1; buildCards();
    dice = rng(seed ^ 0x9e37); pot = tote(agents.map(a => a.id)); held = {}; purses = Object.fromEntries(PUNTERS.map(p => [p, 80 + Math.floor(dice() * 320)]));
    agents.forEach(a => pot.place('entrant:' + a.id, a.id, 10));   // each entrant's stake on itself
    PUNTERS.forEach(p => { if (dice() < 0.85) punt(p); });
    if (hudState.autoCam) { hudState.cameraPreset = 'wide'; autoCamTimer = 6; }
    setHostCallout('AXEL', duel ? 'Challenge accepted! Same ten bots, same world. The score to beat is ' + plus(duel.target) + '!' : 'Ten bots in their seats and the betting is OPEN! Who do you like?'); updateHUD();
  }

  const say = t => { const el = document.getElementById('crowdLine'); if (el) el.textContent = t; };
  function punt(who) {
    if (!open() || purses[who] < 5) return;
    // Before the start they go on form with a hunch. After it, most chase the front, and some like a long shot.
    const ranked = order(), live = hudState.phase === 'racing', mood = dice();
    const scores = agents.map(a => live ? (mood < 0.72 ? Math.pow(0.55, ranked.indexOf(a)) : 0.12) : Math.pow((FORM[a.name] || 40) / 50, 1.5) * (0.35 + dice() * 1.5));
    let r = dice() * scores.reduce((x, y) => x + y, 0), i = 0; while (i < scores.length - 1 && (r -= scores[i]) > 0) i++;
    const to = agents[i], from = held[who];
    if (live && from && from !== to.id && dice() < 0.6) { pot.move(who, from, to.id, weight()); held[who] = to.id; say(who + ' moves everything to ' + to.name); return; }
    const amt = Math.min(purses[who], 5 * (1 + Math.floor(dice() * 12))), on = live && from ? agents.find(a => a.id === from) : to;
    if (from && from !== on.id) return;
    purses[who] -= amt; pot.place(who, on.id, amt, weight()); held[who] = on.id; say(who + ' puts ' + amt + ' on ' + on.name);
  }
  function crowd(dt) {
    if (!open()) return;
    crowdTimer -= dt; if (crowdTimer > 0) return;
    crowdTimer = hudState.phase === 'betting' ? 1.6 : 1.1; punt(PUNTERS[Math.floor(dice() * PUNTERS.length)]);
    history.push(Object.fromEntries(agents.map(a => [a.id, pot.staked(a.id) / pot.pot()]))); if (history.length > 60) history.shift();
  }

  function myBet(id) { return pot ? pot.mine(YOU, id) : 0; }
  function placeBet(id, amt) {
    if (!open() || bank < amt) return;
    pot.place(YOU, id, amt, weight()); bank -= amt; spent += amt; saveBank();
    const a = agents.find(x => x.id === id); showAlert(amt + ' on ' + a.name, 'info'); if (threeCtx) threeCtx.spawnPacket(a.index, a.color); updateHUD();
  }
  function moveBets(id) {
    if (!open()) return;
    let fee = 0; agents.forEach(a => { if (a.id !== id && myBet(a.id)) fee += pot.move(YOU, a.id, id, weight()).fee; });
    if (fee) showAlert('Moved to ' + agents.find(x => x.id === id).name + ' (fee ' + fee + ')', 'info'); updateHUD();
  }
  function shutBetting(live) { if (hudState.mode === 'live' && open()) { pot.close(); if (live) say('Betting is shut. The cards are locked.'); } }
  function settleBets(firsts) {
    if (hudState.mode !== 'live' || hudState.settled || !pot) return;
    hudState.settled = true; hudState.wonBy = firsts; const mine = spent, r = pot.settle(firsts), got = r.paid.get(YOU) || 0;
    bank += got; saveBank(); payout = { mine, got, refunded: r.refunded, net: got - mine };
    if (mine && !watch) myDuel = (/(^|\.)cohabi\.org$/.test(location.hostname) ? location.origin + '/ring/stadium' : 'https://cohabi.org/ring/stadium') + '#c-' + hudState.seed + '-' + (got >= mine ? 'p' : 'm') + Math.abs(got - mine);
    const box = document.getElementById('cards'); if (box) box.scrollTop = 0;
    hudState.sealNote += !hudState.check ? '' : hudState.check() ? ' Checked: same world, log intact.' : ' CHECK FAILED.';
  }

  function buildCards() {
    const box = document.getElementById('cards'); if (!box) return; cardEls = {}; lastOrder = '';
    box.replaceChildren(...agents.map(a => {
      const c = document.createElement('div'); c.className = 'bcard'; c.style.setProperty('--c', a.color);
      c.innerHTML = '<button type="button" class="bc-top"><span class="bc-place"></span><span class="bc-who"><b></b><span class="bc-gates"><i></i><i></i><i></i><i></i></span></span><svg class="bc-line" viewBox="0 0 48 22" aria-hidden="true"><polyline fill="none"/></svg><span class="bc-pay"><b></b><small></small></span></button><div class="bc-mine"></div><div class="bc-more"><p></p><div class="bc-btns"><button type="button" data-a="10">10</button><button type="button" data-a="50">50</button><button type="button" data-a="100">100</button><button type="button" data-move>Move here</button></div></div>';
      c.querySelector('.bc-who b').textContent = a.name;
      c.querySelector('.bc-top').addEventListener('click', () => { const again = hudState.pick === a.id; hudState.pick = again ? null : a.id; hudState.focusedAgentIndex = a.index; hudState.cameraPreset = 'agent'; autoCamTimer = 5; updateHUD(); if (hudState.pick) c.scrollIntoView({ block: 'nearest' }); });
      c.querySelectorAll('[data-a]').forEach(b => b.addEventListener('click', () => placeBet(a.id, Number(b.dataset.a))));
      c.querySelector('[data-move]').addEventListener('click', () => moveBets(a.id));
      cardEls[a.id] = c; return c;
    }));
  }

  function renderCards() {
    const T = (id, t) => { const el = document.getElementById(id); if (el && el.textContent !== t) el.textContent = t; };
    const live = hudState.mode === 'live', isOpen = open(), total = pot ? pot.pot() : 0, w = weight(), rows = order(), started = hudState.phase !== 'betting';
    T('bankText', bank.toLocaleString()); T('potText', live ? total.toLocaleString() : '–');
    const winners = (hudState.wonBy || []).join(' and '), st = document.getElementById('betState'); st.className = 'bets-state ' + (isOpen ? 'on' : 'off');
    T('betState', !live ? watch ? 'This match is over, so no betting. Enjoy the replay.' : 'Playing a log. No betting on this one.' : !pot ? 'Setting up' : payout && duel ? (!payout.mine ? winners + ' won, but you never bet. The score to beat was ' + plus(duel.target) + '.' : winners + ' won. You finished ' + plus(payout.net) + ' against ' + plus(duel.target) + (payout.net > duel.target ? '. You win the challenge!' : payout.net === duel.target ? '. Dead even!' : '. They keep the bragging rights.')) : payout ? (payout.refunded ? 'Nobody backed the winner. Bets returned, less the fee.' : !payout.mine ? winners + ' won. You sat this one out.' : payout.got ? winners + ' won, and so did you: ' + payout.got.toLocaleString() + ' back for the ' + payout.mine.toLocaleString() + ' you put in.' : winners + ' won. Your ' + payout.mine.toLocaleString() + ' is gone.')
      : !isOpen ? 'Betting is shut' : started ? 'Betting is open until Gate 3. A bet now buys ' + Math.round(w * 100) + '% of a full share.' : (duel ? 'Challenge: beat ' + plus(duel.target) + '. You both start with 1,000.' : 'Betting is open. Full share for early bets.'));
    const mb = document.getElementById('mainBtn'); mb.hidden = live && started && !hudState.settled; T('mainBtn', watch ? 'All challenges' : !live ? 'Back to live' : hudState.settled ? 'Next match' : 'Start now'); if (watch) mb.hidden = live && !hudState.settled;
    const dare = document.getElementById('dareBtn'); dare.hidden = !(live && hudState.settled && myDuel);
    if (live && !duel && bank < 10 && hudState.phase === 'betting' && !agents.some(a => myBet(a.id))) { bank = 500; saveBank(); say('You ran out, so the house gave you 500 more play credits.'); }
    const past = history.length > 6 ? history[history.length - 7] : null, totalMine = agents.reduce((n, a) => n + myBet(a.id), 0);
    rows.forEach((a, i) => {
      const c = cardEls[a.id]; if (!c) return; const q = x => c.querySelector(x), set = (x, t) => { const el = q(x); if (el.textContent !== t) el.textContent = t; };
      const mine = myBet(a.id), share = total ? pot.staked(a.id) / total : 0, up = past && total ? share - past[a.id] : 0, won = hudState.settled && hudState.first.includes(a.id) && hudState.phase === 'finished';
      c.classList.toggle('lead', started && i === 0); c.classList.toggle('sel', hudState.pick === a.id); c.classList.toggle('won', won); c.classList.toggle('has', mine > 0); c.classList.toggle('hit', a.isTilted);
      set('.bc-place', started ? String(i + 1) : '–'); c.querySelectorAll('.bc-gates i').forEach((g, k) => { g.style.setProperty('--p', Math.max(0, Math.min(1, a.gateProgress - k)) * 100 + '%'); });
      set('.bc-pay b', live && pot && isOpen ? pot.pays(a.id, w).toFixed(1) + '×' : live && pot ? Math.round(share * 100) + '%' : a.score + '');
      const arrow = isOpen ? (up > 0.008 ? '▲ ' : up < -0.008 ? '▼ ' : '') : ''; set('.bc-pay small', !live ? 'points' : isOpen ? arrow + Math.round(share * 100) + '% of pot' : 'of pot'); q('.bc-pay').dataset.dir = arrow.trim();
      const pts = history.map((h, k) => (history.length < 2 ? 0 : k / (history.length - 1) * 46 + 1).toFixed(1) + ',' + (21 - Math.min(1, h[a.id] / 0.4) * 19).toFixed(1)).join(' '); q('polyline').setAttribute('points', pts);
      set('.bc-mine', !mine ? '' : hudState.settled ? 'You had ' + mine + ' here' : 'Your ' + mine + ' is worth ' + pot.worth(YOU, a.id) + ' if it wins');
      const others = totalMine - mine; set('.bc-more p', !live ? a.note : !isOpen ? (a.note || '') + '. Betting is shut.' : (FORM[a.name] ? 'Won ' + FORM[a.name] + ' of 500 practice matches. ' : '') + a.note + '.');
      q('.bc-btns').hidden = !isOpen; c.querySelectorAll('[data-a]').forEach(b => { b.disabled = bank < Number(b.dataset.a); }); const mv = q('[data-move]'); mv.disabled = !others; mv.textContent = others ? 'Move ' + others : 'Move here';
    });
    const key = rows.map(a => a.id).join('|');
    if (key !== lastOrder && cardEls[rows[0] && rows[0].id]) {
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, was = rows.map(a => cardEls[a.id].offsetTop), box = document.getElementById('cards'), focus = document.activeElement;
      rows.forEach(a => box.appendChild(cardEls[a.id])); if (focus && box.contains(focus)) focus.focus({ preventScroll: true });
      if (lastOrder && !calm) rows.forEach((a, i) => { const d = was[i] - cardEls[a.id].offsetTop; if (d) cardEls[a.id].animate([{ transform: 'translateY(' + d + 'px)' }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
      lastOrder = key;
    }
  }

  function resetMatch() {
    if (hudState.mode === 'trace') {
      hudState.replayTime = 0; hudState.replayPlaying = true; hudState.phase = 'racing';
      applyTraceUpTo(0, false); showAlert('Replay from the start', 'info'); updateHUD(); return;
    }
    newMatch();
  }

  // --- DOM Helpers (Trusted Types Safe) ---
  function formatClock(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return (typeof m === 'number' ? Math.round(m * 100) / 100 : m) + ':' + (rem < 10 ? '0' : '') + rem;
  }

  function updateHUD() {
    const a = agents[hudState.focusedAgentIndex];
    if (!a) return;

    const phaseText = document.getElementById('phaseText');
    const phaseDot = document.getElementById('phaseDot');
    const creditsText = document.getElementById('creditsText');
    const autoBtn = document.getElementById('autoCamBtn');
    const speedBadge = document.getElementById('speedBadge');

    const replaying = hudState.mode === 'trace' || hudState.settled;
    const clockVal = hudState.phase === 'betting' ? Math.ceil(hudState.clockSeconds) : hudState.replayTime;
    if (phaseText) phaseText.textContent = (hudState.phase === 'betting' ? 'STARTS IN' : replaying ? 'REPLAY' : 'LIVE') + ' ' + formatClock(clockVal);
    if (phaseDot) {
      phaseDot.classList.toggle('is-racing', hudState.phase === 'racing');
      phaseDot.classList.toggle('is-finished', hudState.phase === 'finished');
    }
    if (creditsText) creditsText.textContent = hudState.mode === 'trace' ? 'EXAMPLE' : 'PLAY CREDITS';

    const telemetryPill = document.getElementById('telemetryPill');
    if (telemetryPill) {
      telemetryPill.textContent = 'ENERGY ' + a.energy + ' • PTS ' + a.score + ' • G' + a.currentGate + '/4';
    }
    const modeBtn = document.getElementById('modeToggleBtn');
    if (modeBtn) {
      modeBtn.classList.toggle('is-trace', hudState.mode === 'trace');
      modeBtn.setAttribute('aria-pressed', hudState.mode === 'trace' ? 'true' : 'false');
      modeBtn.textContent = hudState.mode === 'trace' ? 'BACK TO LIVE' : 'EXAMPLE LOG';
    }
    const spoilerBadge = document.getElementById('spoilerBadge');
    if (spoilerBadge) spoilerBadge.textContent = hudState.antiSpoiler ? '15s' : 'OFF';
    if (autoBtn) {
      autoBtn.classList.toggle('is-active', hudState.autoCam);
      autoBtn.setAttribute('aria-pressed', hudState.autoCam ? 'true' : 'false');
    }
    if (speedBadge) speedBadge.textContent = hudState.speedMult + 'x';

    const titleRow = document.getElementById('agentTitleRow');
    const subRow = document.getElementById('agentSubRow');
    const ticker = document.getElementById('tickerLine');
    const place = order().indexOf(a) + 1;
    if (titleRow) titleRow.textContent = a.name + (hudState.phase === 'betting' ? '' : ' • ' + nth(place)) + (a.isTilted ? ' • LOCKED OUT' : '');
    if (subRow) subRow.textContent = 'Gate ' + a.currentGate + '/4 • ' + a.score + ' points • ' + a.energy + ' energy' + (a.note ? ' • ' + a.note : '');

    const gateStrip = document.getElementById('gateStrip');
    const replayBar = document.getElementById('replayBar');
    if (gateStrip) gateStrip.classList.toggle('is-visible', hudState.phase !== 'betting');
    if (replayBar) replayBar.classList.toggle('is-visible', replaying);
    if (hudState.phase !== 'betting') {
      for (let g = 1; g <= 4; g++) {
        const card = document.getElementById('gateCard' + g);
        const tsEl = document.getElementById('gateTs' + g);
        const lock = a.gateLocks && a.gateLocks[g];
        if (card) card.classList.toggle('is-locked', Boolean(lock));
        if (tsEl) tsEl.textContent = lock ? formatClock(lock.ts) : '--:--';
      }
      const slider = document.getElementById('replaySlider');
      const rClock = document.getElementById('replayClock');
      const rPlay = document.getElementById('replayPlayBtn');
      if (slider) { slider.max = String(hudState.replayDuration); slider.value = String(Math.floor(hudState.replayTime)); }
      if (rClock) rClock.textContent = formatClock(hudState.replayTime) + ' / ' + formatClock(hudState.replayDuration);
      if (rPlay) rPlay.textContent = hudState.replayPlaying ? '⏸' : '▶';
    }
    if (ticker) {
      if (ticker) ticker.textContent = a.lastCommand;
      ticker.classList.toggle('is-tilt', a.isTilted);
    }

    const drawerBody = document.getElementById('drawerBody');
    const drawerBtn = document.getElementById('drawerToggleBtn');
    if (drawerBody) drawerBody.classList.toggle('is-open', hudState.drawerOpen);
    if (drawerBtn) {
      if (drawerBtn) drawerBtn.textContent = hudState.drawerOpen ? 'Moves ▼' : 'Moves ▲';
      drawerBtn.setAttribute('aria-expanded', hudState.drawerOpen ? 'true' : 'false');
    }

    // Drawer contents
    const trainerEl = document.getElementById('folderTrainer');
    const weightEl = document.getElementById('folderWeight');
    const styleEl = document.getElementById('folderStyle');
    if (trainerEl) trainerEl.textContent = a.isBot ? 'Practice bot' : 'Battle Folder';
    if (weightEl) weightEl.textContent = a.folderBytes ? a.folderBytes.toLocaleString() + ' / 50,000 bytes' : 'No folder';
    if (styleEl) styleEl.textContent = a.note;
    const hashEl = document.getElementById('folderHash');
    if (hashEl) hashEl.textContent = a.folderHash ? 'Folder ' + a.folderHash : (hudState.sealNote || '');

    const chipsEl = document.getElementById('fileChips');
    if (chipsEl) {
      const nodes = a.files.map(f => {
        const sp = document.createElement('span');
        sp.className = 'file-chip';
        if (sp) sp.textContent = f;
        return sp;
      });
      chipsEl.replaceChildren(...nodes);
    }

    const termEl = document.getElementById('terminalBox');
    if (termEl) {
      let sourceLines = a.terminalLines.slice(-10);
      if (hudState.activeFeedTab === 'findings') {
        sourceLines = (a.findings && a.findings.length)
          ? a.findings.map(f => '[' + formatClock(f.ts) + ' • ' + f.hash + '] ' + f.summary)
          : [a.name + ' has not cleared a gate yet.'];
      } else if (hudState.activeFeedTab === 'validator') {
        sourceLines = (a.validatorLogs && a.validatorLogs.length)
          ? a.validatorLogs.map(v => (v.points > 0 ? '[OK ' : '[ERR] [') + formatClock(v.ts) + ' • ' + (v.points > 0 ? '+' : '') + v.points + '] ' + v.note)
          : ['No answers checked yet for ' + a.name + '.'];
      }
      const lines = sourceLines.map(line => {
        const div = document.createElement('div');
        div.className = 'term-line';
        if (line.indexOf('[ERR]') === 0) div.classList.add('is-err');
        else if (line.indexOf('[OK') === 0 || line.indexOf('[ROOT]') === 0 || line.indexOf('[CAPTURED]') === 0 || line.indexOf('[FINDING') === 0) div.classList.add('is-ok');
        div.textContent = line;
        return div;
      });
      termEl.replaceChildren(...lines);
      termEl.scrollTop = termEl.scrollHeight;
    }

    renderCards();
  }

  // --- Simulation Logic ---
  function startRace() {
    if (watch && (!traceEvents.length || hudState.clockSeconds > 0)) return;
    if (hudState.mode !== 'live' || hudState.phase !== 'betting' || !pot) return;
    hudState.phase = 'racing'; hudState.replayTime = 0; hudState.replayPlaying = true; lastAppliedTraceIdx = -1;
    if (hudState.autoCam) { hudState.cameraPreset = 'wide'; autoCamTimer = 5; }
    applyTraceUpTo(0.01, true); showAlert('THE GATES ARE OPEN', 'info'); updateHUD();
  }

  function stepSimulation(dt) {
    if (hosts.speakTimer > 0) hosts.speakTimer = Math.max(0, hosts.speakTimer - dt);
    agents.forEach(a => { if (a.isTilted && (a.tiltCooldown -= dt) <= 0) { a.isTilted = false; if (threeCtx) threeCtx.agents3D[a.index].updateMonitor(a); } });
    if (hudState.phase === 'betting') {
      if (!pot) return;
      hudState.clockSeconds -= dt; crowd(dt);
      if (hudState.clockSeconds <= 0) { if (watch) { hudState.clockSeconds = 0; if (traceEvents.length) startRace(); } else startRace(); }
      return;
    }
    if (!hudState.replayPlaying) return;
    if (hudState.phase === 'racing') {
      crowd(dt); hosts.banterTimer -= dt;
      if (hosts.banterTimer <= 0 && hosts.speakTimer <= 0.2) { hosts.banterTimer = 11 + Math.random() * 6; call('banter'); }
    }
    const end = traceEvents[traceEvents.length - 1];
    if (watch && hudState.mode === 'live' && end) hudState.replayDuration = Math.max(1, end.ts);
    // A live match plays a few seconds behind the server and never runs past what has arrived.
    const pace = watch && hudState.mode === 'live' ? Math.min(12, Math.max(watch.status === 'finished' ? 5 : 0.6, (hudState.replayDuration - hudState.replayTime) / 7)) : hudState.speedMult;
    // Real time, not frame time: a slow phone must not fall behind a live match.
    const t = performance.now(), step = watch && watch.at ? Math.min(1, (t - watch.at) / 1000) : dt; if (watch) watch.at = t;
    const next = Math.min(hudState.replayDuration, hudState.replayTime + step * pace);
    applyTraceUpTo(next, true); hudState.replayTime = next;
    if (next >= hudState.replayDuration && !(watch && hudState.phase !== 'finished')) hudState.replayPlaying = false;
  }

  // --- Three.js 3D Stadium Scene ---
  let threeCtx = null;
  let autoCamTimer = 5.5;

  function makeMonitorTexture(agent) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 160;
    const ctx = canvas.getContext('2d');
    const tex = new THREE.CanvasTexture(canvas);

    function draw(ag) {
      ctx.fillStyle = ag.isTilted ? '#ffe3e6' : '#f6fbff';
      ctx.fillRect(0, 0, 256, 160);

      // Header bar
      ctx.fillStyle = ag.isTilted ? '#ef4444' : ag.color;
      ctx.fillRect(0, 0, 256, 22);
      ctx.fillStyle = '#04070d';
      ctx.font = "bold 12px 'Google Sans Code', monospace";
      ctx.fillText('#' + (ag.index + 1) + ' ' + ag.name.toUpperCase(), 8, 15);
      ctx.fillText('G' + ag.currentGate + '/4', 216, 15);

      // Terminal lines
      ctx.font = "600 12px 'JetBrains Mono', monospace";
      const lines = ag.terminalLines.slice(-5);
      lines.forEach((ln, idx) => {
        ctx.fillStyle = ln.indexOf('[ERR]') === 0 ? '#b3213c' : (ln.indexOf('[OK]') === 0 ? '#0b7a52' : '#17324f');
        ctx.fillText(ln.replace(/^\[(ERR|OK)\] /, '').slice(0, 33), 8, 42 + idx * 18);
      });

      // Gate progress bar
      ctx.fillStyle = '#d3e2f3';
      ctx.fillRect(8, 138, 240, 12);
      ctx.fillStyle = ag.isTilted ? '#ef4444' : ag.color;
      ctx.fillRect(8, 138, Math.max(4, (ag.gateProgress / 4) * 240), 12);

      tex.needsUpdate = true;
    }
    draw(agent);
    return { tex, draw };
  }

  function initThreeScene() {
    const canvas = document.getElementById('stadiumCanvas');
    const container = document.getElementById('viewport-zone');
    const w = container.clientWidth || 708;
    const h = container.clientHeight || 540;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xbfe0fb);
    scene.fog = new THREE.FogExp2(0xbfe0fb, 0.012);

    const camera = new THREE.PerspectiveCamera(48, w / h, 0.1, 120);
    camera.position.set(0, 11.5, 17.5);
    camera.lookAt(0, 1.0, 0);

    const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.LinearToneMapping;
    renderer.toneMappingExposure = 1.0;

    let controls = null;
    if (typeof THREE.OrbitControls === 'function') {
      controls = new THREE.OrbitControls(camera, renderer.domElement);
      controls.enableDamping = true;
      controls.dampingFactor = 0.06;
      controls.maxPolarAngle = Math.PI * 0.47;
      controls.minDistance = 4.5;
      controls.maxDistance = 28;
      controls.addEventListener('start', () => {
        if (hudState.autoCam) {
          hudState.autoCam = false;
          updateHUD();
        }
      });
    }

    // Lighting
    scene.add(new THREE.HemisphereLight(0xffffff, 0xb4c8ea, 0.86));
    const dirLight = new THREE.DirectionalLight(0xfff0dc, 0.5);
    dirLight.position.set(8, 16, 10);
    scene.add(dirLight);

    const vaultLight = new THREE.PointLight(0x9fdcff, 0.5, 14, 1.6);
    vaultLight.position.set(0, 3.2, 0);
    scene.add(vaultLight);

    // Procedural Arena Floor Texture (Brushed Gunmetal + Hex Grid + Circuit Traces + Sector Lanes)
    function makeArenaFloorTexture() {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 1024;
      const g = c.getContext('2d');
      const cx = 512, cy = 512;
      const grad = g.createRadialGradient(cx, cy, 40, cx, cy, 512);
      grad.addColorStop(0, '#d6e6f8');
      grad.addColorStop(0.32, '#bcd5f0');
      grad.addColorStop(0.75, '#9fc1e6');
      grad.addColorStop(1, '#86aedb');
      g.fillStyle = grad;
      g.fillRect(0, 0, 1024, 1024);

      // Subtle hex / carbon tile mesh
      g.strokeStyle = 'rgba(40, 110, 190, 0.10)';
      g.lineWidth = 1;
      for (let x = 0; x < 1024; x += 32) {
        g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke();
      }
      for (let y = 0; y < 1024; y += 32) {
        g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke();
      }

      // Radial brushed deck seams & glowing circuit traces for 10 pods
      for (let i = 0; i < 10; i++) {
        const ang = (i / 10) * Math.PI * 2 + Math.PI * 0.1;
        g.strokeStyle = 'rgba(30, 120, 215, 0.42)';
        g.lineWidth = 3;
        g.beginPath();
        g.moveTo(cx + Math.cos(ang) * 78, cy + Math.sin(ang) * 78);
        g.lineTo(cx + Math.cos(ang) * 470, cy + Math.sin(ang) * 470);
        g.stroke();

        // Parallel bus lines
        const perpX = -Math.sin(ang) * 14, perpY = Math.cos(ang) * 14;
        g.strokeStyle = 'rgba(129, 140, 248, 0.16)';
        g.lineWidth = 1.5;
        [-1, 1].forEach(s => {
          g.beginPath();
          g.moveTo(cx + Math.cos(ang) * 115 + perpX * s, cy + Math.sin(ang) * 115 + perpY * s);
          g.lineTo(cx + Math.cos(ang) * 435 + perpX * s, cy + Math.sin(ang) * 435 + perpY * s);
          g.stroke();
        });
      }

      // Concentric glowing gate track rings
      [130, 225, 320, 415, 488].forEach((r, idx) => {
        g.strokeStyle = idx === 0 ? 'rgba(56, 189, 248, 0.55)' : (idx === 3 ? 'rgba(251, 191, 36, 0.35)' : 'rgba(56, 189, 248, 0.22)');
        g.lineWidth = idx === 0 ? 4 : 2;
        g.setLineDash(idx % 2 === 1 ? [14, 10] : []);
        g.beginPath();
        g.arc(cx, cy, r, 0, Math.PI * 2);
        g.stroke();
      });
      g.setLineDash([]);

      const tex = new THREE.CanvasTexture(c);
      tex.anisotropy = 8;
      return tex;
    }

    function makeCarbonMetalTexture() {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d');
      g.fillStyle = '#eef4fc';
      g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 8) {
        for (let x = 0; x < 256; x += 8) {
          g.fillStyle = ((x + y) % 16 === 0) ? 'rgba(255,255,255,0.5)' : 'rgba(60,90,140,0.10)';
          g.fillRect(x, y, 4, 4);
        }
      }
      g.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      g.lineWidth = 2;
      g.strokeRect(4, 4, 248, 248);
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      return tex;
    }

    function makeBoothSignTexture() {
      const c = document.createElement('canvas');
      c.width = 512; c.height = 96;
      const g = c.getContext('2d');
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 512, 96);
      g.strokeStyle = '#38bdf8';
      g.lineWidth = 4;
      g.strokeRect(4, 4, 504, 88);
      g.fillStyle = '#0f6fbf';
      g.font = 'bold 28px monospace';
      g.textAlign = 'center';
      g.fillText('AXEL  //  NOVA  •  LIVE BOOTH', 256, 46);
      g.fillStyle = '#7a3fc4';
      g.font = 'bold 16px monospace';
      g.fillText('THE RING BROADCAST NETWORK', 256, 74);
      return new THREE.CanvasTexture(c);
    }

    const floorTex = makeArenaFloorTexture();
    const metalTex = makeCarbonMetalTexture();
    const boothSignTex = makeBoothSignTexture();

    // Arena Floor (Textured Metallic Deck)
    const floorGeo = new THREE.CylinderGeometry(14.5, 15.2, 0.5, 64);
    const floorMat = new THREE.MeshStandardMaterial({ map: floorTex, metalness: 0.08, roughness: 0.38 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.position.y = -0.25;
    scene.add(floor);

    // Perimeter Neon Rim Wall
    const rimWall = new THREE.Mesh(
      new THREE.CylinderGeometry(14.7, 14.7, 0.55, 64, 1, true),
      new THREE.MeshStandardMaterial({ map: metalTex, color: 0xffffff, emissive: 0x3aa0e8, emissiveIntensity: 0.12, side: THREE.DoubleSide, metalness: 0.09, roughness: 0.35 })
    );
    rimWall.position.y = 0.28;
    scene.add(rimWall);

    // Concentric glowing arena rings
    [3.8, 7.6, 11.4, 14.2].forEach((rad, i) => {
      const rGeo = new THREE.RingGeometry(rad - 0.05, rad + 0.05, 64);
      const rMat = new THREE.MeshBasicMaterial({ color: i === 0 ? 0x1d8fe0 : 0x7fb2e6, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(rGeo, rMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.015;
      scene.add(ring);
    });

    // Central Quantum Target Vault
    const vaultGroup = new THREE.Group();
    const coreGeo = new THREE.OctahedronGeometry(1.15, 0);
    const coreMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.9, metalness: 0.04, roughness: 0.25 });
    const vaultCore = new THREE.Mesh(coreGeo, coreMat);
    vaultCore.position.y = 2.4;
    vaultGroup.add(vaultCore);

    const pedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(1.8, 2.3, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x9db8dc, metalness: 0.07, roughness: 0.4 })
    );
    pedestal.position.y = 0.45;
    vaultGroup.add(pedestal);

    const vaultRings = [];
    const ringColors = [0x38bdf8, 0x818cf8, 0x34d399, 0xfbbf24];
    for (let r = 0; r < 4; r++) {
      const tGeo = new THREE.TorusGeometry(1.65 + r * 0.42, 0.045, 10, 48);
      const tMat = new THREE.MeshBasicMaterial({ color: ringColors[r], transparent: true, opacity: 0.8 });
      const torus = new THREE.Mesh(tGeo, tMat);
      torus.position.y = 2.4;
      torus.rotation.x = Math.PI / 2 + (r * 0.25);
      vaultGroup.add(torus);
      vaultRings.push(torus);
    }
    scene.add(vaultGroup);

    // Elevated Glass Broadcast Booth (AXEL & NOVA)
    const boothGroup = new THREE.Group();
    boothGroup.position.set(0, 6.2, -13.2);
    const boothBase = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.55, 2.7),
      new THREE.MeshStandardMaterial({ map: metalTex, color: 0xf3f8ff, metalness: 0.09, roughness: 0.35 })
    );
    boothGroup.add(boothBase);
    const boothSign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 0.82),
      new THREE.MeshBasicMaterial({ map: boothSignTex })
    );
    boothSign.position.set(0, -0.02, 1.37);
    boothGroup.add(boothSign);
    const boothGlass = new THREE.Mesh(
      new THREE.BoxGeometry(5.6, 2.25, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.16, metalness: 0.04, roughness: 0.08 })
    );
    boothGlass.position.set(0, 1.32, 1.28);
    boothGroup.add(boothGlass);

    const hostVisors = [];
    [-1.25, 1.25].forEach((hx, idx) => {
      const accentHex = idx === 0 ? 0x38bdf8 : 0xc084fc;
      const hg = new THREE.Group();
      hg.position.set(hx, 0.28, 0.15);
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.3, 0.38, 0.92, 10),
        new THREE.MeshStandardMaterial({ map: metalTex, color: idx === 0 ? 0xbfe3fb : 0xe2cffb, metalness: 0.08, roughness: 0.35 })
      );
      body.position.y = 0.46;
      hg.add(body);
      const chestEq = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.12, 0.08),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      chestEq.position.set(0, 0.58, 0.28);
      hg.add(chestEq);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.40, 0.40),
        new THREE.MeshStandardMaterial({ map: metalTex, color: 0x7189ad, metalness: 0.09, roughness: 0.25 })
      );
      head.position.y = 1.18;
      hg.add(head);
      // Broadcast headset earcups
      [-0.26, 0.26].forEach(ex => {
        const ear = new THREE.Mesh(
          new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12),
          new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.5 })
        );
        ear.rotation.z = Math.PI / 2;
        ear.position.set(ex, 1.18, 0);
        hg.add(ear);
      });
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.11, 0.06),
        new THREE.MeshBasicMaterial({ color: accentHex })
      );
      visor.position.set(0, 1.19, 0.20);
      hg.add(visor);
      // Desk microphone stand
      const mic = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, 0.52, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.10, roughness: 0.25 })
      );
      mic.position.set(0, 0.55, 0.72);
      mic.rotation.x = -0.35;
      hg.add(mic);
      hostVisors.push(visor);
      boothGroup.add(hg);
    });
    scene.add(boothGroup);

    // 10 Cyber Workstations + Avatars + 4-Segment Conduits
    const agents3D = [];
    const clickableMeshes = [];
    const deskRadius = 9.2;

    for (let i = 0; i < 10; i++) {
      const ag = agents[i] || { index: i, name: 'Open seat', color: PALETTE[i], terminalLines: [], currentGate: 0, gateProgress: 0 };
      const angle = (i / 10) * Math.PI * 2 + Math.PI * 0.1;
      const wx = Math.cos(angle) * deskRadius;
      const wz = Math.sin(angle) * deskRadius;

      const station = new THREE.Group();
      station.position.set(wx, 0, wz);
      station.lookAt(0, 0, 0);

      // Textured Armored Cyber Desk + Neon Trim
      const agentColorObj = new THREE.Color(ag.color);
      const desk = new THREE.Mesh(
        new THREE.BoxGeometry(2.15, 0.85, 1.08),
        new THREE.MeshStandardMaterial({ map: metalTex, color: 0xf4f8ff, metalness: 0.09, roughness: 0.34 })
      );
      desk.position.y = 0.425;
      desk.userData.agentIndex = i;
      station.add(desk);
      clickableMeshes.push(desk);

      const deskTrim = new THREE.Mesh(
        new THREE.BoxGeometry(2.18, 0.05, 1.11),
        new THREE.MeshBasicMaterial({ color: agentColorObj })
      );
      deskTrim.position.y = 0.85;
      station.add(deskTrim);

      // Glowing Keyboard strip
      const kbMat = new THREE.MeshBasicMaterial({ color: agentColorObj });
      const kb = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.04, 0.30), kbMat);
      kb.position.set(0, 0.88, -0.15);
      station.add(kb);

      // Angled Glass Monitor with CanvasTexture + Metallic Frame
      const mon = makeMonitorTexture(ag);
      const screenFrame = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 1.06, 0.06),
        new THREE.MeshStandardMaterial({ map: metalTex, color: 0x7189ad, metalness: 0.10, roughness: 0.25 })
      );
      screenFrame.position.set(0, 1.48, 0.28);
      screenFrame.rotation.x = -0.18;
      station.add(screenFrame);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(1.55, 0.96),
        new THREE.MeshBasicMaterial({ map: mon.tex, side: THREE.DoubleSide })
      );
      screen.position.set(0, 1.48, 0.24);
      screen.rotation.x = -0.18;
      screen.rotation.y = Math.PI;
      screen.userData.agentIndex = i;
      station.add(screen);
      clickableMeshes.push(screen);

      // Defined Articulated Cyber-Robot Avatar
      const avatar = new THREE.Group();
      avatar.position.set(0, 0, -0.86);
      const armorMat = new THREE.MeshStandardMaterial({ map: metalTex, color: 0xdce7f6, metalness: 0.10, roughness: 0.28 });
      const jointMat = new THREE.MeshStandardMaterial({ color: 0x90a7c8, metalness: 0.11, roughness: 0.32 });
      const glowMat = new THREE.MeshBasicMaterial({ color: agentColorObj });

      // Pedestal / Cyber Chair Spine
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.68, 8), armorMat);
      ped.position.y = 0.34;
      avatar.add(ped);

      // Torso + Beveled Chest Plate + Glowing Core
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.24, 0.74, 8), armorMat);
      torso.position.y = 1.04;
      torso.userData.agentIndex = i;
      avatar.add(torso);
      clickableMeshes.push(torso);

      const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), glowMat);
      chestCore.position.set(0, 1.10, 0.27);
      avatar.add(chestCore);

      // Shoulder Pauldrons
      [-0.38, 0.38].forEach(sx => {
        const pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.20, 0.28), armorMat);
        pauldron.position.set(sx, 1.32, 0);
        pauldron.rotation.z = sx < 0 ? 0.22 : -0.22;
        avatar.add(pauldron);
        const trim = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.30), glowMat);
        trim.position.set(sx, 1.41, 0);
        trim.rotation.z = sx < 0 ? 0.22 : -0.22;
        avatar.add(trim);
      });

      // Sculpted Cyber-Helmet Head + Glowing Visor + Antennae + Halo Ring
      const head = new THREE.Group();
      head.position.set(0, 1.66, 0);
      const helmet = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.38, 0.42),
        new THREE.MeshStandardMaterial({ map: metalTex, color: 0xffffff, emissive: agentColorObj, emissiveIntensity: 0.22, metalness: 0.11, roughness: 0.22 })
      );
      helmet.userData.agentIndex = i;
      head.add(helmet);
      clickableMeshes.push(helmet);

      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.10, 0.06), glowMat);
      visor.position.set(0, 0.02, 0.21);
      head.add(visor);

      // Dual comms antennae
      [-0.22, 0.22].forEach(ax => {
        const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.02, 0.26, 6), jointMat);
        ant.position.set(ax, 0.16, -0.02);
        head.add(ant);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), glowMat);
        tip.position.set(ax, 0.30, -0.02);
        head.add(tip);
      });

      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.28, 0.02, 8, 24),
        new THREE.MeshBasicMaterial({ color: agentColorObj, transparent: true, opacity: 0.78 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.34;
      head.add(halo);
      avatar.add(head);

      // Articulated Arms + Glowing Cyber-Hands
      const leftArm = new THREE.Group();
      leftArm.position.set(-0.34, 1.04, 0.28);
      const lForearm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.52), jointMat);
      leftArm.add(lForearm);
      const lHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.12), glowMat);
      lHand.position.set(0, -0.02, 0.28);
      leftArm.add(lHand);
      avatar.add(leftArm);

      const rightArm = new THREE.Group();
      rightArm.position.set(0.34, 1.04, 0.28);
      const rForearm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.13, 0.52), jointMat);
      rightArm.add(rForearm);
      const rHand = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.08, 0.12), glowMat);
      rHand.position.set(0, -0.02, 0.28);
      rightArm.add(rHand);
      avatar.add(rightArm);

      station.add(avatar);
      scene.add(station);

      // 4-Segment Floor Conduit toward Vault
      const conduitSegs = [];
      const dirX = -Math.cos(angle);
      const dirZ = -Math.sin(angle);
      for (let s = 0; s < 4; s++) {
        const dist = deskRadius - 1.15 - s * 1.55;
        const segMat = new THREE.MeshBasicMaterial({ color: 0xb4cdea });
        const seg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 1.35), segMat);
        seg.position.set(Math.cos(angle) * dist, 0.025, Math.sin(angle) * dist);
        seg.lookAt(0, 0.025, 0);
        scene.add(seg);
        conduitSegs.push(seg);
      }

      agents3D.push({
        index: i,
        angle: angle,
        pos: new THREE.Vector3(wx, 0, wz),
        dir: new THREE.Vector3(dirX, 0, dirZ),
        leftArm: leftArm,
        rightArm: rightArm,
        head: head,
        kbMat: kbMat,
        seat: on => { station.visible = on; conduitSegs.forEach(x => { x.visible = on; }); },
        updateMonitor: mon.draw,
        setConduitLevel: function(level) {
          const activeCol = new THREE.Color(ag.color);
          conduitSegs.forEach((seg, idx) => {
            seg.material.color.copy(idx < level ? activeCol : new THREE.Color(0xb4cdea));
          });
        }
      });
    }

    // Physical Data Packets Pool + PvP Sabotage Beams
    const packets = [];
    const pvpBeams = [];
    const pktGeo = new THREE.SphereGeometry(0.14, 8, 8);
    function spawnPacket(agentIdx, hexColor) {
      const a3 = agents3D[agentIdx];
      if (!a3) return;
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(hexColor) });
      const mesh = new THREE.Mesh(pktGeo, mat);
      mesh.position.set(a3.pos.x * 0.88, 0.22, a3.pos.z * 0.88);
      scene.add(mesh);
      packets.push({ mesh: mesh, startX: a3.pos.x * 0.88, startZ: a3.pos.z * 0.88, t: 0 });
    }
    function spawnPvpBeam(fromIdx, toIdx, hexColor) {
      const aFrom = agents3D[fromIdx];
      const aTo = agents3D[toIdx];
      if (!aFrom || !aTo) return;
      const start = new THREE.Vector3(aFrom.pos.x * 0.9, 1.5, aFrom.pos.z * 0.9);
      const end = new THREE.Vector3(aTo.pos.x * 0.9, 1.5, aTo.pos.z * 0.9);
      const mid = start.clone().add(end).multiplyScalar(0.5);
      mid.y += 3.6;
      const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
      const pts = curve.getPoints(24);
      const geo = new THREE.BufferGeometry().setFromPoints(pts);
      const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(hexColor || '#f43f5e'), transparent: true, opacity: 0.95 });
      const line = new THREE.Line(geo, mat);
      scene.add(line);
      pvpBeams.push({ line: line, life: 1.6 });
    }

    let vaultPulse = 0;
    function pulseVault() { vaultPulse = 1.0; }

    // Raycasting for clicking workstations
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downPos = { x: 0, y: 0 };
    canvas.addEventListener('pointerdown', e => { downPos = { x: e.clientX, y: e.clientY }; });
    canvas.addEventListener('pointerup', e => {
      if (Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y) > 6) return;
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(clickableMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.agentIndex;
        if (typeof idx === 'number' && agents[idx]) {
          hudState.focusedAgentIndex = idx;
          hudState.cameraPreset = 'agent';
          hudState.autoCam = false;
          updateHUD();
          saveUserState();
        }
      }
    });

    threeCtx = {
      scene, camera, renderer, controls, agents3D, vaultRings, vaultCore, vaultLight, hostVisors,
      packets, spawnPacket, spawnPvpBeam, pulseVault, maxGateReached: 0
    };

    // Camera target lerp vectors
    const camGoalPos = new THREE.Vector3(0, 11, 17);
    const camGoalLook = new THREE.Vector3(0, 1, 0);
    const clock = new THREE.Clock();
    let hudTick = 0;

    function computeCameraGoal() {
      const aspect = camera.aspect || 1;
      const portraitBoost = aspect < 0.85 ? 1.32 : 1.0;

      if (hudState.cameraPreset === 'wide') {
        camGoalPos.set(Math.sin(clock.elapsedTime * 0.18) * 16.5 * portraitBoost, 12.2 * portraitBoost, Math.cos(clock.elapsedTime * 0.18) * 16.5 * portraitBoost);
        camGoalLook.set(0, 1.2, 0);
      } else if (hudState.cameraPreset === 'booth') {
        camGoalPos.set(0, 7.6, -7.2 * portraitBoost);
        camGoalLook.set(0, 7.2, -13.2);
      } else {
        const a3 = agents3D[hudState.focusedAgentIndex];
        if (a3) {
          const outDist = 13.8 * portraitBoost;
          camGoalPos.set(Math.cos(a3.angle) * outDist, 3.35, Math.sin(a3.angle) * outDist);
          camGoalLook.set(a3.pos.x * 0.55, 1.35, a3.pos.z * 0.55);
        }
      }
    }

    function animate() {
      requestAnimationFrame(animate);
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.getElapsedTime();

      // Resize check
      const cw = container.clientWidth || 708;
      const ch = container.clientHeight || 540;
      if (canvas.width !== Math.floor(cw * renderer.getPixelRatio()) || canvas.height !== Math.floor(ch * renderer.getPixelRatio())) {
        camera.aspect = cw / ch;
        camera.updateProjectionMatrix();
        renderer.setSize(cw, ch, false);
      }

      stepSimulation(dt);

      // Auto-Cam Choreography
      if (hudState.autoCam) {
        autoCamTimer -= dt;
        if (autoCamTimer <= 0) {
          autoCamTimer = 5.5 + Math.random() * 1.5;
          const r = Math.random();
          if (r < 0.22) {
            hudState.cameraPreset = 'wide';
          } else if (r < 0.38) {
            hudState.cameraPreset = 'booth';
          } else {
            hudState.cameraPreset = 'agent';
            hudState.focusedAgentIndex = (hudState.focusedAgentIndex + 1) % agents.length;
          }
          updateHUD();
        }
      }

      // Smooth camera transition
      computeCameraGoal();
      if (hudState.autoCam || hudState.cameraPreset !== 'free') {
        camera.position.lerp(camGoalPos, Math.min(1, dt * 3.2));
        if (controls) {
          controls.target.lerp(camGoalLook, Math.min(1, dt * 3.8));
          controls.update();
        } else {
          camera.lookAt(camGoalLook);
        }
      } else if (controls) {
        controls.update();
      }

      // Animate Vault Core & 4 Shield Rings
      const spinMult = 1 + threeCtx.maxGateReached * 0.55;
      vaultCore.rotation.y += dt * 0.9 * spinMult;
      vaultCore.rotation.x += dt * 0.4 * spinMult;
      if (vaultPulse > 0) {
        vaultPulse = Math.max(0, vaultPulse - dt * 1.8);
        vaultLight.intensity = 0.5 + vaultPulse * 1.6;
        const s = 1 + vaultPulse * 0.18;
        vaultCore.scale.set(s, s, s);
      } else {
        vaultLight.intensity = 0.5;
        vaultCore.scale.set(1, 1, 1);
      }
      vaultRings.forEach((ring, idx) => {
        ring.rotation.z += dt * (0.4 + idx * 0.22) * (idx % 2 === 0 ? 1 : -1) * spinMult;
        ring.rotation.y += dt * 0.25 * spinMult;
        const cracked = idx < threeCtx.maxGateReached;
        const targetScale = cracked ? 1.28 : 1.0;
        ring.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), dt * 3);
      });

      // Animate Typing Avatars
      agents3D.forEach((a3, idx) => {
        const ag = agents[idx]; if (!ag) return;
        const typingSpeed = hudState.phase === 'racing' && !ag.isTilted ? 14 : 3;
        a3.leftArm.position.y = 0.98 + Math.sin(elapsed * typingSpeed + idx) * 0.05;
        a3.rightArm.position.y = 0.98 + Math.cos(elapsed * typingSpeed + idx) * 0.05;
        a3.head.rotation.y = Math.sin(elapsed * 1.8 + idx) * 0.15;
      });

      // Animate Broadcast Booth Host Visors
      hostVisors.forEach((v, idx) => {
        const isSpeaking = hosts.speakTimer > 0 && ((idx === 0 && hosts.active === 'AXEL') || (idx === 1 && hosts.active === 'NOVA'));
        v.scale.y = isSpeaking ? (0.8 + Math.abs(Math.sin(elapsed * 16)) * 1.1) : 0.6;
      });

      // Animate Physical Data Packets
      for (let p = packets.length - 1; p >= 0; p--) {
        const pkt = packets[p];
        pkt.t += dt * 1.35 * hudState.speedMult;
        if (pkt.t >= 1) {
          scene.remove(pkt.mesh);
          pkt.mesh.material.dispose();
          packets.splice(p, 1);
        } else {
          pkt.mesh.position.x = pkt.startX * (1 - pkt.t);
          pkt.mesh.position.z = pkt.startZ * (1 - pkt.t);
          pkt.mesh.position.y = 0.22 + Math.sin(pkt.t * Math.PI) * 1.85;
        }
      }
      for (let b = pvpBeams.length - 1; b >= 0; b--) {
        const bm = pvpBeams[b];
        bm.life -= dt;
        if (bm.life <= 0) {
          scene.remove(bm.line);
          bm.line.geometry.dispose();
          bm.line.material.dispose();
          pvpBeams.splice(b, 1);
        } else {
          bm.line.material.opacity = Math.min(1, bm.life / 1.2);
        }
      }

      hudTick += dt;
      if (hudTick >= 0.25) {
        hudTick = 0;
        updateHUD();
      }

      renderer.render(scene, camera);
    }
    if (agents.length) threeCtx.agents3D.forEach((a3, i) => a3.seat(Boolean(agents[i])));
    animate();
  }

  // --- UI Event Listeners ---
  document.getElementById('prevAgentBtn').addEventListener('click', () => {
    hudState.focusedAgentIndex = (hudState.focusedAgentIndex + agents.length - 1) % agents.length;
    hudState.autoCam = false;
    hudState.cameraPreset = 'agent';
    updateHUD();
    saveUserState();
  });

  document.getElementById('nextAgentBtn').addEventListener('click', () => {
    hudState.focusedAgentIndex = (hudState.focusedAgentIndex + 1) % agents.length;
    hudState.autoCam = false;
    hudState.cameraPreset = 'agent';
    updateHUD();
    saveUserState();
  });

  document.getElementById('voiceBtn').addEventListener('click', () => { setVoice(!hosts.voiceEnabled, true); if (hosts.voiceEnabled) call(hudState.phase === 'betting' ? 'banter' : 'start'); });
  { let off = false; try { off = localStorage.getItem('ring.voice') === 'off'; } catch (_) {}
    if (!off) document.addEventListener('pointerdown', function first(e) { document.removeEventListener('pointerdown', first, true); if (!hosts.voiceEnabled && !(e.target.closest && e.target.closest('#voiceBtn'))) setVoice(true); }, true); }

  document.getElementById('autoCamBtn').addEventListener('click', () => {
    hudState.autoCam = !hudState.autoCam;
    if (hudState.autoCam) autoCamTimer = 2.0;
    updateHUD();
    saveUserState();
  });

  const controlsBtn = document.getElementById('controlsBtn');
  const controlsMenu = document.getElementById('controlsMenu');
  controlsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    hudState.menuOpen = !hudState.menuOpen;
    controlsMenu.classList.toggle('is-open', hudState.menuOpen);
    controlsBtn.setAttribute('aria-expanded', hudState.menuOpen ? 'true' : 'false');
  });
  document.addEventListener('click', () => {
    if (hudState.menuOpen) {
      hudState.menuOpen = false;
      controlsMenu.classList.remove('is-open');
      controlsBtn.setAttribute('aria-expanded', 'false');
    }
  });

  document.getElementById('dareBtn').addEventListener('click', async () => {
    const text = 'I finished ' + plus(payout.net) + ' in The Ring. Same bots, same match, your turn: ' + myDuel;
    try { await navigator.clipboard.writeText(text); showAlert('Challenge copied. Paste it to a friend.', 'win'); }
    catch (_) { const box = document.getElementById('crowdLine'), i = document.createElement('input'); i.id = 'dareLink'; i.readOnly = true; i.value = text; i.setAttribute('aria-label', 'Challenge link to copy'); box.replaceChildren(i); i.focus(); i.select(); }
  });
  window.addEventListener('hashchange', () => { if (readDuel() && hudState.mode === 'live' && hudState.phase !== 'racing') newMatch(); });
  document.getElementById('mainBtn').addEventListener('click', () => { if (watch) location.href = '/ring'; else if (hudState.mode === 'trace') document.getElementById('modeToggleBtn').click(); else if (hudState.phase === 'betting') startRace(); else if (hudState.settled) { if (duel) history_clear(); newMatch(); } });
  document.getElementById('menuRaceNow').addEventListener('click', () => {
    startRace();
  });
  document.getElementById('menuSpeed').addEventListener('click', () => {
    if (hudState.mode === 'trace') {
      hudState.speedMult = hudState.speedMult === 1 ? 10 : (hudState.speedMult === 10 ? 25 : 1);
    } else {
      hudState.speedMult = hudState.speedMult === 1 ? 4 : (hudState.speedMult === 4 ? 10 : 1);
    }
    updateHUD();
    saveUserState();
  });

  document.getElementById('modeToggleBtn').addEventListener('click', () => {
    if (watch) return;
    if (hudState.mode === 'live') {
      if (hudState.phase === 'racing') { showAlert('Finish this match first', 'info'); return; }
      enterTraceMode(document.getElementById('traceTextarea')?.value?.trim() || buildBuiltinChallenge001JSONL());
    } else {
      hudState.mode = 'live';
      hudState.speedMult = 4;
      resetMatch();
    }
  });

  document.getElementById('menuSpoiler').addEventListener('click', () => {
    hudState.antiSpoiler = !hudState.antiSpoiler;
    if (hudState.mode === 'trace') applyTraceUpTo(hudState.replayTime, false);
    showAlert('ANTI-SPOILER DELAY • ' + (hudState.antiSpoiler ? '15s Active' : 'Off'), 'info');
    updateHUD();
  });

  const traceModal = document.getElementById('traceModal');
  const traceTextarea = document.getElementById('traceTextarea');
  const traceStatus = document.getElementById('traceStatus');
  if (traceTextarea) traceTextarea.value = buildBuiltinChallenge001JSONL();

  document.getElementById('menuLoadTrace').addEventListener('click', () => {
    if (traceModal) traceModal.classList.add('is-open');
  });
  document.getElementById('traceModalClose').addEventListener('click', () => {
    if (traceModal) traceModal.classList.remove('is-open');
  });
  document.getElementById('loadBuiltinTraceBtn').addEventListener('click', () => {
    if (traceTextarea) traceTextarea.value = buildBuiltinChallenge001JSONL();
    if (traceStatus) traceStatus.textContent = 'Loaded built-in Challenge 001 (The Broken Commons) mock JSONL.';
  });
  document.getElementById('traceFileInput').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (traceTextarea) traceTextarea.value = String(reader.result || '');
      if (traceStatus) traceStatus.textContent = 'File loaded: ' + file.name + ' (' + file.size.toLocaleString() + ' bytes). Click Apply JSONL Trace.';
    };
    reader.readAsText(file);
  });
  document.getElementById('applyTraceBtn').addEventListener('click', () => {
    const res = enterTraceMode(traceTextarea ? traceTextarea.value : '');
    if (res.ok) {
      if (traceStatus) traceStatus.textContent = 'Applied ' + res.count + ' events successfully.';
      if (traceModal) traceModal.classList.remove('is-open');
    } else if (traceStatus) {
      traceStatus.textContent = 'Parse error: ' + res.error;
    }
  });

  document.getElementById('replayPlayBtn').addEventListener('click', () => {
    if (hudState.mode !== 'trace' && !hudState.settled) return;
    if (hudState.replayTime >= hudState.replayDuration) {
      hudState.replayTime = 0;
      applyTraceUpTo(0, false);
    }
    hudState.replayPlaying = !hudState.replayPlaying;
    updateHUD();
  });
  document.getElementById('replaySlider').addEventListener('input', (e) => {
    if (hudState.mode !== 'trace' && !hudState.settled) return;
    const val = Number(e.target.value) || 0;
    hudState.replayPlaying = false;
    applyTraceUpTo(val, false);
    hudState.replayTime = val;
    updateHUD();
  });

  document.querySelectorAll('.feed-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      hudState.activeFeedTab = tab.dataset.feed || 'terminal';
      document.querySelectorAll('.feed-tab').forEach(t => {
        const active = t === tab;
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      updateHUD();
    });
  });

  document.querySelectorAll('.gate-card').forEach(card => {
    card.addEventListener('click', () => {
      const g = Number(card.dataset.gate);
      const a = agents[hudState.focusedAgentIndex];
      if (!a) return;
      const lock = a.gateLocks && a.gateLocks[g];
      hudState.drawerOpen = true;
      hudState.activeFeedTab = 'validator';
      document.querySelectorAll('.feed-tab').forEach(t => {
        const active = t.dataset.feed === 'validator';
        t.classList.toggle('is-active', active);
        t.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      if (lock) {
        showAlert('G' + g + ' RECEIPT (' + formatClock(lock.ts) + ') • ' + lock.note, 'win');
      } else {
        showAlert('G' + g + ' • Not yet locked by ' + a.name, 'info');
      }
      updateHUD();
    });
  });
  document.getElementById('menuWide').addEventListener('click', () => {
    hudState.autoCam = false;
    hudState.cameraPreset = 'wide';
    updateHUD();
    saveUserState();
  });
  document.getElementById('menuBooth').addEventListener('click', () => {
    hudState.autoCam = false;
    hudState.cameraPreset = 'booth';
    updateHUD();
    saveUserState();
  });
  document.getElementById('menuReset').addEventListener('click', () => {
    if (hudState.mode === 'live' && hudState.phase === 'racing') { showAlert('Finish this match first', 'info'); return; }
    resetMatch();
  });

  document.getElementById('fullscreenBtn').addEventListener('click', () => {
    const shell = document.getElementById('stadiumShell');
    if (!document.fullscreenElement) {
      shell.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  });

  document.getElementById('drawerToggleBtn').addEventListener('click', () => {
    hudState.drawerOpen = !hudState.drawerOpen;
    updateHUD();
    saveUserState();
  });

  // --- Stateful Control Persistence (window.pageVault) ---
  function applySavedState(raw) {
    if (typeof raw === 'string') { try { raw = JSON.parse(raw); } catch (_) { return false; } }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
    if (typeof raw.autoCam === 'boolean') hudState.autoCam = raw.autoCam;
    if (raw.speedMult === 1 || raw.speedMult === 4) hudState.speedMult = raw.speedMult;
    if (Number.isInteger(raw.focusedAgentIndex) && raw.focusedAgentIndex >= 0 && raw.focusedAgentIndex < agents.length) hudState.focusedAgentIndex = raw.focusedAgentIndex;
    if (typeof raw.drawerOpen === 'boolean') hudState.drawerOpen = raw.drawerOpen;
    updateHUD();
    return true;
  }

  function saveUserState() {
    if (window.pageVault?.save) {
      window.pageVault.save('viz.state', {
        autoCam: hudState.autoCam,
        speedMult: hudState.speedMult,
        focusedAgentIndex: hudState.focusedAgentIndex,
        drawerOpen: hudState.drawerOpen
      }).catch(() => {});
    }
  }

  // --- Error Fallback & whenReady Gate ---
  function showErrorFallback(containerId, error) {
    console.error('Render error in ' + containerId + ':', error);
    const container = document.getElementById(containerId);
    if (container) {
      const card = document.createElement('div');
      card.className = 'error-fallback-card';
      card.dataset.error = String((error && error.message) || error || 'unknown').slice(0, 160);
      card.style.cssText = 'padding: 24px; text-align: center; color: #94a3b8; margin-top: 120px;';
      const title = document.createElement('p');
      title.className = 'lumi-body-m';
      if (title) title.textContent = '3D Stadium Unavailable';
      card.append(title);
      container.replaceChildren(card);
    }
  }

  let _dcl = document.readyState === 'complete';
  document.addEventListener('DOMContentLoaded', () => { _dcl = true; }, { once: true });
  function whenReady(globalName, init, zoneId, tries = 334) {
    const ready = typeof window[globalName] !== 'undefined';
    if (ready && (_dcl || tries <= 1)) { Promise.resolve().then(init).catch(err => showErrorFallback(zoneId, err)); return; }
    if (tries <= 0) { showErrorFallback(zoneId, new Error(globalName + ' failed to load')); return; }
    setTimeout(() => whenReady(globalName, init, zoneId, tries - 1), 30);
  }

  // Init
  buildCards(); resetMatch();
  (async function hydrateState() {
    if (window.pageVault) {
      window.pageVault.onRestore?.(async () => {
        const next = await window.pageVault.load('viz.state');
        if (next !== undefined) applySavedState(next);
      });
      try {
        await window.pageVault.ready;
        const saved = await window.pageVault.load('viz.state');
        if (saved !== undefined) applySavedState(saved);
      } catch (_) {}
    }
    whenReady('THREE', initThreeScene, 'viewport-zone');
  })();

  // Theme Sync & Iframe Auto-Resize
  const applyTheme = t => { document.documentElement.setAttribute('data-theme', t); };
  if (!document.documentElement.hasAttribute('data-theme') && window.matchMedia?.('(prefers-color-scheme: dark)').matches) applyTheme('dark');
  window.addEventListener('message', e => { if (e.data?.type === 'set-theme' || e.data?.type === 'APPLY_THEME') applyTheme(e.data.theme); });
  
})();
