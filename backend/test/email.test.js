const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

const register = (email, username = 'nybruker') => api.request('POST', '/registrer', {
  body: { check: 'elleve', email, username, password: 'password' },
});

test('a crafted email cannot block the server', async () => {
  const start = Date.now();
  const res = await register('a'.repeat(31) + '!');
  assert.equal(res.status, 400);
  assert.ok(Date.now() - start < 500, `took ${Date.now() - start} ms`);
});

test('plus addresses and long top-level domains are accepted', async () => {
  assert.equal((await register('ola+jisho@example.info', 'olaolaola')).status, 201);
});

test('invalid emails are rejected when registering', async () => {
  const invalid = ['ola', 'ola@', '@example.no', 'ola@example', 'a b@example.no',
    'ola@example.no,kari@example.no', `${'a'.repeat(50)}@example.no`, ['ola@example.no']];
  for (const email of invalid) {
    assert.equal((await register(email)).status, 400, String(email));
  }
});

test('the profile update uses the same rules', async () => {
  const user = await api.createUser('profiltest');
  const update = (epost) => api.request('POST', `/bruker/${user.user_id}/oppdater`, {
    token: user.token,
    body: {
      gammelt_passord: 'password', nytt_passord: '', epost, locale: 'no',
      oppdateringer: { opp_periode: 7, opp_kommentar_eget: true, opp_svar: true },
    },
  });
  assert.equal((await update('ola@example')).status, 400);
  assert.equal((await update('ola+ny@example.info')).status, 200);
});
