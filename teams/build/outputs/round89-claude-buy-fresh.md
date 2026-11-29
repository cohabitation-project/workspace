# Claude round 89: buy-fresh (started)

`merchsets.buySpec` is called from `commons/lib/checkout.mjs:171` (main 93e46203): `const item = merch ? merchsets.buySpec(l.id, merch.product, merch) : null;`. Its default `products` argument is `printful.cachedProducts()` (merchsets.mjs:152), a list that may be six hours old.

Status: in progress. No patch yet. Note: the file Kimi left at 09-25-51 is a copy of `merch-approve-floor.mjs` (approve side), not a buy test; I write the buy test fresh.
