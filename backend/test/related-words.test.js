const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
const count = async () => (await api.db.query('SELECT COUNT(*)::int AS n FROM relaterte_oppslag'))[0].n;

test('related words can be rebuilt with more than 32,767 rows', async () => {
  const { generateRelatedWords } = require('../app/services/oppslagService');
  // 800 phrases of 46 words each give 36,800 relations.
  await api.db.query(`
    WITH o AS (
      INSERT INTO oppslag (oppslag, boy_tabell)
      SELECT repeat('a ', 45) || 'nr' || lpad(n::text, 3, '0'), 'uttrykk' FROM generate_series(1, 800) AS n
      RETURNING lemma_id
    ) INSERT INTO definisjon (lemma_id, definisjon) SELECT lemma_id, '例' FROM o`);

  await generateRelatedWords();
  assert.equal(await count(), 36800);

  // Running again replaces the rows instead of adding to them.
  await generateRelatedWords();
  assert.equal(await count(), 36800);
});

test('a failed rebuild keeps the existing related words', async () => {
  const { generateRelatedWords } = require('../app/services/oppslagService');
  const before = await count();
  assert.ok(before > 0);
  await api.db.query(`ALTER TABLE relaterte_oppslag ADD CONSTRAINT stopp CHECK (oppslag <> 'a') NOT VALID`);
  await assert.rejects(generateRelatedWords());
  assert.equal(await count(), before);
});
