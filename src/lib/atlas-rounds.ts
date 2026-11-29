import { getDestination, scoreGuess, type Destination } from './jrpg-atlas.ts';

/** A skipped round has no answer. It must never become an incorrect guess. */
export interface RoundOutcome {
  destination: Destination;
  guess: Destination | null;
  points: number;
}

export function finishRound(destinationId: string, guessId: string | null = null): RoundOutcome {
  const destination = getDestination(destinationId);
  const guess = guessId === null ? null : getDestination(guessId);
  if (!destination?.playable || guess === undefined) throw new RangeError('Unknown expedition destination or answer.');
  return { destination, guess, points: guess ? scoreGuess(destination.id, guess.id) : 0 };
}

export function summarizeRounds(rounds: readonly RoundOutcome[]) {
  const attempted = rounds.filter(round => round.guess !== null).length;
  return {
    attempted,
    skipped: rounds.length - attempted,
    correct: rounds.filter(round => round.guess !== null && round.points > 0).length,
    points: rounds.reduce((sum, round) => sum + round.points, 0),
    possiblePoints: attempted * 1000,
  };
}
