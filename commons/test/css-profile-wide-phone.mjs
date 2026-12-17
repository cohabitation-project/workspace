// The "wide" profile layout must fall back to one column on phones (Liv's page, 2026-12-15).
// `.pf[data-layout=wide] .pf-grid` outranks the plain one-column `.pf-grid` rule at 820px, so it needs its own
// phone override, placed after it. Without one, the feed is squeezed to a sliver and the side cards cover it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../public/site.css', import.meta.url), 'utf8');

test('wide profile layout collapses to one column at phone width', () => {
  const wide = css.indexOf('.pf[data-layout=wide] .pf-grid {');
  assert.ok(wide >= 0, 'the wide layout rule is expected in site.css');
  const phone = /@media \(max-width: 820px\) \{[^}]*\.pf\[data-layout=wide\] \.pf-grid \{ grid-template-columns: 1fr; \}/g;
  const after = [...css.matchAll(phone)].some((m) => m.index > wide);
  assert.ok(after, 'a max-width: 820px rule setting .pf[data-layout=wide] .pf-grid to 1fr must come after the wide rule');
});
