const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { Client } = require('pg');
const { setup } = require('./helpers');

setup();

// In a separate process, since the bug is that the process exits.
test('the API survives losing an idle database connection', async () => {
  const child = spawn(process.execPath, ['-e', `
    const db = require('./app/db/database');
    db.query("SELECT pg_backend_pid() AS pid").then(([{ pid }]) => console.log('PID ' + pid));
    process.stdin.once('data', async () => {
      const [{ ok }] = await db.query('SELECT 1 AS ok');
      console.log('OK ' + ok);
      process.exit(0);
    });
  `], { cwd: path.join(__dirname, '..'), stdio: ['pipe', 'pipe', 'pipe'] });
  child.stdin.on('error', () => {});
  let output = '';
  child.stdout.on('data', (data) => { output += data; });
  let errors = '';
  child.stderr.on('data', (data) => { errors += data; });
  const exited = once(child, 'exit');
  while (!/PID \d+/.test(output)) await new Promise((resolve) => setTimeout(resolve, 20));

  const client = new Client({ connectionString: process.env.DATABASE_URL });
  await client.connect();
  await client.query('SELECT pg_terminate_backend($1)', [output.match(/PID (\d+)/)[1]]);
  await client.end();
  await new Promise((resolve) => setTimeout(resolve, 300));

  child.stdin.write('query\n');
  const [code] = await exited;
  assert.equal(code, 0, errors);
  assert.match(output, /OK 1/);
  assert.match(errors, /Idle database connection failed/);
});
