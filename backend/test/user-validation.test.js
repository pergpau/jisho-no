const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

test('incomplete user input gives a client error, not a server error', async (t) => {
  const user = await api.createUser('vanlig');
  const profile = `/bruker/${user.user_id}/oppdater`;
  const newUser = { check: 'elleve', email: 'a@example.no', username: 'nybruker', password: 'password' };
  const cases = [
    ['/logg_inn', undefined],
    ['/logg_inn', {}],
    ['/logg_inn', { username: 'vanlig' }],
    ['/logg_inn', { username: ['vanlig'], password: 'password' }],
    ['/registrer', undefined],
    ['/registrer', {}],
    ['/registrer', { ...newUser, password: 123456 }],
    ['/registrer', { ...newUser, username: ['nybruker'] }],
    [profile, undefined],
    [profile, {}],
    [profile, { gammelt_passord: 'password' }],
    [profile, { gammelt_passord: 'password', nytt_passord: 5, epost: user.epost, locale: 'no', oppdateringer: {} }],
  ];
  for (const [url, body] of cases) {
    await t.test(`${url} ${JSON.stringify(body) ?? ''}`, async () => {
      const { status } = await api.request('POST', url, { token: user.token, body });
      assert.ok(status >= 400 && status < 500, `status ${status}`);
    });
  }
});

test('the profile is saved completely or not at all', async () => {
  const user = await api.createUser('profil');
  const save = (body) => api.request('POST', `/bruker/${user.user_id}/oppdater`, {
    token: user.token,
    body: { gammelt_passord: 'password', nytt_passord: 'nyttpassord', epost: 'Ny@example.com', locale: 'ja', ...body },
  });
  const row = async () => (await api.db.query(
    `SELECT epost, locale, passord_hash, opp_periode, opp_kommentar_eget, opp_svar
     FROM brukere WHERE user_id = $1`, [user.user_id]
  ))[0];
  const before = await row();

  for (const oppdateringer of [
    { opp_periode: 1 },
    { opp_periode: 1, opp_kommentar_eget: 1 },
    { opp_periode: 1, opp_kommentar_eget: 1, opp_svar: 'ja' },
    { opp_periode: 1, opp_kommentar_eget: 2, opp_svar: 1 },
  ]) {
    assert.equal((await save({ oppdateringer })).status, 400);
    assert.deepEqual(await row(), before);
  }

  // true/false as well as 1/0: checkboxes send booleans unless told otherwise.
  assert.equal((await save({ oppdateringer: { opp_periode: 1, opp_kommentar_eget: false, opp_svar: true } })).status, 200);
  const { passord_hash, ...after } = await row();
  assert.deepEqual(after, { epost: 'ny@example.com', locale: 'ja', opp_periode: 1, opp_kommentar_eget: 0, opp_svar: 1 });
  assert.notEqual(passord_hash, before.passord_hash);

  // An empty new password keeps the current one.
  const settings = { opp_periode: 7, opp_kommentar_eget: 1, opp_svar: 0 };
  assert.equal((await save({ gammelt_passord: 'nyttpassord', nytt_passord: '', oppdateringer: settings })).status, 200);
  assert.equal((await row()).passord_hash, passord_hash);
});
