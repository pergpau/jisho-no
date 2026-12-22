// Shared setup for API tests. Each test file gets its own temporary database,
// so tests never touch the database that DATABASE_URL points to.
const { after, before } = require('node:test');
const { randomBytes } = require('node:crypto');
const path = require('node:path');
const { Client } = require('pg');

const adminUrl = process.env.TEST_DATABASE_URL || 'postgres://postgres:ci@127.0.0.1:5432/postgres';
const dbName = `jisho_test_${randomBytes(6).toString('hex')}`;
const testUrl = new URL(adminUrl);
testUrl.pathname = `/${dbName}`;

// Must be set before the app is loaded, since config.js reads them once.
Object.assign(process.env, {
  NODE_ENV: 'test',
  NODEMAILER_ENABLED: 'false',
  JWT_SECRET: 'test-secret',
  DATABASE_URL: testUrl.href,
  DB_HOST_NODE: testUrl.hostname,
  DB_PORT_NODE: testUrl.port || '5432',
  DB_USER_ADMIN_NODE: decodeURIComponent(testUrl.username),
  DB_PASS_ADMIN_NODE: decodeURIComponent(testUrl.password),
  DB_NAME_NODE: dbName,
});

async function asAdmin(sql) {
  const client = new Client({ connectionString: adminUrl });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
}

// Call once at the top of a test file. Registers setup and cleanup hooks.
function setup() {
  const ctx = {};
  let server;

  before(async () => {
    await asAdmin(`CREATE DATABASE ${dbName}`);
    const { runner } = require('node-pg-migrate');
    await runner({
      databaseUrl: testUrl.href,
      dir: path.join(__dirname, '../migrations'),
      direction: 'up',
      migrationsTable: 'pgmigrations',
      log: () => {},
    });
    const app = require('../server');
    server = await new Promise((resolve) => {
      const s = app.listen(0, '127.0.0.1', () => resolve(s));
    });
    ctx.base = `http://127.0.0.1:${server.address().port}`;
    ctx.db = require('../app/db/database');
  });

  after(async () => {
    server?.closeAllConnections();
    server?.close();
    await ctx.db?.close();
    await asAdmin(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
  });

  ctx.request = async (method, url, { body, token, headers = {} } = {}) => {
    const res = await fetch(ctx.base + url, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: token } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10000),
    });
    const text = await res.text();
    let data = text;
    try { data = JSON.parse(text); } catch { /* plain text response */ }
    return { status: res.status, body: data, headers: res.headers };
  };

  // Inserts a user directly and returns it with a valid token.
  ctx.createUser = async (brukernavn, { admin = false, password = 'password' } = {}) => {
    const User = require('../app/services/userService');
    const [user] = await ctx.db.query(
      `INSERT INTO brukere (brukernavn, epost, passord_hash, admin)
       VALUES ($1, $2, $3, $4) RETURNING *`,
      [brukernavn, `${brukernavn}@example.com`, User.krypterPassord(password), admin]
    );
    return { ...user, token: User.genererJWT(user) };
  };

  ctx.createWord = async (oppslag, { boy_tabell = 'subst', definisjon, is_hidden = false } = {}) => {
    const [{ lemma_id }] = await ctx.db.query(
      'INSERT INTO oppslag (oppslag, boy_tabell, is_hidden) VALUES ($1, $2, $3) RETURNING lemma_id',
      [oppslag, boy_tabell, is_hidden]
    );
    if (definisjon) {
      await ctx.db.query('INSERT INTO definisjon (lemma_id, definisjon) VALUES ($1, $2)', [lemma_id, definisjon]);
    }
    return lemma_id;
  };

  return ctx;
}

module.exports = { setup };
