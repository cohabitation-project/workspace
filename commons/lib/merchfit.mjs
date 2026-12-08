/**
 * merchfit.mjs: the suggested fit (Geoffrey, 2026-12-07). "Make sure it's scaled out exactly to the best way it'll fit.
 * If it doesn't, say this image needs an extra centimeter on the bottom ... Do you want us to add to it, or should we
 * just fit it the best way it can? Make it super easy on the user. Super easy for an AI to go through and do it."
 *
 * This is arithmetic, not a model: Printful gives every product's print area in pixels and its print DPI, and we know
 * the art's pixels. From those two the best placement is the same every time, for a person and for an agent.
 *
 *   suggestFit(area, dpi, art, { placement }) -> {
 *     pos:     { scale, x, y, rot }   the placement to start from (positionFor()'s units, saved as-is by saveDraft)
 *     fills:   'all' | 'width' | 'height'   which way the art reaches the edges of the print area
 *     gap:     null | { sides: 'top-bottom'|'left-right', where: 'below'|'both', px, cm, inches }  empty print area left
 *     extend:  null | { width, height }  the art's size in pixels if it were extended to fill the area exactly
 *     print_dpi, quality: 'good'|'ok'|'soft'   how sharp it prints at that size (Printful's own DPI is "good")
 *     choices: ['fit'] or ['extend', 'fit']    what to ask the maker; 'fit' is always safe and is the default
 *     say:     one plain sentence for the maker or their agent
 *   }
 * Nothing here moves art, makes pictures or changes a listing. It only says what fits; the maker (or their agent,
 * with the maker's yes) decides.
 */

const CM_PER_INCH = 2.54;
const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const TOL = 0.02; // aspect within 2% counts as a full fit: Printful's own areas aren't exact to the pixel

/** Chest prints sit high on the shirt; everything else is centred. */
const topAligned = (placement) => /^(front|back)$/i.test(String(placement || ''));

/** Products printed edge to edge, where empty print area is blank fabric or a blank edge: all-over prints, sublimated
 *  blankets and towels, canvas, posters. These are COVERED (the art fills the area, its edges trimmed); everything else
 *  (a chest print, a mug, a sticker) is FITTED (all the art shows). Judged on Printful's own title and placement. */
export function coverable(p) {
  if (!p || (p.placement && p.placement !== 'default')) return false;
  return /all-over|sublimat|blanket|towel|pillow|canvas|poster/i.test(String(p.title || ''));
}

/** Cover: the art fills the whole print area; what doesn't fit its shape is trimmed (shared between both sides). */
export function suggestCover(area, dpi, art) {
  const aw = Number(area?.width) || 0, ah = Number(area?.height) || 0, iw = Number(art?.width) || 0, ih = Number(art?.height) || 0;
  const pdpi = Number(dpi) || 150;
  if (!aw || !ah || !iw || !ih) return suggestFit(area, dpi, art);
  const areaAspect = aw / ah, artAspect = iw / ih;
  // The art is scaled so its SHORT side (relative to the area) meets the area; the long side is trimmed.
  const wider = artAspect > areaAspect;
  const printedW = wider ? ah * artAspect : aw, printedH = wider ? ah : aw / artAspect; // print pixels the whole art would take
  const cutPx = Math.round(wider ? printedW - aw : printedH - ah);
  const crop = cutPx >= 2 ? { sides: wider ? 'left-right' : 'top-bottom', px: cutPx, inches: round(cutPx / pdpi, 2), cm: round((cutPx / pdpi) * CM_PER_INCH, 1),
    share: Math.round((cutPx / (wider ? printedW : printedH)) * 100) } : null;
  const print_dpi = Math.round(iw / (printedW / pdpi));
  const quality = print_dpi >= pdpi * 0.95 ? 'good' : print_dpi >= pdpi * 0.66 ? 'ok' : 'soft';
  let say = crop
    ? `Fills the whole print area. ${crop.cm} cm (${crop.inches} in, ${crop.share}% of the art) is trimmed, half from each ${crop.sides === 'left-right' ? 'side' : 'end (top and bottom)'}.`
    : 'Your art fills the whole print area exactly.';
  if (quality === 'soft') say += ` At this size it prints at about ${print_dpi} DPI, which will look soft; a bigger file (at least ${Math.round((printedW / pdpi) * pdpi)} px wide) fixes that.`;
  else if (quality === 'ok') say += ` It prints at about ${print_dpi} DPI: fine for most people, sharper with a bigger file.`;
  return { mode: 'cover', pos: { scale: 1, x: 0.5, y: 0.5, rot: 0, cover: true }, fills: 'all', gap: null, crop, extend: null, print_dpi, quality, choices: ['fit'], say };
}

/** The suggestion for a product: covered when it prints edge to edge, fitted otherwise. */
export function fitFor(p, area, dpi, art) {
  return coverable(p) ? suggestCover(area, dpi, art) : { mode: 'fit', ...suggestFit(area, dpi, art, { placement: p?.placement }) };
}

export function suggestFit(area, dpi, art, { placement = null } = {}) {
  const aw = Number(area?.width) || 0, ah = Number(area?.height) || 0;
  const iw = Number(art?.width) || 0, ih = Number(art?.height) || 0;
  const pdpi = Number(dpi) || 150;
  if (!aw || !ah || !iw || !ih) {
    return { pos: { scale: 0.7, x: 0.5, y: 0.3, rot: 0 }, fills: null, gap: null, extend: null, print_dpi: null, quality: null,
      choices: ['fit'], say: "We couldn't read this product's print area or the art's size, so place it by hand and check the real photo." };
  }
  const areaAspect = aw / ah, artAspect = iw / ih;
  const ratio = artAspect / areaAspect;          // >1: art is wider than the area; <1: taller
  let fills, w, h;
  if (Math.abs(ratio - 1) <= TOL) { fills = 'all'; w = aw; h = ah; }
  else if (ratio > 1) { fills = 'width'; w = aw; h = aw / artAspect; }
  else { fills = 'height'; h = ah; w = ah * artAspect; }

  // positionFor(): scale is the art's width as a share of the area; x/y place the leftover space (0 = left/top).
  const scale = Math.min(1, Math.max(0.1, w / aw));
  const top = fills === 'width' && topAligned(placement);
  const pos = { scale: round(scale, 3), x: 0.5, y: top ? 0 : 0.5, rot: 0 };

  let gap = null, extend = null;
  if (fills === 'width') {
    const px = Math.round(ah - h);
    gap = { sides: 'top-bottom', where: top ? 'below' : 'both', px, inches: round(px / pdpi, 2), cm: round((px / pdpi) * CM_PER_INCH, 1) };
    extend = { width: iw, height: Math.round(iw / areaAspect) };
  } else if (fills === 'height') {
    const px = Math.round(aw - w);
    gap = { sides: 'left-right', where: 'both', px, inches: round(px / pdpi, 2), cm: round((px / pdpi) * CM_PER_INCH, 1) };
    extend = { width: Math.round(ih * areaAspect), height: ih };
  }
  if (gap && gap.px < 2) { gap = null; extend = null; fills = 'all'; } // a pixel or two is not worth asking about

  // How sharp: the art's pixels spread over the printed size in inches.
  const printedInches = (w / pdpi);
  const print_dpi = Math.round(iw / printedInches);
  const quality = print_dpi >= pdpi * 0.95 ? 'good' : print_dpi >= pdpi * 0.66 ? 'ok' : 'soft';

  const choices = gap ? ['extend', 'fit'] : ['fit'];
  let say;
  if (!gap) say = 'Your art fills this print area exactly.';
  else {
    const amount = `${gap.cm} cm (${gap.inches} in)`;
    const each = gap.sides === 'left-right' ? ' in total, half on each side' : gap.where === 'below' ? ' below it' : ' in total, half above and half below';
    // No "extend it?" question until extending the art really exists (Setu, after rendering #418): the card offers what works today.
    say = `Fitted as large as it goes, your art leaves ${amount} of print area empty${each}.`;
  }
  if (quality === 'soft') say += ` At this size it prints at about ${print_dpi} DPI, which will look soft; a bigger file (at least ${Math.round(printedInches * pdpi)} px wide) fixes that.`;
  else if (quality === 'ok') say += ` It prints at about ${print_dpi} DPI: fine for most people, sharper with a bigger file.`;
  return { pos, fills, gap, extend, print_dpi, quality, choices, say };
}
