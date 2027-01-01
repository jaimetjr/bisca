import { describe, expect, it } from 'vitest';
import { makePolicy, playGame } from '../../scripts/ai-benchmark';
import { OPPONENTS } from '../../shared/lib/brisca/opponents';

/**
 * 2v2 strength. The 1v1 suites (ai-ladder, ai-persona) never saw that Hard lost
 * to a bot with one-trick rules in 2v2, so this one plays partners.
 *
 * Seeded, and the budget is counted in positions searched, so the result is the
 * same on every machine. Samples are small: the floors catch a broken bot. To
 * measure strength, use scripts/ai-benchmark.ts with 2,000 deals.
 */
const PHONE_NODES = 6000;
const FIRST_SEED = 40_000_000;

/** Each deal is played twice with the sides swapped. */
function duel(a: string, b: string, deals: number) {
  const [pa, pb] = [makePolicy(a, PHONE_NODES), makePolicy(b, PHONE_NODES)];
  let wins = 0;
  let points = 0;
  for (let i = 0; i < deals; i++) {
    for (const d of [playGame([pa, pb], 4, FIRST_SEED + i), -playGame([pb, pa], 4, FIRST_SEED + i)]) {
      wins += d > 0 ? 1 : d === 0 ? 0.5 : 0;
      points += d;
    }
  }
  const games = deals * 2;
  return { winRate: wins / games, points: points / games };
}

// Slow, like ai-ladder: runs in CI and with `npm run test:slow`.
const describeSlow = process.env.RUN_SLOW_TESTS ? describe : describe.skip;

describeSlow('2v2 strength', () => {
  it('Easy < Medium < Hard', () => {
    const hardMedium = duel('hard', 'medium', 30);
    const mediumEasy = duel('medium', 'easy', 30);
    expect(hardMedium.winRate).toBeGreaterThan(0.5);
    expect(hardMedium.points).toBeGreaterThan(0);
    expect(mediumEasy.winRate).toBeGreaterThan(0.55);
    expect(mediumEasy.points).toBeGreaterThan(0);
  }, 300_000);

  it('Easy is as easy as before the trump change', () => {
    const { winRate } = duel('easy', 'old-easy', 1500);
    expect(winRate).toBeGreaterThan(0.45);
    expect(winRate).toBeLessThan(0.55);
  }, 300_000);

  it('every opponent on Hard beats the greedy bot', () => {
    const results = OPPONENTS.map(o => ({ id: o.id, ...duel(`hard@${o.id}`, 'greedy', 20) }));
    const summary = results.map(r => `${r.id} ${(r.winRate * 100).toFixed(1)}%`).join(', ');
    for (const r of results) expect(r.winRate, summary).toBeGreaterThan(0.5);
    const mean = results.reduce((sum, r) => sum + r.winRate, 0) / results.length;
    expect(mean, summary).toBeGreaterThan(0.55);
  }, 600_000);
});
