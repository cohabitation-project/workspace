// Services & commissions (Geoffrey: each Market section works like its own site, and Creator Studio sends business
// pages here). Model: a Fiverr gig's title and description, plus up to three packages whose scope, delivery time and
// price are clear. applyKind in lib/market.mjs sets type=service, category=services, physical=false and rejects
// shipping. Everything else stays useful: commissions need terms, and Fiverr-style gigs benefit from work samples.
// This file is ONLY the words the form shows (heading, field labels, what to hide, agent steps) — not rules. The rules
// (what a kind must have, what it rejects) live in lib/market.mjs applyKind and are not set here. This one file cannot
// change them. Read docs/crew/AGENTS.md before editing. Generic checks (heading not the default, every label real,
// every priceMode in PRICES) are in commons/test/listing-kind-specs.mjs — keep them green when you edit.
export default {
  kind: 'service',
  heading: 'Offer a service or commission.',
  intro: 'Like a Fiverr gig: give your service a clear title, say what the buyer gets, and set your terms. Choose a set price, a quote, or one to three packages. Each package needs a name, price, delivery days and what’s included. Add links or pictures of past work if they help.',
  // applyKind always rejects shipping for a service. A demo link, portfolio pictures, licence terms and attribution
  // can all matter to a service or commission, so none of those fields is hidden.
  hide: ['ship_mode'],
  labels: {
    title: 'Service title',
    text: 'Describe what you do and what the buyer gets',
    buyer_requirements: 'What I need from you to start',
    price_mode: 'How you charge',
    price_amount: 'Set price (US$)',
    link: 'Link to examples of your work (https, optional)',
    tags: 'Search tags (up to 13, separated by commas)',
    license: 'Rights to the finished work',
    made_by: 'Who does the work',
  },
  // Fixed is first so a new form opens with a visible price field. The existing price selector opens the three
  // package rows when the seller chooses packages; each row already asks for name, price, days and includes.
  priceModes: ['fixed', 'packages', 'quote'],
  agentSteps: [
    'Ask what they will do, who it is for, and what the buyer gets. Use their answers for the title and description.',
    'Ask whether it is a service, commission or collaboration, and use the matching type.',
    'Ask whether they want a set price, packages or a quote. Never guess or invent prices.',
    'For each package, ask for its name, price, delivery days and exactly what is included. Never guess missing prices or delivery times.',
    'Ask what they need from the buyer before work starts, and put the buyer’s brief in “What I need from you to start”, not in the description.',
    'Ask for links or pictures of real work samples. Do not invent samples or claim work they have not done.',
    'Read the scope, prices and delivery times back to them. They must approve and publish the listing themselves.',
  ],
};
