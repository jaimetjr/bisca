import type { GameState } from '../types';
import { resultForPlayer } from '../brisca/game-result';

/** The trick being played, counting from 1. */
export function trickNumber(state: GameState): number {
  const captured = state.players.reduce((n, p) => n + p.capturedCards.length, 0);
  return Math.floor(captured / state.players.length) + 1;
}

/** True until the first card is played. */
export function isNewGame(state: GameState): boolean {
  return state.phase === 'playing' && state.currentTrick.length === 0 && trickNumber(state) === 1;
}

/** Null when the player is not in the game. */
export function gameOutcome(state: GameState, playerId: string): 'win' | 'loss' | 'draw' | null {
  const result = resultForPlayer(state.players, playerId);
  if (!result) return null;
  if (result.score === result.opponentScore) return 'draw';
  return result.didWin ? 'win' : 'loss';
}
