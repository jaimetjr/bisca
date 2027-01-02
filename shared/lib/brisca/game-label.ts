import type { AIDifficulty } from '../types';

export interface GameDetails {
  playerCount: number | null;
  aiDifficulty: AIDifficulty | null;
}

/** '1v1' or '2v2'; null for games saved before the player count was recorded. */
export function gameKind(playerCount: number | null | undefined): '1v1' | '2v2' | null {
  if (playerCount === 2) return '1v1';
  if (playerCount === 4) return '2v2';
  return null;
}

/**
 * What kind of game a client says it finished. Both fields only label the game
 * in the stats list, so a missing or unknown value becomes null rather than an
 * error: app 1.4.1 and older send no player count, and their games must still save.
 */
export function readGameDetails(body: { mode?: unknown; playerCount?: unknown; aiDifficulty?: unknown }): GameDetails {
  const { mode, playerCount, aiDifficulty } = body;
  return {
    playerCount: playerCount === 2 || playerCount === 4 ? playerCount : null,
    aiDifficulty:
      mode === 'ai' && (aiDifficulty === 'easy' || aiDifficulty === 'medium' || aiDifficulty === 'hard')
        ? aiDifficulty
        : null,
  };
}
