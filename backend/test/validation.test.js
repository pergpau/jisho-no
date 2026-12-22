const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
const LONG = 'あ'.repeat(101);

test('invalid input gives a client error, not a server error', async (t) => {
  const user = await api.createUser('vanlig');
  const admin = await api.createUser('sjefen', { admin: true });
  const lemma_id = await api.createWord('hus', { definisjon: '家' });
  const [{ def_id }] = await api.db.query('SELECT def_id FROM definisjon');
  const [{ forslag_id }] = await api.db.query(
    'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon) VALUES ($1, $2, $3) RETURNING forslag_id',
    [lemma_id, user.user_id, '家']
  );
  const suggest = (...definitions) => ({ lemma_id, nye_forslag: definitions.map((definisjon) => ({ definisjon })) });

  const cases = [
    ['POST', `/oppslag/${lemma_id}/nytt_forslag`, {}],
    ['POST', `/oppslag/${lemma_id}/nytt_forslag`, suggest('  ')],
    ['POST', `/oppslag/${lemma_id}/nytt_forslag`, suggest('一', LONG)],
    ['POST', `/forslag/${forslag_id}/rediger`, { redigert_forslag: '' }],
    ['POST', `/forslag/${forslag_id}/rediger`, { redigert_forslag: LONG }],
    ['POST', `/forslag/${forslag_id}/godkjenn`, { redigert_forslag: LONG }],
    ['POST', `/oppslag/${lemma_id}/kommentarer`, {}],
    ['POST', `/oppslag/${lemma_id}/kommentarer`, { ny_kommentar: '  ' }],
    ['POST', `/oppslag/${lemma_id}/definisjon`, { definisjon: LONG }],
    ['PATCH', `/definisjon/${def_id}`, { definisjon: '', prioritet: 1 }],
    ['PATCH', `/definisjon/${def_id}`, { definisjon: '家' }],
    ['PATCH', `/definisjon/${def_id}`, { definisjon: '家', prioritet: 99999 }],
    ['POST', `/oppslag/${lemma_id}/definisjon`, { definisjon: '家', prioritet: 99999 }],
    ['POST', '/definisjon/reorder', {}],
    ['POST', '/definisjon/reorder', { def_ids: [99999999999] }],
    ['POST', '/words/suggestions/new', { word: 'ord', wordClass: 'subst', parts: 'x'.repeat(51) }],
    ['GET', '/forslag?status=abc', undefined],
    ['GET', '/forslag?status=99999999999', undefined],
    // Things that do not exist.
    ['POST', '/oppslag/99999/nytt_forslag', { nye_forslag: [{ definisjon: '家' }] }],
    ['POST', '/oppslag/99999/kommentarer', { ny_kommentar: 'Hei' }],
    ['POST', '/oppslag/99999/definisjon', { definisjon: '家' }],
    ['POST', '/words/99999/feedback', { feedback: 'Hei' }],
    ['POST', '/definisjon/99999/ai-approval', undefined],
    ['POST', '/veggen/nytt_innlegg', { innhold: 'Hei', parent_id: 99999 }],
    ['POST', '/veggen/nytt_innlegg', { innhold: 'Hei', parent_id: 'abc' }],
    ['POST', '/veggen/nytt_innlegg', { innhold: 'Hei', parent_id: [1] }],
    ['POST', '/words/suggestions/new', { word: 'x'.repeat(51), wordClass: 'subst' }],
    ['POST', '/veggen/nytt_innlegg', { innhold: 5 }],
    ['POST', '/veggen/innlegg/1/endre', { endret_innhold: '' }],
    ['POST', '/veggen/innlegg/999/delete', undefined],
    ['GET', '/oppslag/abc', undefined],
    ['GET', '/boyning/999', undefined],
    ['GET', '/example_sentences/99999999999', undefined],
    ['POST', `/words/${lemma_id}/feedback`, { feedback: ['x'] }],
    ['POST', '/request-translation', { request: 'x'.repeat(51) }],
  ];
  for (const [method, url, body] of cases) {
    await t.test(`${method} ${url} ${JSON.stringify(body)?.slice(0, 60) ?? ''}`, async () => {
      const { status } = await api.request(method, url, { token: admin.token, body });
      // Only the owner can edit a suggestion.
      const own = /rediger/.test(url)
        ? (await api.request(method, url, { token: user.token, body })).status : status;
      assert.ok(status >= 400 && status < 500, `status ${status}`);
      assert.ok(own >= 400 && own < 500, `status ${own}`);
    });
  }

  const suggestions = await api.db.query('SELECT 1 FROM forslag');
  assert.equal(suggestions.length, 1, 'a rejected list of suggestions must not be partly saved');
});

test('valid input still works', async () => {
  const user = await api.createUser('bidragsyter');
  const lemma_id = await api.createWord('bil');
  const send = (method, url, body) => api.request(method, url, { token: user.token, body });
  assert.equal((await send('POST', `/oppslag/${lemma_id}/nytt_forslag`,
    { lemma_id, nye_forslag: [{ definisjon: '車', prioritet: null }, { definisjon: '自動車', prioritet: 1e10 }] })).status, 200);
  assert.equal((await send('POST', `/oppslag/${lemma_id}/kommentarer`, { ny_kommentar: 'Hei' })).status, 200);
  assert.equal((await send('POST', '/veggen/nytt_innlegg', { innhold: 'Hei' })).status, 200);
  assert.equal((await send('GET', `/oppslag/${lemma_id}`)).body.forslag.length, 2);
  assert.equal((await send('GET', '/forslag')).status, 200);
  assert.ok((await send('GET', '/forslag?status=0')).body.some((w) => w.lemma_id === lemma_id));
  const word = { word: 'nyttord', wordClass: 'subst', parts: '' };
  assert.equal((await send('POST', '/words/suggestions/new', word)).status, 201);
  assert.equal((await send('POST', '/words/suggestions/new', word)).status, 409, 'already suggested');
  assert.equal((await send('POST', '/visit')).status, 201);
  assert.equal((await api.request('POST', '/visit', { headers: { 'x-visitor-id': 'not-a-uuid' } })).status, 201);
});
