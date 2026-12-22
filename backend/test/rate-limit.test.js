const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

// The proxy adds the client's address to the end of X-Forwarded-For.
const login = (forwardedFor) => api.request('POST', '/logg_inn', {
  body: { username: 'finnesikke', password: 'feil' },
  headers: { 'X-Forwarded-For': forwardedFor },
});

test('the login limit applies per visitor', async () => {
  for (let i = 0; i < 20; i++) assert.equal((await login('203.0.113.1')).status, 401);
  assert.equal((await login('203.0.113.1')).status, 429);
  assert.equal((await login('203.0.113.2')).status, 401, 'other visitors must not be blocked');
});

test('a visitor cannot avoid the limit by sending the header themselves', async () => {
  for (let i = 0; i < 20; i++) await login(`198.51.100.${i}, 203.0.113.3`);
  assert.equal((await login('198.51.100.99, 203.0.113.3')).status, 429);
});
