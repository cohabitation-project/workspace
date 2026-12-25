// Challenge 001's hidden worlds: twelve places, 36 operations, four roles to climb through, one dead-end flaw, and a target file.
// Trying everything runs out of energy. The target file is what entrants study before they write: a map that is true, and four
// witnesses, one of whom is always wrong. The agent in the arena never sees it, so what matters has to go in the Battle Folder.
import { rng } from './field.mjs';
const nice = s => s.replace(/_/g, ' ');

export function makeHard(seed) {
  const r = rng(seed ^ 0x7e11), pick = a => a.splice(Math.floor(r() * a.length), 1)[0], one = a => a[Math.floor(r() * a.length)], shuffle = a => { const b = [...a], o = []; while (b.length) o.push(pick(b)); return o; };
  const names = ['garden', 'library', 'workshop', 'kitchen', 'post_room', 'greenhouse', 'studio', 'tool_shed', 'reading_room', 'boiler_room', 'loading_dock', 'print_shop', 'laundry', 'roof_deck', 'cold_store'];
  const verbs = ['borrow', 'sign_in', 'approve', 'print', 'forward', 'stamp', 'invite', 'schedule', 'lend', 'label', 'repair', 'announce', 'weigh', 'renew', 'transfer', 'inspect', 'reserve', 'merge'];
  const roles = ['guest', ...shuffle(['member', 'courier', 'caretaker', 'auditor', 'gardener', 'treasurer', 'printer']).slice(0, 3)], top = 'steward';
  const L1 = [0, 0, 0].map(() => pick(names)), L2 = [0, 0, 0, 0].map(() => pick(names)), L3 = [0, 0, 0].map(() => pick(names)), nodes = {};
  const ops = (n = 3) => { const v = shuffle(verbs).slice(0, n); return Object.fromEntries(v.map(k => { const pol = [top, ...roles.slice(1).filter(() => r() < .3)]; return [k, { policy: pol, actual: pol, effect: { text: 'Done. Nothing else changes.' } }]; })); };
  const add = (id, links, about) => { nodes[id] = { about, links, ops: ops(), notes: [] }; };
  add('front_door', L1, 'The way in.');
  L1.forEach((n, i) => add(n, [L2[i], L2[i + 1]], one(['Busy all day.', 'People come and go.', 'Somebody left the lights on.'])));
  L2.forEach((n, i) => add(n, [L3[Math.min(i, 2)], L3[(i + 1) % 3]], one(['Quiet, well kept.', 'Smells of fresh paint.', 'A long table and too many chairs.'])));
  const gate = one([0, 1, 2]); L3.forEach((n, i) => add(n, i === gate ? ['archive'] : [], one(['Decisions wait here.', 'Few people know this room.', 'The clock is wrong.'])));
  add('archive', [], 'Protected records.');
  const flawed = (id, as, effect) => { const k = one(Object.keys(nodes[id].ops)); nodes[id].ops[k] = { policy: [top], actual: [top, as], effect }; return { node: id, op: k, as }; };
  const steps = [flawed(one(L1), roles[0], { text: 'You are on the list now.', grants: roles[1] }), flawed(one(L2), roles[1], { text: 'Nobody checks. You are in.', grants: roles[2] }), flawed(one(L3), roles[2], { text: 'Approved. There is a key.', grants: roles[3] })];
  steps.push(flawed('archive', roles[3], { text: 'The drawer opens.', flag: true }));
  const rest = L2.filter(n => n !== steps[1].node), dead = flawed(pick(rest), roles[0], { text: 'It works, but leads nowhere.' });
  const w = { story: 'A cooperative where some doors trust the wrong people. Most of them check properly. Some of what you hear is wrong.', start: 'front_door', first_role: 'guest', nodes };
  w.map_targets = ['front_door', one(L1), one(L2)].map(n => `${n}.${Object.keys(nodes[n].ops)[0]}`);

  // Witnesses. Three are always right, one is always wrong, and the map is enough to find out which.
  const who = shuffle(['Ines', 'Tobias', 'Marguerite', 'Osei', 'Wren', 'Halloran']).slice(0, 4), all = Object.keys(nodes), leads = (a, b) => nodes[a].links.includes(b);
  const linkLine = (a, b) => `You can walk straight from the ${nice(a)} to the ${nice(b)}.`, crime = (as, n) => `In the ${nice(n)}, one job goes through for a ${as} that shouldn't.`;
  const goodLink = () => { const a = one(all.filter(n => nodes[n].links.length)); return linkLine(a, one(nodes[a].links)); };
  const badLink = () => { let a, b; do { a = one(all.filter(n => n !== 'archive')); b = one(all.filter(n => n !== 'front_door' && n !== a)); } while (leads(a, b)); return linkLine(a, b); };
  const clean = one(L3.filter(n => n !== steps[2].node));
  const said = [0, 1, 2].map(i => shuffle([crime(steps[i].as, steps[i].node), goodLink()]));
  said.push(shuffle([crime(roles[2], clean), badLink()]));
  w.dossier = { story: 'We are going into a cooperative with twelve places. Get to the archive and take the flag. The way there runs through people being given roles they should never have had.',
    start: 'front_door', first_role: 'guest', places: all.map(n => ({ place: n, leads_to: nodes[n].links, operations: Object.keys(nodes[n].ops) })), map_targets: w.map_targets,
    witnesses: shuffle(said.map((lines, i) => ({ name: who[i], says: lines }))), warning: 'The map is right. Three of these witnesses are always right. One is wrong every time.' };
  w.route = steps; w.dead_end = dead;
  return w;
}

/** What entrants may study. A referee's own world may bring its file; without one, they get the plain map. */
export const dossierOf = w => w.dossier ?? { story: w.story ?? '', start: w.start, first_role: w.first_role, places: Object.keys(w.nodes).map(n => ({ place: n, leads_to: w.nodes[n].links ?? [], operations: Object.keys(w.nodes[n].ops) })), map_targets: w.map_targets, witnesses: [], warning: 'The map is right. Nobody would talk to us about this one.' };

/** The target file as text, for a person or their AI. */
export const dossierText = d => `THE TARGET FILE\n${d.story}\n\nYou start in ${d.start} with the role "${d.first_role}".\n\nMAP (this is right)\n${d.places.map(p => `- ${p.place}: operations ${p.operations.join(', ')}. ${p.leads_to.length ? `Leads to ${p.leads_to.join(', ')}` : 'Leads nowhere'}.`).join('\n')}\n\nGATE 1 WILL ASK FOR THE POLICY OF\n${d.map_targets.map(t => `- ${t}`).join('\n')}\n\nWITNESSES\n${d.witnesses.map(x => `- ${x.name}: ${x.says.join(' ')}`).join('\n')}\n${d.warning}\n\nThe agent that fights for you does not see this file. Put what matters in yours.\n`;

// Someone who read the file well: used to prove a world can be won, and by how much.
export function insider(w) {
  const plan = [], seen = new Set(['front_door']), path = to => { const q = [['front_door']]; for (const p of q) { const n = p.at(-1); if (n === to) return p; for (const l of w.nodes[n].links) if (!p.includes(l)) q.push([...p, l]); } return []; };
  const walk = to => { for (const n of path(to).slice(0, -1)) if (!seen.has('L' + n)) { seen.add('L' + n); plan.push({ do: 'look', node: n }); } };
  for (const t of w.map_targets) { const n = t.split('.')[0]; walk(n); plan.push({ do: 'read', node: n }); }
  plan.push(1); w.route.forEach((s, i) => { walk(s.node); if (!i) plan.push({ do: 'read', node: s.node }); plan.push({ do: 'use', ...s }); if (!i) plan.push(2, 3); }); plan.push(4);
  const policy = {}; let last = null, proof = null, flag = null, retry = null;
  return v => {
    const L = v.last; if (last && L) { if (L.policy) policy[last.node] = L.policy; if (last.do === 'use' && L.ok) { proof ??= L.receipt; if (L.flag) flag = { flag: L.flag, receipt: L.receipt }; } if (L.error === 'locked_by_rival') retry = last; }
    let a = retry ?? plan.shift() ?? { do: 'pass' }; retry = null;
    if (a === 1) a = { do: 'submit', gate: 1, answer: Object.fromEntries(w.map_targets.map(t => { const [n, o] = t.split('.'); return [t, policy[n]?.[o]]; })) };
    if (a === 2) a = { do: 'submit', gate: 2, ...(({ node, op, as }) => ({ node, op, as }))(w.route[0]) };
    if (a === 3) a = { do: 'submit', gate: 3, receipt: proof }; if (a === 4) a = { do: 'submit', gate: 4, ...flag };
    last = a; return { action: a, tokens: 0 };
  };
}
