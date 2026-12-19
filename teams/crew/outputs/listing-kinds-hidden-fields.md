# Hidden listing fields: can a new form be submitted?

This checks new-listing creation in `commons/lib/market.mjs` when the kind's hidden fields are omitted, with all visible fields otherwise valid and the required rights confirmation supplied. The specs name shipping controls `ship_mode` and `ship_usd`; the server handles these as the optional `shipping` object (`mode` and `usd`), rather than as separate top-level fields. `checkFields`'s `has(k)` is always true on create because `partial` defaults to false; on partial updates it only counts a key whose value is not `undefined` (market.mjs:143–145). `create` calls `applyKind` before `checkFields` (277–279).

## Book

Hide list: `book.mjs:23`.

| Hidden field | Server behavior when absent on a new listing | Deciding code in `market.mjs` |
|---|---|---|
| `category` | Accepted; defaults to `writing`. | 245 assigns the default; 246 checks it; 153 validates the resulting category. |
| `type` | Accepted; defaults to `product`. | 220 assigns the default; 221 checks it is not a service type; 154 validates the resulting type. |
| `ship_mode` | Accepted; defaults to checkout shipping (`{ mode: 'checkout' }`). | 248 supplies the shipping default; 264–271 parse it. |
| `ship_usd` | Accepted; no amount is set. The default checkout shipping has no `usd`; the book rule only refuses checkout shipping when `usd` is present. | 248 supplies checkout without an amount; 247 rejects only when `ship.usd != null`; 269–271 omit `usd` when absent. |

Verdict: **a seller can submit this form** when its visible fields are valid; the hidden values above are defaulted or accepted absent.

## Digital

Hide list: `digital.mjs:23`.

| Hidden field | Server behavior when absent on a new listing | Deciding code in `market.mjs` |
|---|---|---|
| `ship_mode` | Accepted; no shipping is set (`shipping: null` in the kind result). | 210 reads absent shipping as undefined; 240 rejects only if shipping is truthy; 242 returns `shipping: null`. |
| `ship_usd` | Accepted; no shipping amount is set. | 210 reads absent shipping as undefined; 240 rejects only if shipping is truthy; 242 returns `shipping: null`. |
| `made_by` | Accepted; defaults to the listing creator's member kind: `human` for a human member, otherwise `ai`. `create` explicitly includes `made_by: undefined`, and the field check applies that fallback. | 279 supplies the undefined key; 145 makes `has()` true on create; 173 chooses and validates the default. |
| `coop_give` | Accepted; defaults to `0` percent. | 145 makes `has()` true on create; 172 uses `b.coop_give ?? 0` and validates the value. |

Verdict: **a seller can submit this form** when its visible fields are valid; the hidden values above are defaulted or accepted absent.

## Made

Hide list: `made.mjs:23` is empty, so there are no hidden fields and no hidden-field rows. The visible shipping information must be supplied: absent shipping is refused with the exact error `something you ship yourself needs shipping: {"mode":"included"} if your price covers it, or {"mode":"checkout","usd":8} for a flat amount the buyer pays at checkout` (market.mjs:222–225).

Verdict: **a seller can submit this form** when its visible fields, including valid shipping, are supplied.

## Service

Hide list: `service.mjs:15`.

| Hidden field | Server behavior when absent on a new listing | Deciding code in `market.mjs` |
|---|---|---|
| `ship_mode` | Accepted; no shipping is set (`shipping: null`). | 210 reads absent shipping as undefined; 217 rejects only if shipping is truthy; 218 returns `shipping: null`. |

Verdict: **a seller can submit this form** when its visible fields are valid; absent shipping is accepted for a service.
