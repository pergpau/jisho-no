const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
let n = 0;
let users;

const post = (forslag_id, action, user, body = {}) =>
  api.request('POST', `/forslag/${forslag_id}/${action}`, { token: user.token, body });
const vote = (id, user) => post(id, 'stem', user, { type: 1 });

async function createSuggestion(votes = 0) {
  users ??= {
    owner: await api.createUser('eieren'),
    admin: await api.createUser('sjefen', { admin: true }),
    voters: await Promise.all(['stemmeen', 'stemmeto', 'stemmetre', 'stemmefire'].map((u) => api.createUser(u))),
  };
  const lemma_id = await api.createWord(`ord${n++}`);
  const [{ forslag_id }] = await api.db.query(
    'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon) VALUES ($1, $2, $3) RETURNING forslag_id',
    [lemma_id, users.owner.user_id, '家']
  );
  for (const voter of users.voters.slice(0, votes)) {
    assert.equal((await vote(forslag_id, voter)).status, 200);
  }
  const definitions = () => api.db.query('SELECT * FROM definisjon WHERE lemma_id = $1 ORDER BY prioritet', [lemma_id]);
  const suggestion = async () => (await api.db.query('SELECT * FROM forslag WHERE forslag_id = $1', [forslag_id]))[0];
  const votesLeft = async () => (await api.db.query('SELECT 1 FROM stemmer WHERE forslag_id = $1', [forslag_id])).length;
  return { forslag_id, lemma_id, definitions, suggestion, votesLeft };
}

test('approving twice adds one definition', async () => {
  const s = await createSuggestion();
  const results = await Promise.all([1, 2, 3].map(() => post(s.forslag_id, 'godkjenn', users.admin)));
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 400, 400]);
  assert.equal((await s.definitions()).length, 1);
  assert.equal((await s.suggestion()).status, 2);
});

test('three votes approve a suggestion once', async () => {
  const s = await createSuggestion(2);
  await Promise.all(users.voters.slice(2).map((voter) => vote(s.forslag_id, voter)));
  assert.equal((await s.definitions()).length, 1);
  assert.equal((await s.suggestion()).status, 1);
});

test('voting again removes the vote', async () => {
  const s = await createSuggestion(1);
  assert.equal((await vote(s.forslag_id, users.voters[0])).status, 200);
  assert.equal(await s.votesLeft(), 0);
});

test('an admin can change the text while approving', async () => {
  const s = await createSuggestion();
  await post(s.forslag_id, 'godkjenn', users.admin, { redigert_forslag: '家屋', endret: true });
  assert.equal((await s.definitions())[0].definisjon, '家屋');
  assert.equal((await s.suggestion()).forslag_definisjon, '家屋');
  assert.equal((await s.suggestion()).status, 3);
});

test('a suggestion can replace an existing definition', async () => {
  const s = await createSuggestion();
  const [{ def_id }] = await api.db.query(
    `INSERT INTO definisjon (lemma_id, definisjon, source) VALUES ($1, '古い', 'AI') RETURNING def_id`, [s.lemma_id]
  );
  await api.db.query('UPDATE forslag SET replaces_def_id = $1 WHERE forslag_id = $2', [def_id, s.forslag_id]);
  assert.equal((await post(s.forslag_id, 'godkjenn', users.admin)).status, 200);
  const definitions = await s.definitions();
  assert.equal(definitions.length, 1);
  assert.equal(definitions[0].definisjon, '家');
  assert.equal(definitions[0].source, 'USER');
});

test('editing a suggestion resets its votes', async () => {
  const s = await createSuggestion(2);
  assert.equal((await post(s.forslag_id, 'rediger', users.owner, { redigert_forslag: '別' })).status, 200);
  assert.equal((await s.suggestion()).forslag_definisjon, '別');
  assert.equal(await s.votesLeft(), 0);
});

test('only the owner can edit, and only while it is open', async () => {
  const s = await createSuggestion(1);
  const edit = { redigert_forslag: '別' };
  assert.equal((await post(s.forslag_id, 'rediger', users.voters[0], edit)).status, 404);
  assert.equal(await s.votesLeft(), 1);
  await post(s.forslag_id, 'godkjenn', users.admin);
  assert.equal((await post(s.forslag_id, 'rediger', users.owner, edit)).status, 400);
  assert.equal((await s.suggestion()).forslag_definisjon, '家');
});

test('an approved suggestion cannot be rejected', async () => {
  const s = await createSuggestion();
  await post(s.forslag_id, 'godkjenn', users.admin);
  assert.equal((await post(s.forslag_id, 'avvis', users.admin)).status, 400);
  assert.equal((await s.suggestion()).status, 2);
});

test('simultaneous approvals for one word get different priorities', async () => {
  const s = await createSuggestion();
  const ids = [s.forslag_id];
  for (const text of ['二', '三', '四']) {
    const [{ forslag_id }] = await api.db.query(
      'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon) VALUES ($1, $2, $3) RETURNING forslag_id',
      [s.lemma_id, users.owner.user_id, text]
    );
    ids.push(forslag_id);
  }
  await Promise.all(ids.map((id) => post(id, 'godkjenn', users.admin)));
  assert.deepEqual((await s.definitions()).map((d) => d.prioritet), [1, 2, 3, 4]);
});
