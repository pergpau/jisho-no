const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

test('the user list has no password hashes', async () => {
  const admin = await api.createUser('sjefen', { admin: true });
  const res = await api.request('GET', '/brukere', { token: admin.token });
  assert.equal(res.status, 200);
  assert.deepEqual(Object.keys(res.body[0]).sort(), [
    'admin', 'brukernavn', 'epost', 'opp_periode', 'opprettet', 'sist_innlogget', 'sist_sett', 'user_id',
  ]);
});
