const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();
const get = async (url) => {
  const res = await api.request('GET', url);
  assert.equal(res.status, 200, url);
  return res.body;
};

test('search needs a real search word', async () => {
  await api.createWord('hus', { definisjon: '家' });
  await api.createWord('husbåt', { definisjon: '屋形船' });
  for (const url of ['/search', '/search?q=', '/search?q=%20', '/search?q=%25', '/search?q=_', '/search?q=h&q=u']) {
    assert.deepEqual(await get(url), [], url);
  }
  assert.deepEqual((await get('/search?q=HUS')).map((r) => r.oppslag), ['hus', 'husbåt']);
});

test('hidden words are not shown publicly', async () => {
  const lemma_id = await api.createWord('skjultord', { definisjon: '秘密', is_hidden: true });
  await api.db.query('INSERT INTO alle_boyninger (lemma_id, boyning) VALUES ($1, $2)', [lemma_id, 'skjultordet']);
  assert.deepEqual(await get('/search?q=skjultord'), []);
  assert.deepEqual(await get('/search/skjultord'), []);
  assert.deepEqual(await get('/suggestions?q=skjultordet'), []);

  await api.db.query('UPDATE oppslag SET is_hidden = false WHERE lemma_id = $1', [lemma_id]);
  assert.equal((await get('/search/skjultord')).length, 1);
  assert.equal((await get('/suggestions?q=skjultordet')).length, 1);
});

test('public writes are limited per visitor', async () => {
  const send = (ip) => api.request('POST', '/request-translation', {
    body: { request: 'fjelltur' }, headers: { 'X-Forwarded-For': ip },
  });
  for (let i = 0; i < 60; i++) assert.equal((await send('203.0.113.1')).status, 200);
  assert.equal((await send('203.0.113.1')).status, 429);
  assert.equal((await send('203.0.113.2')).status, 200);
  const visit = await api.request('POST', '/visit', { headers: { 'X-Forwarded-For': '203.0.113.1' } });
  assert.equal(visit.status, 201, 'visits are counted separately');
});
