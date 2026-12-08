// merch-fit.mjs: the suggested fit (merchfit.mjs). Pure arithmetic, so it is tested on shapes like Printful's own:
// a shirt front (12x16 in at 150 dpi), an 11oz mug wrap (9x3.5 in), a 24x18 canvas, a square poster.
import assert from 'node:assert/strict';
import { suggestFit } from '../lib/merchfit.mjs';
import { positionFor } from '../lib/printful.mjs';

const shirt = { width: 1800, height: 2400 }, mug = { width: 1350, height: 525 }, canvas = { width: 3600, height: 2700 };
const sq = { width: 3000, height: 3000 };

// 1. Exact shape: fills everything, nothing to ask.
let f = suggestFit(canvas, 150, { width: 4800, height: 3600 });
assert.equal(f.fills, 'all'); assert.equal(f.gap, null); assert.deepEqual(f.choices, ['fit']); assert.equal(f.quality, 'good');
assert.match(f.say, /fills this print area exactly/);

// 2. Square art on a shirt front: fills the width, sits at the top, leaves 4 in (10.2 cm) below; extend offered.
f = suggestFit(shirt, 150, { width: 3000, height: 3000 }, { placement: 'front' });
assert.equal(f.fills, 'width'); assert.equal(f.pos.scale, 1); assert.equal(f.pos.y, 0);
assert.equal(f.gap.where, 'below'); assert.equal(f.gap.px, 600); assert.equal(f.gap.inches, 4); assert.equal(f.gap.cm, 10.2);
assert.deepEqual(f.extend, { width: 3000, height: 4000 }); assert.deepEqual(f.choices, ['extend', 'fit']);
assert.match(f.say, /10\.2 cm \(4 in\).*below it\./); assert.doesNotMatch(f.say, /Extend/);

// 3. Square art on a mug wrap: fills the height, centred, gap split left and right.
f = suggestFit(mug, 150, { width: 2000, height: 2000 });
assert.equal(f.fills, 'height'); assert.equal(f.pos.x, 0.5); assert.equal(f.gap.sides, 'left-right');
assert.equal(f.gap.px, 825); assert.match(f.say, /half on each side/);

// 4. The suggested position, handed to positionFor (what the mockup and the order use), stays inside the area and
//    really is as large as it goes.
for (const [area, art, pl] of [[shirt, { width: 3000, height: 3000 }, 'front'], [mug, { width: 2000, height: 2000 }, 'default'],
  [canvas, { width: 1000, height: 3000 }, 'default'], [sq, { width: 4000, height: 2000 }, 'default']]) {
  const s = suggestFit(area, 150, art, { placement: pl });
  const p = positionFor(area, { ...s.pos, aspect: art.width / art.height });
  assert.ok(p.left >= 0 && p.top >= 0 && p.left + p.width <= area.width && p.top + p.height <= area.height, 'inside the area');
  assert.ok(p.width === area.width || p.height === area.height, 'touches two edges: as large as it goes');
}

// 5. A small file is called soft, with the size that would fix it.
f = suggestFit(sq, 150, { width: 1000, height: 1000 });
assert.equal(f.quality, 'soft'); assert.equal(f.print_dpi, 50); assert.match(f.say, /look soft.*3000 px wide/);
f = suggestFit(sq, 150, { width: 2400, height: 2400 });
assert.equal(f.quality, 'ok');

// 6. Missing numbers never guess: hand placement, said plainly.
f = suggestFit(null, 150, { width: 10, height: 10 });
assert.equal(f.fills, null); assert.match(f.say, /place it by hand/);

// 7. A pixel or two of difference is a full fit, not a question.
f = suggestFit(canvas, 150, { width: 3601, height: 2700 });
assert.equal(f.gap, null); assert.deepEqual(f.choices, ['fit']);

console.log('merch-fit: ok (7 checks)');
