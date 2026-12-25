const test = require('node:test');
const assert = require('node:assert/strict');
const nodemailer = require('nodemailer');
const { setup } = require('./helpers');

const api = setup();

test('emails are sent with working links', async (t) => {
  const config = require('../app/config/config');
  const App = require('../app/services/appService');
  const sent = [];
  t.mock.method(nodemailer, 'createTransport', () => ({ sendMail: async (mail) => sent.push(mail) }));
  t.mock.property(config.email, 'enabled', 'true');
  t.mock.property(config.app, 'node_env', 'production');

  const first = await api.createUser('kommentator');
  const second = await api.createUser('svareren');
  const lemma_id = await api.createWord('hus');

  await t.test('comment notification', async () => {
    await api.db.query(
      'INSERT INTO oppslag_kommentarer (lemma_id, user_id, kommentar) VALUES ($1, $2, $3)',
      [lemma_id, first.user_id, 'Hei']
    );
    await App.sendNotificationsAfterComment(lemma_id, second.user_id);
    const mail = sent.pop();
    assert.equal(mail.to, first.epost);
    assert.ok(mail.html.includes(`https://baksida.jisho.no/oppslag/${lemma_id}"`));

    await api.db.query('UPDATE brukere SET opp_svar = false WHERE user_id = $1', [first.user_id]);
    await App.sendNotificationsAfterComment(lemma_id, second.user_id);
    assert.equal(sent.length, 0, 'turned off in the profile');
    await api.db.query('UPDATE brukere SET opp_svar = true WHERE user_id = $1', [first.user_id]);
  });

  await t.test('comment notification for a suggestion', async () => {
    const word = await api.createWord('fjord');
    await api.db.query(
      'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon) VALUES ($1, $2, $3)',
      [word, first.user_id, 'フィヨルド']
    );
    await App.sendNotificationsAfterComment(word, second.user_id);
    const mail = sent.pop();
    assert.equal(mail.to, first.epost);
    assert.ok(mail.html.includes(`https://baksida.jisho.no/oppslag/${word}"`));
    assert.ok(mail.html.includes('foreslått en oversettelse'));
  });

  await t.test('wall notification', async () => {
    const { innlegg_id } = await App.leggInnleggTilDB(null, first.user_id, 'Hei');
    await App.sendNotificationsAfterWallPost(innlegg_id, second.user_id);
    const mail = sent.pop();
    assert.equal(mail.to, first.epost);
    assert.ok(mail.html.includes(`https://baksida.jisho.no/veggen/${innlegg_id}"`));
  });

  await t.test('welcome email', async () => {
    await App.sendEpost('ny@example.com', 'Velkommen', 'velkommen.ejs', '', { brukernavn: 'nybruker' });
    assert.ok(sent.pop().html.includes('nybruker'));
  });

  await t.test('digest email', async () => {
    const User = require('../app/services/userService');
    await App.sendEpost(first.epost, 'Siste aktiviteter', 'aktivitet.ejs', '', {
      ulest: await User.getUlestOversiktFraDB(first.user_id),
      aktiviteter: await User.getAktiviteterSistePeriode(first.user_id, 7),
      tid: 'de siste 7 dagene',
      brukernavn: first.brukernavn,
    });
    assert.ok(sent.pop().html.includes('de siste 7 dagene'));
  });
});

test('comment emails go to the right people, once each', async (t) => {
  const App = require('../app/services/appService');
  const sent = [];
  t.mock.method(App, 'sendEpost', async (to, subject, template, bcc, data) => sent.push([to.split('@')[0], data.har_kommentert]));

  const lemma_id = await api.createWord('båt');
  const otherWord = await api.createWord('bil');
  const users = {};
  const suggest = (name, word = lemma_id, status = 0) => api.db.query(
    'INSERT INTO forslag (lemma_id, user_id, forslag_definisjon, status) VALUES ($1, $2, $3, $4)',
    [word, users[name].user_id, '船', status]
  );
  const comment = (name) => api.db.query(
    'INSERT INTO oppslag_kommentarer (lemma_id, user_id, kommentar) VALUES ($1, $2, $3)',
    [lemma_id, users[name].user_id, 'Hei']
  );
  const settings = (name, eget, svar) => api.db.query(
    'UPDATE brukere SET opp_kommentar_eget = $2, opp_svar = $3 WHERE user_id = $1',
    [users[name].user_id, eget, svar]
  );
  for (const name of ['foreslo', 'godkjent', 'avvist', 'annetord', 'begge', 'beggesvarav', 'forslagav', 'skribent']) {
    users[name] = await api.createUser(name);
  }
  await suggest('foreslo');
  await suggest('foreslo');
  await suggest('godkjent', lemma_id, 2);
  await suggest('avvist', lemma_id, 5);
  await suggest('annetord', otherWord);
  await suggest('begge');
  await comment('begge');
  await suggest('beggesvarav');
  await comment('beggesvarav');
  await settings('beggesvarav', true, false);
  await suggest('forslagav');
  await settings('forslagav', false, true);
  await suggest('skribent');

  await App.sendNotificationsAfterComment(lemma_id, users.skribent.user_id);
  assert.deepEqual(sent.sort(), [
    ['begge', true],
    ['beggesvarav', false],
    ['foreslo', false],
    ['godkjent', false],
  ]);
});
