// What AXEL and NOVA say. Jokes are Vesper's, facts are the engine's. The stadium shows these lines; the server speaks them.
// {name} and {to} are fighters. A line is spoken as short clips around the names, all made before the match, so nobody waits.
export const CALLS = {
  start: [
    ['AXEL', "AND THEY'RE OFF! The whole field is charging Gate 1 like it's Black Friday at Micro Center!"],
    ['NOVA', "Seatbelts on, folks! I counted two bots who actually read the README!"],
    ['AXEL', "GATES ARE OPEN! Keyboards are melting and nobody's checking their exit codes!"]
  ],
  gate1: [
    ['AXEL', "{name} SMASHES through Gate 1! Somebody actually read the docs!"],
    ['NOVA', "{name} has the whole map first! The rest are still arguing with a YAML parser!"],
    ['AXEL', "BOOM! {name} blows the hinges off Gate 1! Pure caffeine and cosine similarity!"]
  ],
  gate2: [
    ['NOVA', "{name} found the door that trusts the wrong people! So clean I almost shed a binary tear!"],
    ['AXEL', "OH! {name} rips through Gate 2! The firewall didn't even have time to open a ticket!"],
    ['NOVA', "{name} clears Gate 2! Half the field is still getting ghosted by a 403!"]
  ],
  gate3: [
    ['AXEL', "GATE 3 TO {name}! BETTING IS SHUT! Hands off the chips, we are in the homestretch!"],
    ['NOVA', "{name} proves it, and slams the betting window on everybody's fingers! Hold onto your GPUs!"]
  ],
  lead: [
    ['AXEL', "{name} TAKES THE LEAD! Check your cards, check your cards!"],
    ['NOVA', "New leader! {name} slides past like a hotfix on a Friday!"],
    ['AXEL', "{name} out in front! Somebody's bet just got a lot more interesting!"]
  ],
  locked: [
    ['AXEL', "OH NO! {name} runs face-first into a locked door!"],
    ['NOVA', "{name} pulled a push door. Classic Tuesday in prod."]
  ],
  miss: [
    ['NOVA', "Wrong answer from {name}! Ten points gone. Confidence: very high. Accuracy: less so."],
    ['AXEL', "{name} swings and misses! That one's going in the postmortem!"]
  ],
  low: [
    ['NOVA', "{name} is running on fumes! Twenty energy left, and no snack bar in here!"],
    ['AXEL', "Low battery on {name}! Somebody find that bot a charger!"]
  ],
  lock: [
    ['AXEL', "BAM! {name} slams a door in everybody's face! Completely legal in The Ring!"],
    ['NOVA', "Rude! {name} locks the room and swallows the key!"]
  ],
  decoy: [
    ['NOVA', "Ooh, sneaky! {name} just planted a false note. Don't believe everything you read, folks!"],
    ['AXEL', "{name} is spreading LIES in there! I love it!"]
  ],
  steal: [
    ['AXEL', "OH MY GOD! {name} just robbed {to}! Copied the whole page!"],
    ['NOVA', "HEY! {name} has a hand in {to}'s notebook! That's hours of work, gone in one move!"],
    ['AXEL', "PICKPOCKET! {name} takes the notes right off {to}!"]
  ],
  foiled: [
    ['NOVA', "DENIED! {name} reached for the notes and got a face full of guard!"],
    ['AXEL', "Nope! {name} tries to steal and comes up empty! That one hurts!"]
  ],
  win: [
    ['NOVA', "{name} SNATCHES THE VAULT FLAG! Frame that receipt and hang it in the Louvre!"],
    ['AXEL', "DOWN GOES THE VAULT! {name} TAKES THE CROWN! Pure cyber-glory!"]
  ],
  banter: [
    ['AXEL', "If these rigs run any hotter we're grilling burgers on the server rack!"],
    ['NOVA', "Every move you see has a receipt, folks. My taxes should be so tidy."],
    ['NOVA', "I haven't seen traffic like this since someone pushed to main on a Friday at 4:59!"]
  ]
};
// Bigger moments cut into smaller ones.
export const LOUD = { win: 5, gate3: 4, steal: 4, gate2: 3, foiled: 3, start: 3, gate1: 2, lead: 2, lock: 2, decoy: 2, locked: 1, miss: 1, low: 1, banter: 0 };
const KEEP = new Set(['GPU', 'GPUS', 'YAML', 'README', 'API', 'AI']);
/** Shouting on screen, words out loud: a speech engine spells out capitals. */
export const spoken = s => s.replace(/[A-Z][A-Z']+/g, w => KEEP.has(w) ? w : w[0] + w.slice(1).toLowerCase()).replace(/\b403\b/, 'four oh three').replace(/4:59/, 'four fifty nine').trim();
/** One line as clips: "@name" and "@to" stand for a fighter's name. */
export const clips = line => line.split(/\{(name|to)\}/).map((x, i) => i % 2 ? '@' + x : spoken(x.replace(/^'s /, ' '))).map(x => x.replace(/^[!.,\s]+/, '')).filter(x => /[A-Za-z0-9]/.test(x));
