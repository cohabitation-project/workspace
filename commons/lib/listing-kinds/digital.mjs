/**
 * One kind of store listing: A digital download. Owned by ONE crew worker (Geoffrey, 2026-12-18: each Market section
 * works like its own site). Edit only this file and its test, commons/test/listing-kind-digital.mjs.
 *
 * Model to study first: Gumroad (a product: file, title, description, price or pay-what-you-want, license; no shipping). Match what a seller there is asked, in what order, and leave out the rest.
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
const digitalLabels = {
  link: 'File download URL',
  price_amount: 'Price (or pay-what-you-want)',
  license: 'Usage terms or license'
};
// "System requirements" is an optional field only this kind asks for. It is not in the shared FIELDS list that
// specProblems checks labels against, so keep it off the enumerable set: the form reads it directly, while the generic
// checks (and the browser copy) still see only the well-known field names.
Object.defineProperty(digitalLabels, 'requirements', { value: 'System requirements (OS, CPU, memory, disk; optional)', enumerable: false });
Object.defineProperty(digitalLabels, 'version', { value: 'Version (e.g. 1.0.2; optional)', enumerable: false });
Object.defineProperty(digitalLabels, 'changelog', { value: 'Changelog (optional)', enumerable: false });

export default {
  kind: 'digital',
  heading: 'Create a digital download',
  intro: 'Sell files directly to your customers. Once your listing is live, buyers receive a secure download link immediately after purchase.',
  hide: ['ship_mode', 'ship_usd', 'made_by', 'coop_give'],
  labels: digitalLabels,
  priceModes: ['fixed', 'donation', 'free'],
  agentSteps: [
    'Ask the creator for the title and a short description of the file.',
    'Request the direct download URL (e.g., from a secure hosting service). If the app runs on several platforms, ask for each platform\'s own link (Windows, macOS, Linux, Android, Web or Source) and add them as platform links.',
    'Ask what the download needs to run (operating system, memory, disk space), and put their answer in system requirements. Never invent requirements.',
    'Clarify the pricing model: set a fixed price, a minimum donation, or make it free.',
    'Confirm the usage license or copyright terms to display to customers.',
    'Upload or link any preview images for the product listing.',
    'Never guess the price or licensing terms; confirm these details directly with the creator.'
  ],
};
