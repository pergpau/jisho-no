// Starts the API against an EMPTY database and checks health, search and login.
// Used in CI. Refuses to run if the database already has tables.
const assert = require('node:assert/strict');
const { execFileSync, spawn } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');

const cwd = path.join(__dirname, '..');
const port = process.env.PORT || '3001';
const base = `http://127.0.0.1:${port}`;

async function request(url, options = {}) {
  const res = await fetch(base + url, { ...options, signal: AbortSignal.timeout(5000) });
  return { status: res.status, body: await res.text() };
}

const post = (url, body) => request(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

async function waitForServer(server) {
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw new Error(`Server exited with code ${server.exitCode}`);
    try {
      if ((await request('/health')).status === 200) return;
    } catch { /* not listening yet */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Server did not become healthy');
}

async function main() {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  let server;
  try {
    const { rows } = await db.query(
      "SELECT count(*)::int AS n FROM pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')"
    );
    assert.equal(rows[0].n, 0, 'Refusing to run: the database is not empty');

    // A later migration alters relaterte_oppslag, which only the weekly
    // generateRelatedWords job creates. Create it right after the baseline.
    execFileSync('npm', ['run', 'migrate:up', '--', '1'], { cwd, stdio: 'inherit' });
    await db.query(`CREATE TABLE relaterte_oppslag (
      relatert_id SERIAL PRIMARY KEY,
      lemma_id INTEGER NOT NULL,
      oppslag VARCHAR(255) NOT NULL,
      FOREIGN KEY (lemma_id) REFERENCES oppslag (lemma_id)
    )`);

    // The server applies the remaining migrations on startup.
    server = spawn(process.execPath, ['server.js'], {
      cwd, stdio: 'inherit', env: { ...process.env, PORT: port },
    });
    await waitForServer(server);

    await db.query(`WITH o AS (
      INSERT INTO oppslag (oppslag, boy_tabell) VALUES ('hus', 'subst') RETURNING lemma_id
    ) INSERT INTO definisjon (lemma_id, definisjon) SELECT lemma_id, '家' FROM o`);
    const search = await request('/search?q=hus');
    assert.equal(search.status, 200, search.body);
    assert.equal(JSON.parse(search.body)[0]?.definisjoner[0]?.definisjon, '家');

    const user = { username: 'smoketest', email: 'smoke@example.com', password: 'smoketest-password', check: 'elleve' };
    const register = await post('/registrer', user);
    assert.equal(register.status, 201, register.body);
    const wrong = await post('/logg_inn', { ...user, password: 'wrong-password' });
    assert.equal(wrong.status, 401, wrong.body);
    const login = await post('/logg_inn', user);
    assert.equal(login.status, 200, login.body);
    const { token, user_id } = JSON.parse(login.body);
    assert.equal((await request(`/bruker/${user_id}`)).status, 401);
    const profile = await request(`/bruker/${user_id}`, { headers: { Authorization: token } });
    assert.equal(profile.status, 200, profile.body);

    console.log('Smoke test passed');
  } finally {
    server?.kill();
    await db.end();
  }
}

main().catch((error) => {
  console.error('Smoke test failed:', error);
  process.exitCode = 1;
});
