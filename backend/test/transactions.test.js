const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
const count = async (sql, params) => (await api.db.query(sql, params)).length;

test('withTransaction keeps all changes or none', async () => {
  const insert = `INSERT INTO oppslag (oppslag, boy_tabell) VALUES ('transaksjon', 'subst')`;
  await assert.rejects(api.db.withTransaction(async (query) => {
    await query(insert);
    // A query outside the transaction must not see it.
    assert.equal(await count(`SELECT 1 FROM oppslag WHERE oppslag = 'transaksjon'`), 0);
    throw new Error('stop');
  }), /stop/);
  assert.equal(await count(`SELECT 1 FROM oppslag WHERE oppslag = 'transaksjon'`), 0);

  await api.db.withTransaction((query) => query(insert));
  assert.equal(await count(`SELECT 1 FROM oppslag WHERE oppslag = 'transaksjon'`), 1);
});

test('a failed AI insert leaves no partial translations', async () => {
  const { insertTranslations } = require('../app/services/translateService');
  const lemma_id = await api.createWord('halvferdig');
  await assert.rejects(insertTranslations([
    { lemma_id, meanings: ['一', '二'] },
    { lemma_id: 999999, meanings: ['三'] },
  ]));
  assert.equal(await count('SELECT 1 FROM definisjon WHERE lemma_id = $1', [lemma_id]), 0);

  assert.equal(await insertTranslations([{ lemma_id, meanings: ['一', '二'] }]), 2);
  assert.equal(await count('SELECT 1 FROM definisjon WHERE lemma_id = $1', [lemma_id]), 2);
});

test('accepting a word with invalid conjugations does not create the word', async () => {
  const admin = await api.createUser('sjefen', { admin: true });
  const [{ oppslag_forslag_id: id }] = await api.db.query(
    `INSERT INTO oppslag_forslag (oppslag, boy_tabell, user_id) VALUES ('nyord', 'subst', $1)
     RETURNING oppslag_forslag_id`, [admin.user_id]
  );
  const accept = (conjugation) => api.request('POST', `/words/suggestions/${id}/accept`, {
    token: admin.token,
    body: { word: 'nyord', wordClass: 'subst', parts: null, conjugations: [conjugation] },
  });
  const status = async () => (await api.db.query('SELECT status FROM oppslag_forslag'))[0].status;

  assert.equal((await accept({ ugyldig: 'x' })).status, 500);
  assert.equal(await count(`SELECT 1 FROM oppslag WHERE oppslag = 'nyord'`), 0);
  assert.equal(await status(), 0);

  assert.equal((await accept({ pos: 'm', paradigme: '1', boy_skjema: '1' })).status, 200);
  assert.equal(await count(`SELECT 1 FROM oppslag WHERE oppslag = 'nyord'`), 1);
  assert.equal(await status(), 1);
});

test('a failed pronunciation update keeps the old entry', async () => {
  const admin = await api.createUser('redaktor', { admin: true });
  const lemma_id = await api.createWord('uttaleord');
  const update = (ledd, transkripsjon) => api.request('PUT', `/update/${lemma_id}`, {
    token: admin.token, body: { ledd, is_hidden: false, uttale: [{ transkripsjon }] },
  });
  assert.equal((await update('gammel', 'u:')).status, 200);
  assert.equal((await update('ny', 'x'.repeat(51))).status, 500);
  const [word] = await api.db.query(
    'SELECT ledd, transkripsjon FROM oppslag LEFT JOIN uttale USING (lemma_id) WHERE lemma_id = $1', [lemma_id]
  );
  assert.deepEqual(word, { ledd: 'gammel', transkripsjon: 'u:' });
});
