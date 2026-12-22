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
