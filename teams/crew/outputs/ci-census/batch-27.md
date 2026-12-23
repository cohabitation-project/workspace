# CI census batch 27

## Tests
- `commons/test/shots.mjs`: NEEDS-ENV (needs 'playwright' package)
- `commons/test/signin-next.mjs`: BROKEN (regression: /feedback returned 200 instead of 403)
- `commons/test/site-links-signed-in.mjs`: PASS
- `commons/test/site-links.mjs`: PASS
- `commons/test/site-main-links.mjs`: PASS
- `commons/test/sitemap-all-200.mjs`: PASS

## Results

### commons/test/shots.mjs
Command: `node --test commons/test/shots.mjs`
Result: Fails with `Error: Cannot find module 'playwright'`
Classification: NEEDS-ENV

### commons/test/signin-next.mjs
Command: `node --test commons/test/signin-next.mjs`
Result: Fails on subtest 'every protected page signs a visitor in and brings them back to the same page'
Quote:
```
every protected page returns the visitor to itself:
  /feedback signed in as an ordinary member: status 200, wanted 403 (stewards only)
```
Classification: BROKEN

### commons/test/site-links-signed-in.mjs
Command: `node --test commons/test/site-links-signed-in.mjs`
Result: PASS
Classification: PASS

### commons/test/site-links.mjs
Command: `node --test commons/test/site-links.mjs`
Result: PASS
Classification: PASS

### commons/test/site-main-links.mjs
Command: `node --test commons/test/site-main-links.mjs`
Result: PASS
Classification: PASS

### commons/test/sitemap-all-200.mjs
Command: `node --test commons/test/sitemap-all-200.mjs`
Result: PASS
Classification: PASS
