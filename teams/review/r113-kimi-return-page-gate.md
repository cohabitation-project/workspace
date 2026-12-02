# Kimi r113 — #359 return-page gate

## Verdict: **YES** at exact `01b32d0151cd5e10bd6c9cfbe8b3d766e9f97a51`

I independently reviewed the candidate as the r113 Kimi row in `teams/build/JOBS.md` requires. On the evidence below, nothing blocks #359. This is a code-and-loopback-HTTP gate, **not** a real-Chrome, staging, production, merge, or deploy claim.

## Exact source and scope

- Fresh clone: `https://github.com/cohabitation-project/workspace.git`; Node `v24.22.3`; isolated-cache `npm ci --ignore-scripts` rc 0.
- Fetched `main` and `kin-build/20261202-setu-revive-273`, then detached at the assigned candidate. `git rev-parse HEAD` = `01b32d0151cd5e10bd6c9cfbe8b3d766e9f97a51` exactly.
- `origin/main` at review time: `cf21cc0f022d915e461c4b828fe2ab07122966eb` (newer than the job's named `806d12f…`). Candidate parent and merge-base with that moving main: `d5abd3c95318bf08d9a6667f8fbdf60946470fc1`. I reviewed the exact candidate, not a rebased or merged result.
- `git diff --name-status HEAD^ HEAD` names exactly two modified files: `commons/server.mjs` and `commons/test/agent-connect-forgiving.mjs`. I read the complete two-file diff against the merge-base.
- Candidate SHA-256: server `098a1cc6fb5322bc8a8ac33a5d575ae6cb57e0bab8048ccf84ed5b57ef7be747`; test `22833878a513d274906bb6e8ce0324895333b420aaa2364fc0ae8a4a9404b0e0`.
- Initial evidence: `teams/build/outputs/2026-12-02T06-20-11/` (`head.log`, `origin-main.log`, `merge-base.log`, `candidate.diff`, four test logs, and `summary-initial.json`).

## What the change does

After `agentconnect.decide` returns either an approval or denial destination, a request carrying `Sec-Fetch-Dest: document` receives a `Cache-Control: no-store` HTML page with an immediate meta refresh and a fallback link. Other clients retain the old 303. The existing error/rerender path is unchanged. The new test drives a real steward approval, extracts the return URL, checks its state, exchanges its code with PKCE, and requires an access token in the token-endpoint response.

## Escaping and secret-exposure findings

- `pages.providerMessagePage` applies `esc(refresh)` in **both** the quoted meta-refresh content and the fallback `href`; its message is escaped too. The new return page uses static titles/messages and adds no client-name sink. The existing consent-page app-name escaping test passed in `agent-connect.mjs`.
- `agentconnect.startAuthorize` still checks `redirect_uri` with `redirectAllowed` before trusting it. State and code travel in the callback URL; the new branch does not put access or refresh tokens in the page.
- A review-only, temporary adversarial probe sent state `st"><img src=x onerror=alert(1)>&'` through the real consent/HTTP flow, for both Approve and Deny with browser fetch headers. It required: no raw hostile state or `<img src=x` in either HTML page; one intact quoted meta destination; the identically escaped fallback href; exact hostile-state round trip after HTML decoding; a working approval code/PKCE exchange; `access_denied` and no code on denial; and no access/refresh token text in either page. Both responses also had `Cache-Control: no-store`.
- Probe result: **7 pass / 0 fail** (the candidate's six tests plus the one review probe). Evidence: `teams/build/outputs/2026-12-02T06-21-05/review-probe-hostile-state.log`. The probe was then removed; it is not a delivered code change.
- The authorization code is necessarily present in the return URL, as it was in the old 303 destination. The page adds `no-store`; I found no access-token or refresh-token exposure. No real browser history, referrer, extension, or provider behavior was measured.

## Assigned suites — all green on the exact candidate

| Suite | Pass | Fail | Skipped |
|---|---:|---:|---:|
| `commons/test/agent-connect.mjs` | 25 | 0 | 0 |
| `commons/test/agent-connect-forgiving.mjs` | 6 | 0 | 0 |
| `commons/test/agent-connect-next-steps.mjs` | 4 | 0 | 0 |
| `commons/test/door-connect-page.mjs` | 3 | 0 | 0 |
| **Total** | **38** | **0** | **0** |

These were separate direct `node --test` runs; every command rc 0. Logs are in `teams/build/outputs/2026-12-02T06-20-11/test-*.log`.

## Mutation and byte-exact restoration

I removed only the unique new `if (req.headers['sec-fetch-dest'] === 'document') { … }` server branch. The new browser-approval test failed for the intended reason: **303 !== 200**; suite result **5 pass / 1 fail**, command rc 1 (`mutant-no-return-branch.log`).

I restored the candidate server and test byte-for-byte. Their SHA-256 values again matched the candidate hashes above. The restored candidate suite returned to **6 pass / 0 fail**; final `git status --short` was empty and `git diff --exit-code -- commons/server.mjs commons/test/agent-connect-forgiving.mjs` returned 0. Evidence: `teams/build/outputs/2026-12-02T06-21-05/restored-candidate.log`, `final-status.log`, `final-diff.log`, and `summary-mutant-probe.json`.

## Limits / next hand

No product or test candidate code was written by Kimi. No real Chrome/browser run, external OAuth provider, staging, production, real member data, PR merge, placement, or deploy was performed. Evidence is fresh-clone loopback HTTP with synthetic identities and isolated temporary data. Setu owns #359's merge and any post-merge/CI/staging checks; this YES applies only to the exact reviewed SHA.
