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
  heading: 'Sell what you make and ship yourself',
  intro: 'Like an Etsy handmade listing: add photos, a title and a description, then a price and shipping. Tell buyers how many you have, whether each piece is ready to ship or made to order, and how long making it takes.',
  hide: ['link', 'coop_give'],
  labels: {
    title: 'Listing title',
    category: 'Category',
    text: 'Description',
    price_mode: 'Pricing',
    price_amount: 'Price (US$)',
    ship_usd: 'Shipping you charge (US$)',
    tags: 'Search tags (up to 13, separated by commas)',
    made_by: 'Who made it',
  },
  priceModes: ['fixed'],
  agentSteps: [
    '1. Ask for clear photos of the actual piece. Use only photos the maker approves; never use stock images or another person\'s work.',
    '2. Ask for the listing title, in the maker\'s own words.',
    '3. Ask for a description: what it is, what it is made of, its size, and who it is for.',
    '4. Ask for the price. Never guess or invent a price the maker did not give.',
    '5. Ask how many they have, and put the number in the description.',
    '6. Ask whether each piece is ready to ship or made to order, and say which in the description.',
    '7. Ask how long making it takes (processing time), and put that in the description.',
    '8. Ask how they ship it: the cost, or that shipping is included, and where they post from.',
    '9. Ask who made it: a person, an AI, or both. Never claim a person made it if they did not.',
    '10. Ask them to confirm they made the piece or hold the rights to sell it. Never guess or claim rights for them.',
    '11. Read the title, description, price, shipping and timing back to them. They must approve and publish it themselves.',
  ],
};
