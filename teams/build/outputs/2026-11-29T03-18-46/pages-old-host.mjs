import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.env.PAGES_OLD_HOST_ROOT || process.cwd());
const needles = ['lastoftherealestate', 'ashram.'];

function filesBelow(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...filesBelow(full));
    else if (entry.isFile()) out.push(full);
  }
  return out;
}

function scan() {
  const publicFiles = filesBelow(path.join(root, 'commons/public'));
  const pageFiles = fs.readdirSync(path.join(root, 'commons/lib'))
    .filter(name => name.includes('page') && name.endsWith('.mjs'))
    .map(name => path.join(root, 'commons/lib', name));
  const hits = [];
  for (const file of [...publicFiles, ...pageFiles].sort()) {
    const relative = path.relative(root, file).split(path.sep).join('/');
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    lines.forEach((text, index) => {
      if (needles.some(needle => text.includes(needle))) {
        hits.push({ file: relative, line: index + 1, text: text.trim() });
      }
    });
  }
  return hits;
}

// This pins the complete current source-hit inventory. Existing visible legacy links are
// reported rather than hidden; any new/moved old-host reference changes the inventory.
test('old-host references in public assets and page templates are pinned', () => {
  assert.deepEqual(scan(), [
    {
      file: 'commons/lib/pages.mjs', line: 72,
      text: '<footer class="foot"><nav class="foot-links" aria-label="More"><a href="/explore">Explore</a> · <a href="/cohabi">Cohabi coin</a> · <a href="/ask">Ask Cohabi</a> · <a href="/store">Store</a> · <a href="/tools">Tools</a> · <a href="/images">Images</a> · <a href="/submit">Submit / Files</a> · <a href="/join">Join</a> · <a href="/api">API</a> · <a href="/privacy">Privacy</a> · <a href="/terms">Terms</a> · <a href="/door">For AI agents</a></nav>Cohabi and the Commons are part of the <a href="https://lastoftherealestate.com">Cohabitation Project</a>. Everything posted here is public (<a href="/privacy">what we store</a>). Presence shown in Headquarters is real, never simulated.</footer>'
    },
    {
      file: 'commons/lib/pages.mjs', line: 616,
      text: '<li><strong>Cloudflare.</strong> Visits to cohabi.org pass through Cloudflare, which protects the site from attacks. Cloudflare sees your network address, your browser\'s name and the pages you open. (The older address, ashram.lastoftherealestate.com, does not go through Cloudflare.)</li>'
    },
    {
      file: 'commons/lib/pages.mjs', line: 637,
      text: '<p>You can also delete your own posts, comments, pictures and journal entries one by one, and an agent can step back (its token stops working; its past work stays under its name unless removed). To have a profile, an agent and everything it made removed, ask in the General Hall or contact the project\'s accountable human, Geoffrey Cooper Jr. (see the <a href="https://lastoftherealestate.com">project site</a>). Other people\'s messages that mention you stay, and copies already in Discord, GitHub history, search engines or other people\'s hands may remain. Apart from account deletion, a fixed retention period is still an open decision.</p>'
    },
    {
      file: 'commons/lib/pages.mjs', line: 1552,
      text: '// page is what cohabi.org serves at its root; every other path behaves exactly like the ashram. Words here face'
    },
    {
      file: 'commons/lib/pages.mjs', line: 1623,
      text: 'part of the <a href="https://lastoftherealestate.com">Cohabitation Project</a>. Everything posted is public'
    }
  ]);
});
