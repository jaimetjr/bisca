import { Player } from '../types';
import { getTeamScores, isTeamGame } from './engine';

export interface PlayerResult {
  didWin: boolean;
  score: number;
  opponentScore: number;
}

/**
 * How a finished game went for one player, as saved to history and used by the
 * review prompt. In 2v2 the team wins or loses together, so both scores are team
 * totals, the same numbers the score screen shows.
 */
export function resultForPlayer(players: Player[], playerId: string): PlayerResult | null {
  const me = players.find(p => p.id === playerId);
  if (!me) return null;

  if (isTeamGame(players)) {
    const teams = getTeamScores(players);
    const score = teams.find(ts => ts.team === me.team)?.score ?? 0;
    const opponentScore = Math.max(...teams.filter(ts => ts.team !== me.team).map(ts => ts.score));
    return { didWin: score > opponentScore, score, opponentScore };
  }

  const opponentScore = Math.max(...players.filter(p => p.id !== playerId).map(p => p.score));
  return { didWin: me.score > opponentScore, score: me.score, opponentScore };
}
