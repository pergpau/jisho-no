const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

test('only the owner can remove a suggestion and its votes', async () => {
  const owner = await api.createUser('forslagseier');
  const other = await api.createUser('enannen');
  const lemma_id = await api.createWord('hus');
  const [{ forslag_id }] = await api.db.query(
    'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon) VALUES ($1, $2, $3) RETURNING forslag_id',
    [lemma_id, owner.user_id, '家']
  );
  const url = `/forslag/${forslag_id}`;
  await api.request('POST', `${url}/stem`, { token: other.token, body: { type: 1 } });
  const votes = () => api.db.query('SELECT * FROM stemmer WHERE forslag_id = $1', [forslag_id]);
  assert.equal((await votes()).length, 1);

  const denied = await api.request('POST', `${url}/fjern`, { token: other.token });
  assert.equal((await votes()).length, 1, 'votes must survive a request from another user');
  assert.equal(denied.status, 404);

  const allowed = await api.request('POST', `${url}/fjern`, { token: owner.token });
  assert.equal(allowed.status, 200);
  assert.equal((await votes()).length, 0);
});
