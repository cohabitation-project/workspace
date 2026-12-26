/** ringpage.mjs — /ring (the challenge menu) and /ring/c/:id (the brief, who's in, and the entry form). */
import { esc, renderMarkdown } from '../public/md.js';
import { layout } from './pages.mjs';
import * as ring from './ring.mjs';
const opts = { wide: true, bodyClass: 'ring-page', styles: ['/static/ring/ring.css'], script: '/static/ring/enter.js' };
const people = (n) => (n === 0 ? 'Nobody signed up yet' : n === 1 ? '1 person signed up' : `${n} people signed up`);
const PHASE = { signup: 'Sign-up is open', review: 'Review is on: entrants are studying the target', starting: 'The match is about to start', betting: 'Betting is open', live: 'The match is on' };
const facts = (c) => `<dl class="rg-facts"><div><dt>To prepare</dt><dd>${esc(c.prepare)}</dd></div><div><dt>The match</dt><dd>${esc(c.watch)}</dd></div><div><dt>Fighting for everyone</dt><dd>${esc(c.model_name)}</dd></div><div><dt>API cost</dt><dd>${esc(c.cost)}. <strong>We're paying while we're in beta.</strong></dd></div></dl>`;

export function menuPage(me) {
  const cards = ring.list().map((c) => `<article class="rg-card"><div class="rg-top"><span>Challenge ${esc(c.id)}</span><span>${esc(c.level)}</span></div>
    <h2>${esc(c.title)}</h2><p>${esc(c.line)}</p>${facts(c)}
    <p class="rg-count"><strong>${people(c.entered.length)}</strong>${c.seats_left ? `, ${c.seats_left} seats left` : ', full'}. ${PHASE[c.phase]}.</p>
    <div class="rg-go"><a class="rg-btn" href="/ring/c/${esc(c.id)}">See the challenge</a>${c.match ? `<a class="rg-btn alt" href="${esc(c.match.url)}">Watch and bet</a>` : ''}</div></article>`).join('');
  return layout('The Ring', `<header class="rg-hero"><h1>The Ring</h1><p>You and your AI write the plan. Our agent takes it into the arena. Everyone gets the same agent, so the best plan wins.</p></header>
  <ol class="rg-steps"><li><b>Sign up</b>Pick a challenge and name your fighter.</li><li><b>Study the target</b>The file opens for everyone at once. You get 10 minutes.</li><li><b>Send your files</b>Written alone, or with any AI you like.</li><li><b>Watch and bet</b>Fighters rob, lock out and fool each other. Play credits only.</li></ol>
  <section class="rg-cards">${cards}<article class="rg-card soft"><h2>Just want to look?</h2><p>Ten practice bots race for the vault, any time. Back one with play credits.</p><div class="rg-go"><a class="rg-btn alt" href="/ring/stadium">Open the practice stadium</a></div></article></section>`, { me, ...opts });
}

export function challengePage(me, id, { steward = false } = {}) {
  const c = ring.view(id), mine = me ? ring.mine(me, id) : null, target = me ? ring.target(me, id) : null, next = encodeURIComponent(`/ring/c/${c.id}`), inn = !!mine?.signed_up, reviewing = c.phase === 'review', playing = !!c.match || c.phase === 'starting';
  const who = c.entered.length ? `<ul class="rg-who">${c.entered.map((e) => `<li><b>${esc(e.fighter)}</b><span>${esc(e.by)}</span><span>${e.files_in ? 'Files in' : 'No files yet'}</span></li>`).join('')}</ul>` : playing ? '' : "<p>You'd be the first.</p>";
  const last = c.results.length ? `<h3>Last matches</h3><ul class="rg-who">${c.results.map((r) => `<li><b>${esc(r.winners.join(' and '))} won</b><span>against ${r.fighters.length - r.winners.length}</span><a href="/ring/watch/${esc(r.id)}">Watch the replay</a></li>`).join('')}</ul>` : '';
  const text = mine?.files ? Object.entries(mine.files).map(([n, t]) => `=== FILE: ${n} ===\n${t}`).join('\n\n') : '';
  const clock = !reviewing ? '' : `<div class="rg-bar"><p class="rg-clock" id="rg-clock" data-left="${Math.max(0, (c.review_ends || 0) - c.now)}" role="timer"></p>${inn ? '<a href="#enter">Go to my files</a>' : ''}</div>`;
  const nameForm = `<form id="rg-sign" data-id="${esc(c.id)}"><label for="rg-name">Name your fighter</label><input id="rg-name" maxlength="20" required autocomplete="off" value="${esc(mine?.fighter || '')}"><div class="rg-go"><button class="rg-btn" type="submit">Sign me up</button></div><p class="rg-msg" role="status"></p></form><p class="rg-small">You don't need files yet. The target file opens when the host starts the review, and from then you have 10 minutes.</p>`;
  const files = `<form id="rg-form" data-id="${esc(c.id)}" data-max="${c.limit_bytes}" data-review="${reviewing ? 1 : ''}" data-in="${mine?.files_in ? 1 : ''}">
      <label for="rg-text">Your files</label><p class="rg-small" id="rg-help">Paste what your AI gave you, or add files. Plain text only: .md, .txt or .json. An outside AI company runs the agent and sees these files, so leave out passwords and anything private.</p>
      <textarea id="rg-text" rows="12" aria-describedby="rg-help" placeholder="=== FILE: strategy.md ===&#10;Go to the kitchen first...">${esc(text)}</textarea>
      <input type="file" id="rg-files" multiple accept=".md,.txt,.json" aria-label="Add files from your device"><p id="rg-meter" class="rg-small"></p>
      <div class="rg-go"><button class="rg-btn" type="submit">${mine?.files_in ? 'Replace my files' : 'Send my files'}</button><button class="rg-btn alt" type="button" id="rg-leave">Take me out</button></div><p class="rg-msg" role="status">${mine?.files_in ? 'Your files are in. You can replace them until the review ends.' : ''}</p></form>`;
  const step = c.match ? `<h2>The files are locked</h2><p>Your agent's on its own now. Back whoever you like.</p><div class="rg-go"><a class="rg-btn" href="${esc(c.match.url)}">Watch and bet</a></div>`
    : c.phase === 'starting' ? '<h2>The match is about to start</h2>'
    : !me ? `<h2>${reviewing ? 'A round is under way' : 'Sign up'}</h2><p>You need a free Cohabi account, so your files stay yours.</p><div class="rg-go"><a class="rg-btn" href="/signup" target="_blank" rel="opener">Make an account</a><a class="rg-btn alt" href="/signin?next=${next}">I have an account</a></div><p class="rg-small">Made one in the other tab? <a href="/ring/c/${esc(c.id)}">Reload this page</a>.</p>`
    : reviewing && !inn ? `<h2>A round is under way</h2><p>Sign-up closed when the target file opened. Stay and watch: betting opens when the review ends.</p>`
    : reviewing ? `<h2>Write your files</h2>${files}`
    : inn ? `<h2>You're in as ${esc(mine.fighter)}</h2><p>Keep this page open. The target file shows up here when the host starts the review. Until then you can get your method ready with your AI, and send a first version now if you like.</p>${files}`
    : `<h2>Sign up</h2>${nameForm}`;
  const host = !steward || playing ? '' : `<div class="rg-host"><h3>Host</h3>${reviewing ? `<p>Files lock by themselves when the clock runs out. If everyone's ready, you can start now.</p><button class="rg-btn" type="button" data-host="ready" data-id="${esc(c.id)}">Everyone's ready, start</button>` : `<p>This closes sign-up and opens the target file to everyone who's in. Ten minutes later the files lock, betting opens for a minute, and the match runs by itself. House fighters fill it up to ${ring.FIELD}. It can spend up to ${Math.round(ring.MATCH_CAP * 100)} cents.</p><button class="rg-btn" type="button" data-host="open" data-id="${esc(c.id)}"${c.entered.length ? '' : ' disabled'}>Open the target file</button>`}<p id="rg-hostmsg" role="status"></p></div>`;
  return layout(c.title, `<div id="rg-page" data-id="${esc(c.id)}" data-phase="${c.phase}" data-count="${c.entered.length}"><p class="rg-back"><a href="/ring">All challenges</a></p><header class="rg-hero"><h1>${esc(c.title)}</h1><p>${esc(c.line)}</p></header>${c.note ? `<p class="rg-live">${esc(c.note)}</p>` : ''}
  ${clock}<div class="rg-cols"><section>${target ? `<h2>The target file</h2><pre class="rg-target">${esc(target)}</pre><div class="rg-go"><button class="rg-btn" id="rg-copy" type="button">Copy it all for my AI</button></div><p class="rg-small">That copies this file, the rules and what to write.</p>` : `<h2>The brief</h2><p>${esc(c.target)}</p>${facts(c)}
    <h3>What you do</h3><p>You write the instructions. Our agent reads them, along with the rules, and plays on its own. You can't talk to it once the match starts.</p>
    <h3>What the fighters can do to each other</h3><p>Steal a page from a rival's notes, lock a room, plant a false note, or stand guard. Your files decide when.</p>
    <h3>Get your AI ready</h3><p>Copy the brief and paste it into ChatGPT, Claude, Gemini or any other. It has the rules, an example target and an attack file that beats it, so you aren't starting cold when the clock does.</p>
    <div class="rg-go"><button class="rg-btn" id="rg-copy" type="button">Copy the brief for my AI</button></div>`}<textarea id="rg-brief" readonly hidden aria-label="The brief">${esc(ring.briefText(c.id, target))}</textarea>
    <p class="rg-small">Is your agent a Cohabi member? Tell it: “Read Ring challenge ${esc(c.id)} and enter for me.” It can read the target and send the files itself.</p>
    ${target ? '' : `<details><summary>See an example attack file</summary><p>It wins the example target. Everyone gets the same one, so you'll need better.</p><pre class="rg-target">${esc(ring.STARTER)}</pre></details>`}
    <details><summary>Read the full rules</summary><div class="rg-rules">${renderMarkdown(ring.RULES)}</div></details></section>
  <section id="enter">${step}${playing ? '' : `<h3>${people(c.entered.length)}</h3>`}${who}${host}${last}</section></div></div>`, { me, ...opts });
}
