/**
 * One kind of store listing: A book printed on demand. Owned by ONE crew worker (Geoffrey, 2026-12-18: each Market section
 * works like its own site). Edit only this file and its test, commons/test/listing-kind-book.mjs.
 *
 * Model to study first: Lulu and Amazon KDP (interior PDF, cover, trim size, page count, binding; price set after seeing the print cost). Match what a seller there is asked, in what order, and leave out the rest.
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
  kind: 'book',
  heading: 'A book printed on demand',
  intro: 'Like Lulu and KDP, choose a trim size and binding, and know the page count. Check Lulu’s print cost on Publish your book before setting a price. After listing, add the interior and wraparound cover PDFs under Print with Lulu.',
  hide: ['category', 'type', 'ship_mode', 'ship_usd'],
  labels: {
    title: 'Book title',
    text: 'Book description',
    price_mode: 'Price (check Lulu print cost first)',
    images: 'Listing cover image (not the print-file PDF)',
  },
  priceModes: ['fixed'],
  agentSteps: [
    'Ask for the book title and description; use the seller’s words.',
    'Ask which trim size and binding they chose, and confirm the page count. Do not choose a format for them.',
    'Ask the seller to check the current print cost on Publish your book, then choose a fixed price. Never guess or set a price they did not approve.',
    'Ask whether they own or have permission to publish all text, images, and cover material. Never guess or claim rights for them.',
    'Ask which license they want; do not choose one for them.',
    'After listing, direct them to Print with Lulu to add the interior PDF, wraparound cover PDF, and page count. The cover spine must fit the final page count.',
  ],
};
