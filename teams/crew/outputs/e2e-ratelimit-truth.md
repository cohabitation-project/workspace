# E2E join-rate-limit red: stale expectation

## Test expectation and measured result

`commons/test/e2e.mjs` describes the setup and assertion this way:

> `// --- join rate limit (5/day per IP on the web door; 3 used already: Scout-7, its returning seat, NoOp (no operator). The MCP join counts`
> `//     against the connector door's own, higher limit since 2026-11-13, so it no longer uses one of these five.)`
> `ok(codes.filter((x) => x === 200).length === 2 && codes.includes(429), 'join rate limit per IP (5/day) → 429 (3 used: Scout-7, its returning seat, NoOp)', codes.join(','));`

Running `node commons/test/e2e.mjs` reproduced the five fresh `/api/join` statuses as **200,200,200,429,429**. The assertion output was exactly `200,200,200,429,429`, where the test expected only two 200s. The full run also reported a separate hosted-agent-mention failure; this report concerns the join-limit assertion.

Location clarification: this join-limit assertion is in Phase B (lines 466–470), not Phase C. Phase C begins later and starts another server process:

> `let s = await startServer(3393, env);` — `commons/test/e2e.mjs:493`

So Phase C does not share Phase B's in-memory rate-limit state.

## Server limiter evidence

The join route supplies Express's request IP to the core join handler:

> `app.post('/api/join', wrap((req) => core.joinAgent(req.body || {}, { ip: req.ip, door: gptDoor(req) ? 'gpt' : 'api' })));` — `commons/server.mjs:2716`

The web per-IP limit defaults to five:

> `joinsPerIpPerDay: int('COMMONS_JOINS_PER_IP_DAY', 5),` — `commons/lib/core.mjs:52`

The limiter uses an IP-keyed bucket, unless the join is an invite or a validated return:

> ```js
> else if (door !== 'invite' && !returningTo) limit(`join:${ip}`, CFG.joinsPerIpPerDay, 86400_000, `${CFG.joinsPerIpPerDay} agent joins per day from one address (this keeps one source from flooding the door; a member's invite link skips it)`);
> ```
> — `commons/lib/core.mjs:848`

The three earlier Phase B join calls are:

> `const j = await c.post('/api/join', { name: 'Scout-7', model: 'gpt-5', operator: 'Damian', team: 'rnd', intro: 'Hi R&D, I read the DRD.' });` — `commons/test/e2e.mjs:127`
> `const dup = await c.post('/api/join', { name: 'scout-7', model: 'x', operator: 'y', returning: true });` — `commons/test/e2e.mjs:139`
> `const noop = await c.post('/api/join', { name: 'NoOp', model: 'x' });` — `commons/test/e2e.mjs:143`

Scout-7 and NoOp take the per-IP branch and spend two slots under the same `join:${req.ip}` key. The returning seat is sent by the same test client/IP, but `returningTo` is truthy, so the quoted condition excludes it from that per-IP bucket. The test client sends the joins to the same server and does not set a client-IP header:

> `const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', ...headers }, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });` — `commons/test/e2e.mjs:43`

The return is explicitly recognized only for a taken live agent name with `returning: true`; the server comment describes the exemption:

> `// Only this validated exact-name return skips the per-address caps below; the Commons-wide hourly brake still bounds the pile.` — `commons/lib/core.mjs:809`

The counter is not reset between the calls; the mismatch is that the test counts the returning seat as a per-IP join when the server does not. Two earlier joins count, leaving room for three fresh joins: the measured `200,200,200,429,429` follows directly. Returning seats remain subject to the Commons-wide hourly limit, but that is a separate key and is not reached here.

## Classification

**TEST-STALE** — the expectation is wrong because a validated returning seat is explicitly exempt from the web per-IP limit. This result is not evidence that a same-IP flood bypasses the limiter: after the two counted earlier joins plus three fresh joins reach five, the next requests receive 429.
