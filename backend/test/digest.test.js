const test = require('node:test');
const assert = require('node:assert/strict');
const { setup } = require('./helpers');

const api = setup();

test('one failed digest email does not stop the others', async (t) => {
  const App = require('../app/services/appService');
  const { sendDigest } = require('../app/cron/jobs');
  t.mock.method(console, 'error', () => {});
  for (const name of ['forste', 'andre', 'tredje', 'daglig']) await api.createUser(name);
  await api.db.query(`UPDATE brukere SET opp_periode = 1 WHERE brukernavn = 'daglig'`);

  const sent = [];
  t.mock.method(App, 'sendEpost', async (to, subject, template, bcc, data) => {
    if (to.startsWith('andre')) throw new Error('mailbox full');
    sent.push([to, data.tid]);
  });
  await sendDigest(7, 'de siste 7 dagene');
  assert.deepEqual(sent.sort(), [
    ['forste@example.com', 'de siste 7 dagene'],
    ['tredje@example.com', 'de siste 7 dagene'],
  ]);
});

test('the 14-day digest goes out every other Sunday, also across New Year', () => {
  const { isBiweeklyDigestWeek } = require('../app/cron/jobs');
  const sundays = ['2026-12-20', '2026-12-27', '2027-01-03', '2027-01-10', '2027-01-17'];
  assert.deepEqual(
    sundays.map((day) => isBiweeklyDigestWeek(new Date(`${day}T19:00:00`))),
    [true, false, true, false, true]
  );
});
