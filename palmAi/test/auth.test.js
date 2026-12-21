const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../assets/auth.js');

test('both providers are offered', () => {
  assert.deepEqual(A.PROVIDERS.map((p) => p.id), ['github', 'google']);
  assert.match(A.loginUrl('github', 'https://example.com/'), /\/auth\/github\?return_to=/);
  assert.match(A.loginUrl('google', 'https://example.com/'), /\/auth\/google\?return_to=/);
});

test('setup state until OAuth secrets are configured', async () => {
  assert.equal(A.isConfigured(null, 'github'), false);
  assert.equal(A.isConfigured({}, 'google'), false);
  assert.equal(A.isConfigured({ githubConfigured: true }, 'github'), true);
  assert.equal(A.isConfigured({ providers: { google: { configured: true } } }, 'google'), true);
  const down = await A.checkStatus(() => Promise.reject(new Error('404')));
  assert.deepEqual([down.github, down.google], [false, false]);
});

test('colored icons and exact Ji setup steps', () => {   assert.match(A.PROVIDERS[0].icon, /#24292f/);   assert.match(A.PROVIDERS[1].icon, /#FF3D00/);   assert.match(A.setupSteps(A.PROVIDERS[0]), /auth\/github\/callback/);   assert.match(A.setupSteps(A.PROVIDERS[1]), /GOOGLE_CLIENT_SECRET/);   assert.equal(A.SITE_URL, 'https://rowdy-ai-hq.github.io/Card-a-Rowt/'); });  test('callback return parses GitHub and Google users', () => {
  const gh = A.parseAuthReturn('#palmai_user=' + encodeURIComponent(JSON.stringify({ provider: 'github', id: 42, login: 'octo', name: 'Octo', avatar_url: 'https://a/b.png' })));
  assert.equal(gh.user.login, 'octo');
  assert.equal(A.usageUserId(gh.user), 'github:42');
  const gg = A.parseAuthReturn('#palmai_user=' + encodeURIComponent(JSON.stringify({ provider: 'google', sub: 'g1', email: 'a@example.com', name: 'A', picture: 'https://a/c.png' })));
  assert.equal(gg.user.provider, 'google');
  assert.equal(gg.user.avatar_url, 'https://a/c.png');
  assert.equal(A.usageUserId(gg.user), 'google:g1');
  assert.equal(A.usageUserId(null, 'device-1'), 'device-1');
});
