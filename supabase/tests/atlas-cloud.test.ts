import assert from 'node:assert/strict';
import test from 'node:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createAtlasCloudService } from '../../src/lib/atlas-cloud.ts';
import type { AtlasProgressEvent } from '../../src/lib/atlas-progress.ts';

const account = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const other = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const uuid = (n: number) => `11111111-1111-4111-8111-${String(n).padStart(12, '0')}`;
const time = '2026-11-29T10:00:00.000Z';
const visit = (n = 1): AtlasProgressEvent => ({ id: uuid(n), expeditionId: uuid(n + 10000), roundIndex: 0, destinationId: 'alexandria', kind: 'visit', occurredAt: time });
const guess = (seen: AtlasProgressEvent, choice = 'alexandria'): AtlasProgressEvent => ({ ...seen, id: uuid(Number(seen.id.slice(-12)) + 5000), kind: 'guess', guessId: choice });
const row = (e: AtlasProgressEvent) => ({ user_id: account, event_id: e.id, expedition_id: e.expeditionId, round_index: e.roundIndex, destination_id: e.destinationId, kind: e.kind, guess_id: e.guessId ?? null, occurred_at: e.occurredAt.replace('Z', '+00:00') });

function fixture(events: AtlasProgressEvent[] = [], pageLimit = 1000) {
  const state = { userId: account as string | null, rows: events.map(row), writes: [] as string[], reads: 0, failure: false };
  let callback: ((event: any, session: any) => void) | undefined;
  const sdk = {
    auth: {
      getUser: async () => ({ data: { user: state.userId ? { id: state.userId, email: 'tester@example.invalid' } : null }, error: null }),
      onAuthStateChange(fn: typeof callback) { callback = fn; return { data: { subscription: { unsubscribe() {} } } }; },
      signOut: async () => { state.userId = null; callback?.('SIGNED_OUT', null); return { error: null }; },
    },
    from() {
      return {
        select() {
          let selectedUser: string;
          const query = {
            eq(_column: string, value: string) { selectedUser = value; return query; },
            order() { return query; },
            async range(start: number, end: number) {
              state.reads++;
              return { data: selectedUser === state.userId ? state.rows.slice(start, Math.min(end + 1, start + pageLimit)) : [], error: null };
            },
          };
          return query;
        },
        async upsert(values: ReturnType<typeof row>[], options: { ignoreDuplicates: boolean }) {
          assert.equal(options.ignoreDuplicates, true);
          state.writes.push(values[0].kind);
          if (state.failure) return { error: { message: 'network lost after possible receipt' } };
          for (const value of values) {
            if (value.user_id !== state.userId) return { error: { message: 'RLS denied' } };
            if (!state.rows.some((e) => e.expedition_id === value.expedition_id && e.round_index === value.round_index && e.kind === value.kind)) state.rows.push(value);
          }
          return { error: null };
        },
      };
    },
  };
  const service = createAtlasCloudService(sdk as unknown as SupabaseClient);
  return { state, service, emit: (event: string, userId: string | null = state.userId) => callback?.(event, userId ? { user: { id: userId } } : null) };
}

test('cloud reads continue beyond a provider page limit lower than the requested range', async () => {
  const f = fixture(Array.from({ length: 9 }, (_, i) => visit(i + 1)), 2);
  const events = await f.service.loadProgress();
  assert.equal(events.length, 9);
  assert.equal(f.state.reads, 6); // Five nonempty pages, then a definitive empty page.
});

test('sync writes visits before guesses and reconciles immutable server answers on retry', async () => {
  const seen = visit();
  const incorrect = guess(seen, 'dali');
  const f = fixture();
  const first = await f.service.saveProgress([incorrect, seen], account);
  assert.equal(first.length, 2);
  assert.deepEqual(f.state.writes, ['visit', 'guess']);
  f.state.writes.length = 0;
  const result = await f.service.saveProgress([{ ...guess(seen), id: uuid(9000) }, seen], account);
  assert.equal(result.find((event) => event.kind === 'guess')?.guessId, 'dali');
  assert.deepEqual(f.state.writes, []);
});

test('an account mismatch stops writes and uncertain receipt is not retried blindly', async () => {
  const f = fixture();
  f.state.userId = other;
  await assert.rejects(f.service.saveProgress([visit()], account), /sign in again/);
  assert.deepEqual(f.state.writes, []);
  f.state.userId = account;
  f.state.failure = true;
  await assert.rejects(f.service.saveProgress([visit()], account), /could not be saved/);
  assert.deepEqual(f.state.writes, ['visit']);
});

test('a recovery event arriving before UI subscription is delivered once and sign-out clears it', async () => {
  const f = fixture();
  f.emit('PASSWORD_RECOVERY');
  const events: string[] = [];
  const stop = f.service.subscribeAuth(({ event }) => events.push(event));
  await Promise.resolve();
  assert.deepEqual(events, ['PASSWORD_RECOVERY']);
  stop();
  await f.service.signOut();
  const later: string[] = [];
  f.service.subscribeAuth(({ event }) => later.push(event));
  await Promise.resolve();
  assert.deepEqual(later, ['SIGNED_OUT']);
});
