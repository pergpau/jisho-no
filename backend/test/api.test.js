const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

test('health check responds', async () => {
  assert.equal((await api.request('GET', '/health')).status, 200);
});

test('search finds a word with a definition', async () => {
  await api.createWord('hus', { definisjon: '家' });
  const res = await api.request('GET', '/search?q=hus');
  assert.equal(res.status, 200);
  assert.equal(res.body[0].definisjoner[0].definisjon, '家');
});

test('protected routes need a token', async () => {
  const user = await api.createUser('vanlig');
  const url = `/bruker/${user.user_id}`;
  assert.equal((await api.request('GET', url)).status, 401);
  assert.equal((await api.request('GET', url, { token: user.token })).status, 200);
});
