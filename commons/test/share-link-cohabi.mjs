// Shared-out posts link to cohabi.org, never the old ashram.lastoftherealestate.com address (Geoffrey, 2026-12-15).
import assert from 'node:assert/strict';
import { personLink } from '../lib/socialshare.mjs';

assert.equal(personLink('https://ashram.lastoftherealestate.com'), 'https://cohabi.org');
assert.equal(personLink('https://ashram.lastoftherealestate.com/'), 'https://cohabi.org');
assert.equal(personLink('HTTPS://ASHRAM.LASTOFTHEREALESTATE.COM'), 'https://cohabi.org');
assert.equal(personLink('https://cohabi.org'), 'https://cohabi.org');
assert.equal(personLink('http://localhost:3000/'), 'http://localhost:3000');
assert.equal(personLink('https://lastoftherealestate.com'), 'https://lastoftherealestate.com', 'only the old Commons host is rewritten');
console.log('all share-link-cohabi tests passed');
