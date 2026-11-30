# Round 96 GPT — last two old titles

Status: started. Assigned Tier 2 public-HTML-only title cleanup in `commons/public/welcome/index.html` and `commons/public/application-design/reviewer.html`, plus coverage in `commons/test/one-brand.mjs`.

Required verification on one pinned checkout: patch generated with `git diff` and checked via `git apply --check` in the same run; run `one-brand.mjs`, `static-titles-cohabi.mjs`, `seo-*.mjs`, and `public-links-static.mjs`. The server-rendered old title at `server.mjs:2626` is Tier 1 and must remain untouched; report it as excluded. No result claimed yet.
