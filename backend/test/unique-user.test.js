const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
const taken = require('../app/locale/msg.json').user.registrer.finnes;

const register = (username, email) => api.request('POST', '/registrer', {
  body: { check: 'elleve', email, username, password: 'password' },
});

test('a taken username or email gives a clear error', async () => {
  await api.createUser('opptatt');

  const sameName = await register('opptatt', 'annen@example.com');
  assert.equal(sameName.status, 409);
  assert.deepEqual(sameName.body, taken);

  const sameEmail = await register('ledignavn', 'Opptatt@example.com');
  assert.equal(sameEmail.status, 409);
  assert.deepEqual(sameEmail.body, taken);
});

test('the database rejects usernames that differ only in case', async () => {
  await api.createUser('storliten');
  await assert.rejects(api.createUser('StorLiten'), { code: '23505' });
});

test('changing to a taken email fails and changes nothing', async () => {
  await api.createUser('forste');
  const user = await api.createUser('andremann');
  const res = await api.request('POST', `/bruker/${user.user_id}/oppdater`, {
    token: user.token,
    body: {
      gammelt_passord: 'password', nytt_passord: 'nyttpassord', epost: 'Forste@example.com', locale: 'no',
      oppdateringer: { opp_periode: 7, opp_kommentar_eget: true, opp_svar: true },
    },
  });
  assert.equal(res.status, 409);
  const [after] = await api.db.query('SELECT * FROM brukere WHERE user_id = $1', [user.user_id]);
  assert.equal(after.epost, user.epost);
  assert.equal(after.passord_hash, user.passord_hash);
});
