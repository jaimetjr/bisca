import { describe, it, expect } from 'vitest';
import { createGameState, playCard, completeTrick, legalCards } from '../../shared/lib/brisca/engine';
import { gameOutcome, isNewGame, trickNumber } from '../../shared/lib/tracking/game';
import type { GameState } from '../../shared/lib/types';

function fresh(players = 2): GameState {
  return createGameState(
    Array.from({ length: players }, (_, i) => ({
      id: `p${i + 1}`,
      name: `P${i + 1}`,
      isAI: false,
      team: players === 4 ? (i % 2) + 1 : undefined,
    })),
  );
}

function playTrick(state: GameState): GameState {
  let s = state;
  while (s.phase === 'playing') {
    const p = s.players[s.currentPlayerIndex];
    s = playCard(s, p.id, legalCards(s, p.id)[0]);
  }
  return completeTrick(s);
}

describe('trickNumber', () => {
  it.each([2, 4])('counts from 1 and moves on after each trick (%i players)', (players) => {
    let s = fresh(players);
    expect(trickNumber(s)).toBe(1);
    s = playTrick(s);
    expect(trickNumber(s)).toBe(2);
    s = playTrick(s);
    expect(trickNumber(s)).toBe(3);
  });
});

describe('isNewGame', () => {
  it('is true only before the first card', () => {
    const s = fresh();
    expect(isNewGame(s)).toBe(true);
    const p = s.players[s.currentPlayerIndex];
    expect(isNewGame(playCard(s, p.id, p.hand[0]))).toBe(false);
    expect(isNewGame(playTrick(s))).toBe(false);
  });
});

describe('gameOutcome', () => {
  const withScores = (a: number, b: number) => {
    const s = fresh();
    return { ...s, players: [{ ...s.players[0], score: a }, { ...s.players[1], score: b }] };
  };

  it('tells win, loss and draw apart', () => {
    expect(gameOutcome(withScores(70, 50), 'p1')).toBe('win');
    expect(gameOutcome(withScores(50, 70), 'p1')).toBe('loss');
    expect(gameOutcome(withScores(60, 60), 'p1')).toBe('draw');
  });
});
