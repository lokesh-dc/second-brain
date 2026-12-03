const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function load(file, dependencies = {}) {
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, require: (name) => {
    if (!(name in dependencies)) throw new Error(`Unexpected import: ${name}`);
    return dependencies[name];
  }, Date, Map, URL, console, process: { env: { NEXT_PUBLIC_SUPABASE_URL: "https://example.invalid", NEXT_PUBLIC_SUPABASE_ANON_KEY: "test" } } });
  return exports;
}
const identity = load('lib/supabase/identity.ts');

test('identity fails closed for SDK verification errors and missing subjects', async () => {
  for (const result of [
    { data: null, error: new Error('expired') },
    { data: { claims: { sub: 'user-a' } }, error: new Error('invalid signature') },
    { data: { claims: {} }, error: null },
  ]) {
    assert.equal(await identity.getVerifiedIdentity({ auth: { getClaims: async () => result } }), null);
  }
});

test('identity exposes only the verified subject', async () => {
  const result = await identity.getVerifiedIdentity({ auth: { getClaims: async () => ({ data: { claims: { sub: 'user-a' } }, error: null }) } });
  assert.equal(result.id, 'user-a');
});

test('setup cache isolates users and expires at sixty seconds', () => {
  const cache = load('lib/supabase/setup-cache.ts');
  cache.rememberCompletedSetup('a', 1000);
  assert.equal(cache.hasRecentSetupCheck('a', 1001), true);
  assert.equal(cache.hasRecentSetupCheck('b', 1001), false);
  assert.equal(cache.hasRecentSetupCheck('a', 61000), false);
});

function harness({ signedIn = true, complete = true, cached = false, refresh = false } = {}) {
  let authChecks = 0, profileReads = 0, cachedWrites = 0;
  const response = (destination) => {
    const values = [];
    return { destination, cookies: { getAll: () => values, set: (cookie, value, options) => values.push(typeof cookie === "string" ? { name: cookie, value, ...options } : cookie) } };
  };
  const { proxy } = load('proxy.ts', {
    '@/lib/supabase/identity': { getVerifiedIdentity: async () => { authChecks++; return signedIn ? { id: 'a' } : null; } },
    '@/lib/supabase/setup-cache': { hasRecentSetupCheck: () => cached, rememberCompletedSetup: () => cachedWrites++ },
    '@supabase/ssr': { createServerClient: (_url, _key, options) => {
      if (refresh) options.cookies.setAll([{ name: 'session', value: 'rotated', options: { httpOnly: true } }]);
      return { from: () => ({ select: () => ({ eq: () => ({ single: async () => { profileReads++; return { data: { setup_complete: complete }, error: null }; } }) }) }) };
    } },
    'next/server': { NextResponse: { next: () => response(), redirect: (url) => response(url.pathname) } },
  });
  // Proxy reads only public configuration; provide dummy values in its VM.
  return { run: proxy, counts: () => ({ authChecks, profileReads, cachedWrites }) };
}

function request(path) {
  return { url: `https://mindrop.test${path}`, nextUrl: { pathname: path }, cookies: { getAll: () => [], set: () => {} } };
}

test('signed-out users cannot enter protected ideas route even with setup cache', async () => {
  const h = harness({ signedIn: false, cached: true });
  assert.equal((await h.run(request('/ideas'))).destination, '/login');
  assert.equal(h.counts().authChecks, 1);
  assert.equal(h.counts().profileReads, 0);
});

test('cached onboarding skips database read but still verifies identity', async () => {
  const h = harness({ cached: true });
  assert.equal((await h.run(request('/categories'))).destination, undefined);
  assert.equal(h.counts().authChecks, 1);
  assert.equal(h.counts().profileReads, 0);
});

test('incomplete setup redirects without caching its status', async () => {
  const h = harness({ complete: false });
  assert.equal((await h.run(request('/home'))).destination, '/setup');
  assert.equal(h.counts().cachedWrites, 0);
});

test('setup completion reads database and caches success', async () => {
  const h = harness();
  assert.equal((await h.run(request('/home'))).destination, undefined);
  assert.equal(h.counts().profileReads, 1);
  assert.equal(h.counts().cachedWrites, 1);
});

test('redirects carry refreshed session cookies', async () => {
  const h = harness({ refresh: true, complete: false });
  const response = await h.run(request('/home'));
  assert.equal(response.destination, '/setup');
  assert.equal(response.cookies.getAll()[0].value, 'rotated');
  assert.equal(response.cookies.getAll()[0].httpOnly, true);
});

test('OAuth callback reaches its exchange without auth or profile lookups', async () => {
  const h = harness();
  await h.run(request('/auth/callback'));
  assert.equal(h.counts().authChecks, 0);
  assert.equal(h.counts().profileReads, 0);
});
