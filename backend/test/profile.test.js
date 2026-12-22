const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

const update = (user, changes) => api.request('POST', `/bruker/${user.user_id}/oppdater`, {
  token: user.token,
  body: {
    gammelt_passord: 'password', nytt_passord: '', epost: user.epost, locale: 'no',
    oppdateringer: { opp_periode: 7, opp_kommentar_eget: 1, opp_svar: 1 },
    ...changes,
  },
});

test('the profile can be saved in Japanese', async () => {
  const user = await api.createUser('japansk');
  assert.equal((await update(user, { locale: 'ja' })).status, 200);
  const profile = await api.request('GET', `/bruker/${user.user_id}`, { token: user.token });
  assert.equal(profile.body.locale, 'ja');
  assert.equal((await update(user, { locale: 'jp' })).status, 400);
});
