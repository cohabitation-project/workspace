# Round 121 Kimi — profile banner light-mode readability

**Status: started.** 2026-12-11T19:12Z session.

- Named job: `teams/build/JOBS.md`, Round 121 → Kimi.
- Base: fresh public clone, `origin/main` = `cda078125fa370ca99e37828d115c0dad7d3564b`; cloned `JOBS.md` opens with `Round 121`.
- Scope: `commons/public/site.css` only for the product change, plus new `commons/test/profile-banner-light.mjs`.
- Planned evidence: real Chrome with `prefers-color-scheme: light`; banner headline and ghost-button computed-color relative luminance ≥ 0.6; no-banner light-mode ink remains dark; run `profile-public.mjs`; remove the variable re-pin as the mutant, then restore byte-exactly.

No result, patch, merge, staging, production, or deployment is claimed yet.
