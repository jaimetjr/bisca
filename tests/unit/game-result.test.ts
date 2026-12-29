import { describe, it, expect } from 'vitest';
import { resultForPlayer } from '../../shared/lib/brisca/game-result';
import type { Player } from '../../shared/lib/types';

function player(id: string, score: number, team?: number): Player {
  return { id, name: id, hand: [], capturedCards: [], score, isAI: id !== 'me', team };
}

describe('resultForPlayer', () => {
  it('1v1: compares the two players', () => {
    expect(resultForPlayer([player('me', 74), player('bot', 46)], 'me'))
      .toEqual({ didWin: true, score: 74, opponentScore: 46 });
    expect(resultForPlayer([player('me', 46), player('bot', 74)], 'me'))
      .toEqual({ didWin: false, score: 46, opponentScore: 74 });
  });

  it('2v2: a team win counts as a win when the partner scored more than you', () => {
    const players = [player('me', 20, 1), player('a', 25, 2), player('partner', 50, 1), player('b', 25, 2)];
    expect(resultForPlayer(players, 'me')).toEqual({ didWin: true, score: 70, opponentScore: 50 });
  });

  it('2v2: a team loss counts as a loss when you were the top scorer', () => {
    const players = [player('me', 45, 1), player('a', 40, 2), player('partner', 5, 1), player('b', 30, 2)];
    expect(resultForPlayer(players, 'me')).toEqual({ didWin: false, score: 50, opponentScore: 70 });
  });

  it('2v2: winning by forfeit is a win for both partners', () => {
    // Online teams are numbered 0 and 1, and a forfeit splits 120 between the winners.
    const players = [player('me', 60, 0), player('a', 0, 1), player('partner', 60, 0), player('b', 0, 1)];
    expect(resultForPlayer(players, 'me')).toEqual({ didWin: true, score: 120, opponentScore: 0 });
  });

  it('returns null for a player who is not in the game', () => {
    expect(resultForPlayer([player('me', 74), player('bot', 46)], 'ghost')).toBeNull();
  });
});
