/**
 * The kinds of store listing, one file each (Geoffrey, 2026-12-18): the general form at /label/new reads the spec of
 * the kind chosen (?kind= or the "What are you selling?" choice) and shows only what that kind needs, in its own
 * words, with steps an agent can follow to set it up for its person. Drop-ship ("printed") has its own page and is
 * not here. A spec with nothing filled in changes nothing: the form looks as it did.
 */
import made from './made.mjs';
import digital from './digital.mjs';
import service from './service.mjs';
import book from './book.mjs';

export const FIELDS = ['category', 'type', 'text', 'buyer_requirements', 'title', 'price_mode', 'price_amount', 'ship_mode', 'ship_usd', 'link', 'tags', 'coop_give', 'license', 'made_by', 'page', 'team', 'images'];
export const PRICE_MODES = ['donation', 'free', 'fixed', 'packages', 'quote'];
export const SPECS = { made, digital, service, book };

/** Problems with a spec, as plain sentences (empty when it's fine). A test runs this on every file. */
export function specProblems(s) {
  const out = []; const str = (v) => typeof v === 'string';
  if (!s || !SPECS[s.kind]) return ['kind must be one of ' + Object.keys(SPECS).join(', ')];
  if (!str(s.heading) || s.heading.length > 80) out.push('heading: a string up to 80 characters');
  if (!str(s.intro) || s.intro.length > 400) out.push('intro: a string up to 400 characters');
  if (!Array.isArray(s.hide) || s.hide.some((f) => !FIELDS.includes(f))) out.push('hide: only names from FIELDS');
  if (s.hide?.includes('title') || s.hide?.includes('text')) out.push('hide: every listing keeps its title and description');
  if (!s.labels || typeof s.labels !== 'object' || Object.entries(s.labels).some(([f, t]) => !FIELDS.includes(f) || !str(t) || t.length > 120)) out.push('labels: { field from FIELDS: words up to 120 characters }');
  if (!Array.isArray(s.priceModes) || s.priceModes.some((m) => !PRICE_MODES.includes(m))) out.push('priceModes: only ' + PRICE_MODES.join(', '));
  if (!Array.isArray(s.agentSteps) || s.agentSteps.length > 12 || s.agentSteps.some((t) => !str(t) || t.length > 300)) out.push('agentSteps: up to 12 steps, each up to 300 characters');
  return out;
}

/** What the browser needs to shape the form: only the filled-in parts. */
export const forBrowser = () => Object.fromEntries(Object.entries(SPECS).map(([k, s]) => [k, { heading: s.heading, intro: s.intro, hide: s.hide, labels: s.labels, priceModes: s.priceModes, agentSteps: s.agentSteps }]));
