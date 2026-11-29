import assert from 'node:assert/strict';
import { test } from 'node:test';
import { finishRound, summarizeRounds } from '../src/lib/atlas-rounds.ts';
import { summarizeProgress } from '../src/lib/atlas-progress.ts';

test('skipping a whole expedition does not manufacture wrong answers or possible points', () => {
  const rounds = ['alexandria', 'narshe', 'luca', 'bale', 'zeal'].map(id => finishRound(id));
  assert.ok(rounds.every(round => round.guess === null && round.points === 0));
  assert.deepEqual(summarizeRounds(rounds), { attempted: 0, skipped: 5, correct: 0, points: 0, possiblePoints: 0 });
});

test('mixed expeditions score only actual guesses, including incorrect ones', () => {
  const rounds = [finishRound('alexandria'), finishRound('narshe', 'narshe'), finishRound('luca', 'kalm')];
  assert.deepEqual(summarizeRounds(rounds), { attempted: 2, skipped: 1, correct: 1, points: 1000, possiblePoints: 2000 });
  assert.equal(rounds[2].guess?.id, 'kalm');
  assert.equal(rounds[2].points, 0);
  assert.throws(() => finishRound('kalm'), RangeError);
  assert.throws(() => finishRound('luca', 'missing'), RangeError);
});

test('a loaded location skipped without a guess remains explored and unmatched in the journal', () => {
  const summary = summarizeProgress([{
    id: '00000000-0000-4000-8000-000000000001',
    expeditionId: '00000000-0000-4000-8000-000000000002',
    roundIndex: 0, destinationId: 'alexandria', kind: 'visit', occurredAt: '2026-11-29T20:00:00.000Z',
  }], { now: Date.parse('2026-11-29T21:00:00.000Z') });
  assert.equal(summary.totals.seen, 1);
  assert.equal(summary.totals.matched, 0);
  assert.equal(summary.totals.attempts, 0);
  assert.equal(summary.totals.score, 0);
  assert.equal(summary.expeditions[0].rounds[0].guessId, null);
  assert.equal(summary.expeditions[0].rounds[0].correct, null);
});
