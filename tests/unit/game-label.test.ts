import { describe, expect, it } from 'vitest';
import { gameKind, readGameDetails } from '@/shared/lib/brisca/game-label';

describe('gameKind', () => {
  it('names a two-player game 1v1 and a four-player game 2v2', () => {
    expect(gameKind(2)).toBe('1v1');
    expect(gameKind(4)).toBe('2v2');
  });

  it('says nothing for games saved before the player count was recorded', () => {
    expect(gameKind(null)).toBeNull();
  });
});

describe('readGameDetails', () => {
  it('keeps the player count and the AI difficulty the app sent', () => {
    expect(readGameDetails({ mode: 'ai', playerCount: 4, aiDifficulty: 'hard' }))
      .toEqual({ playerCount: 4, aiDifficulty: 'hard' });
  });

  it('accepts app 1.4.1, which sends no player count', () => {
    expect(readGameDetails({ mode: 'ai', aiDifficulty: 'easy' }))
      .toEqual({ playerCount: null, aiDifficulty: 'easy' });
  });

  it('never stores a difficulty for an online game', () => {
    expect(readGameDetails({ mode: 'online', playerCount: 2, aiDifficulty: 'easy' }))
      .toEqual({ playerCount: 2, aiDifficulty: null });
  });

  it('drops values the game does not have', () => {
    expect(readGameDetails({ mode: 'ai', playerCount: 99, aiDifficulty: 'god' }))
      .toEqual({ playerCount: null, aiDifficulty: null });
  });
});
