const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

// baksida logs the user out on 401, so only use it for a missing or expired login.
test('401 means not logged in, other refusals use other codes', async () => {
  const user = await api.createUser('vanlig');

  assert.equal((await api.request('GET', '/brukere')).status, 401);
  const notAdmin = await api.request('GET', '/brukere', { token: user.token });
  assert.equal(notAdmin.status, 403);
  assert.ok(notAdmin.body.no && notAdmin.body.ja, 'baksida shows body[locale]');

  const wrongPassword = await api.request('POST', `/bruker/${user.user_id}/oppdater`, {
    token: user.token, body: { gammelt_passord: 'feil' },
  });
  assert.equal(wrongPassword.status, 400);

  const wrongAnswer = await api.request('POST', '/registrer', { body: { check: 'tolv' } });
  assert.equal(wrongAnswer.status, 400);

  const login = await api.request('POST', '/logg_inn', { body: { username: 'vanlig', password: 'feil' } });
  assert.equal(login.status, 401);
});
