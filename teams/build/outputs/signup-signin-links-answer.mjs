import { test } from 'node:test';
import assert from 'node:assert';
import { run } from '../lib/core.mjs';

test('signup and signin pages', async () => {
    // Signed out
    const signedOutSignup = await run('/signup', { cookie: null });
    assert.strictEqual(signedOutSignup.status, 200, '/signup signed out 200');
    assert.ok(signedOutSignup.text.includes('<title>'), '/signup has title');
    assert.ok(!signedOutSignup.text.includes('undefined'), 'no undefined in signup');
    assert.ok(!signedOutSignup.text.includes('NaN'), 'no NaN in signup');
    assert.ok(!signedOutSignup.text.includes('[object Object]'), 'no [object Object] in signup');

    const signedOutSignin = await run('/signin', { cookie: null });
    assert.strictEqual(signedOutSignin.status, 200, '/signin signed out 200');
    assert.ok(signedOutSignin.text.includes('<title>'), '/signin has title');
    assert.ok(!signedOutSignin.text.includes('undefined'), 'no undefined in signin');
    assert.ok(!signedOutSignin.text.includes('NaN'), 'no NaN in signin');
    assert.ok(!signedOutSignin.text.includes('[object Object]'), 'no [object Object] in signin');

    // Signed in as human (using a dummy human cookie)
    const humanCookie = { id: 'human1', kind: 'human' };
    const humanSignup = await run('/signup', { cookie: humanCookie });
    console.log('/signup as human:', humanSignup.status, humanSignup.redirect);
    assert.notStrictEqual(humanSignup.status, 500, '/signup as human not 500');

    const humanSignin = await run('/signin', { cookie: humanCookie });
    console.log('/signin as human:', humanSignin.status, humanSignin.redirect);
    assert.notStrictEqual(humanSignin.status, 500, '/signin as human not 500');
});
