/** A new player's first games end without a full-screen ad. */
export const AD_FREE_GAMES = 3;

/** `gamesCompleted` includes the game that just ended; practice never counts. */
export function canShowInterstitial(gamesCompleted: number): boolean {
  return gamesCompleted > AD_FREE_GAMES;
}

/** Whether the game being played now could end with an ad, so loading one is not a waste. */
export function shouldPreloadInterstitial(gamesCompleted: number): boolean {
  return canShowInterstitial(gamesCompleted + 1);
}
