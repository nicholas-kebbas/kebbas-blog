/**
 * Real PostgreSQL WASM checks without creating a hosted service.
 * npm install --prefix /tmp/lost-atlas-sql-check --no-audit --no-fund @electric-sql/pglite
 * PGLITE_MODULE=/tmp/lost-atlas-sql-check/node_modules/@electric-sql/pglite/dist/index.js node supabase/tests/atlas-progress.mjs
 */
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { DESTINATIONS } from '../../src/lib/jrpg-atlas.ts';
import { MAX_PROGRESS_ROUNDS } from '../../src/lib/atlas-progress.ts';
const { PGlite } = await import(process.env.PGLITE_MODULE ? pathToFileURL(process.env.PGLITE_MODULE).href : '@electric-sql/pglite');
const db = new PGlite();
const A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const expedition = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const event = (n) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const now = new Date().toISOString();
let assertions = 0;
async function check(name, action) { await action(); assertions++; process.stdout.write(`PASS ${name}\n`); }
async function as(role, user = '') { await db.exec(`reset role; set role ${role}; set request.jwt.claim.sub = '${user}';`); }
const columns = 'user_id,event_id,expedition_id,round_index,destination_id,kind,guess_id,occurred_at';
function insert({ user = A, id = event(1), round = 0, city = 'alexandria', kind = 'visit', guess = null, time = now, exp = expedition } = {}, suffix = '') {
  return db.exec(`insert into public.atlas_progress_events (${columns}) values ('${user}','${id}','${exp}',${round},'${city}','${kind}',${guess ? `'${guess}'` : 'null'},'${time}') ${suffix};`);
}
try {
  // Minimal hosted-auth equivalents. auth.uid is backed by a connection-local verified-claims setting.
  await db.exec(`create role anon; create role authenticated;
    create schema auth; create table auth.users (id uuid primary key);
    insert into auth.users values ('${A}'), ('${B}');
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;`);
  await db.exec(await readFile(new URL('../migrations/202611290001_atlas_progress.sql', import.meta.url), 'utf8'));
  await check('migration catalogue matches every client destination and playable flag', async () => {
    const { rows } = await db.query('select id,playable from public.atlas_destinations order by id');
    assert.deepEqual(rows, DESTINATIONS.map(({ id, playable }) => ({ id, playable })).sort((a, b) => a.id.localeCompare(b.id)));
  });
  await as('authenticated', A);
  await check('own successful visit is stored with a server receipt', async () => {
    await insert();
    const { rows } = await db.query('select user_id, destination_id, received_at from public.atlas_progress_events');
    assert.equal(rows.length, 1); assert.equal(rows[0].user_id, A); assert.equal(rows[0].destination_id, 'alexandria'); assert.ok(rows[0].received_at);
  });
  await check('missing visit prevents guess', async () => {
    await assert.rejects(insert({ id: event(2), round: 1, city: 'dali', kind: 'guess', guess: 'dali' }));
  });
  await check('guess for a different city cannot reuse a visit', async () => {
    await assert.rejects(insert({ id: event(3), city: 'dali', kind: 'guess', guess: 'dali' }));
  });
  await check('guess earlier than its visit is rejected', async () => {
    await assert.rejects(insert({ id: event(4), kind: 'guess', guess: 'dali', time: new Date(Date.now() - 60_000).toISOString() }));
  });
  await check('unknown guesses and unbuilt destinations are rejected', async () => {
    await assert.rejects(insert({ id: event(5), kind: 'guess', guess: 'unknown-city' }));
    await assert.rejects(insert({ id: event(6), round: 1, city: 'dollet' }));
  });
  await check('round bounds, malformed UUID versions, and future times are rejected', async () => {
    await assert.rejects(insert({ id: event(7), round: MAX_PROGRESS_ROUNDS, city: 'dali' }));
    await assert.rejects(insert({ id: '00000000-0000-0000-0000-000000000000', round: 1 }));
    await assert.rejects(insert({ id: event(9), round: 1, city: 'dali', time: new Date(Date.now() + 3_600_000).toISOString() }));
  });
  await check('idempotent duplicate writes cannot replace visits or correct a wrong answer', async () => {
    await insert({ id: event(10), kind: 'guess', guess: 'dali' });
    const ignore = 'on conflict (user_id,expedition_id,round_index,kind) do nothing';
    await insert({}, ignore);
    await insert({ id: event(11), city: 'treno' }, ignore);
    await insert({ id: event(12), kind: 'guess', guess: 'alexandria' }, ignore);
    const { rows } = await db.query('select destination_id,kind,guess_id from public.atlas_progress_events order by kind');
    assert.deepEqual(rows, [{ destination_id: 'alexandria', kind: 'guess', guess_id: 'dali' }, { destination_id: 'alexandria', kind: 'visit', guess_id: null }]);
  });
  await check('an event ID cannot be replayed under a different logical round', async () => {
    await assert.rejects(insert({ round: 1, city: 'dali' }));
  });
  await check('clients cannot edit, delete, or forge server receipt times', async () => {
    await assert.rejects(db.exec("update public.atlas_progress_events set guess_id = 'alexandria' where kind = 'guess'"));
    await assert.rejects(db.exec('delete from public.atlas_progress_events'));
    await assert.rejects(db.exec(`insert into public.atlas_progress_events (${columns},received_at) values ('${A}','${event(13)}','${expedition}',1,'dali','visit',null,'${now}','${now}')`));
  });
  await check('another account cannot read or write the first account', async () => {
    await as('authenticated', B);
    assert.equal((await db.query('select * from public.atlas_progress_events')).rows.length, 0);
    await assert.rejects(insert({ id: event(14), round: 1, city: 'dali' }));
    await insert({ user: B, id: event(1) });
    assert.equal((await db.query('select * from public.atlas_progress_events')).rows.length, 1);
    await as('authenticated', A);
    assert.equal((await db.query('select * from public.atlas_progress_events')).rows.length, 2);
  });
  await check('anonymous callers can read only the public catalogue', async () => {
    await as('anon');
    assert.equal((await db.query('select * from public.atlas_destinations')).rows.length, 73);
    await assert.rejects(db.query('select * from public.atlas_progress_events'));
    await assert.rejects(insert({ id: event(15), round: 1, city: 'dali' }));
  });
  await check('the model upper round bound is accepted by SQL', async () => {
    await as('authenticated', A);
    await insert({ id: event(16), round: MAX_PROGRESS_ROUNDS - 1, city: 'dali' });
  });
  await check('deleting an auth account removes only its private progress', async () => {
    await as('postgres');
    await db.exec(`delete from auth.users where id = '${A}'`);
    assert.deepEqual((await db.query('select user_id from public.atlas_progress_events')).rows, [{ user_id: B }]);
  });
  process.stdout.write(`${assertions} PostgreSQL checks passed. Hosted Supabase Auth/email delivery remain untested.\n`);
} catch (error) {
  console.error('SQL verification failed:', error.message, error.code ?? '');
  process.exitCode = 1;
} finally { await db.close(); }
