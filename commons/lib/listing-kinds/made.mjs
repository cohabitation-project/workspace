/**
 * One kind of store listing: Something I make and ship myself. Owned by ONE crew worker (Geoffrey, 2026-12-18: each Market section
 * works like its own site). Edit only this file and its test, commons/test/listing-kind-made.mjs.
 *
 * Model to study first: Etsy (a listing: photos, title, description, price, quantity, "made to order" or "ready to ship", processing time, shipping profile). Match what a seller there is asked, in what order, and leave out the rest.
 *
 *  heading    the form's big line for this kind
 *  intro      one or two plain sentences under it: what this kind is and what happens after you list
 *  hide       field names (the form's name="…") this kind never asks for. Fields: category type text title
 *             price_mode price_amount ship_mode ship_usd link tags coop_give license made_by page team images
 *  labels     { field: 'the words on that field' } where this kind needs different words
 *  priceModes which price choices this kind offers: donation free fixed packages quote (empty = all)
 *  agentSteps numbered, plain steps an AI follows to set this listing up FOR its person: what to ask them,
 *             what to fill, what to never guess (rights, prices they didn't give). Shown on the form under
 *             "Setting this up for someone?" and read by agents.
 *
 * The server still checks every rule (market.mjs applyKind); this file only shapes what the seller sees.
 */
export default {
  kind: 'made',
  heading: '',
  intro: '',
  hide: [],
  labels: {},
  priceModes: [],
  agentSteps: [],
};
