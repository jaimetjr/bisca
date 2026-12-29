import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { GameState } from '../lib/types';
import { randomId, track } from '../lib/tracking';
import { gameOutcome, isNewGame, trickNumber } from '../lib/tracking/game';
import { readGamesCompleted } from './useReviewPrompt';

type Mode = 'ai' | 'practice' | 'online';

/**
 * Reports when a game starts, ends, or is given up. A game picked up halfway
 * (an online reconnect after the app was closed) is not reported: its start
 * already was.
 */
export function useGameTracking(gameState: GameState | null, myId: string, mode: Mode): void {
  const openGame = useRef<{ id: string; startedAt: number } | null>(null);
  const latestState = useRef(gameState);
  latestState.current = gameState;

  useEffect(() => {
    if (!gameState) return;

    if (!openGame.current && isNewGame(gameState)) {
      const game = randomId();
      openGame.current = { id: game, startedAt: Date.now() };
      const players = gameState.players.length === 4 ? 4 : 2;
      void readGamesCompleted().then((done) =>
        track({ name: 'game_start', props: { game, mode, players, number: done + 1 } }),
      );
      return;
    }

    if (openGame.current && gameState.phase === 'gameOver') {
      const { id, startedAt } = openGame.current;
      openGame.current = null;
      const result = gameOutcome(gameState, myId);
      if (!result) return;
      const seconds = Math.max(0, Math.round((Date.now() - startedAt) / 1000));
      track({ name: 'game_end', props: { game: id, result, seconds } });
    }
  }, [gameState, myId, mode]);

  useEffect(() => {
    const abandon = (reason: 'left' | 'background') => {
      if (!openGame.current || !latestState.current) return;
      const trick = Math.min(20, trickNumber(latestState.current));
      track({ name: 'game_abandon', props: { game: openGame.current.id, trick, reason } });
    };
    // Most people quit by closing the app, which gives no other warning. If they
    // come back and finish, the game's `game_end` cancels this out.
    const sub = AppState.addEventListener('change', (next) => {
      if (next === 'background') abandon('background');
    });
    return () => {
      sub.remove();
      abandon('left');
      openGame.current = null;
    };
  }, []);
}
