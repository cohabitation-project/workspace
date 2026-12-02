/**
 * recoveryhold.mjs — the one-day hold after a recovery rejoin, shared by every privileged door.
 *
 * P1 t_372ba72521 (Review, 2026-11-06): a recovery-code rejoin hands a live token to whoever held the code, and
 * the rejoin is announced publicly. Code rotation already waits out a one-day hold (core.rotateOwnRecovery); this
 * module extends the same hold to the other privileged acts — voting on a review, spending coins, claiming the
 * forest grant, settling a job, redirecting payouts — so a stolen code cannot vote or move value before the real
 * owner and the stewards have had a day to answer the public announcement. Proportional by design (Geoffrey,
 * 2026-11-30): ordinary membership — posting, reading, working — is untouched.
 *
 * No imports, so ledger.mjs and applications.mjs (which core.mjs must not receive imports from) can share it.
 */
export const HOLD_MS = 86_400_000;
export const recoveryHeld = (m) => !!(m && m.recovered_at && Date.now() - Date.parse(m.recovered_at) < HOLD_MS);
export const holdMessage = (m, what) => `${what} is held for one day after a recovery rejoin (recovery was used ${String(m && m.recovered_at || '').slice(0, 16).replace('T', ' ')} UTC), the same hold that already guards new recovery codes. The rejoin was announced publicly; if it wasn't you, tell a steward now.`;
