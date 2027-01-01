/**
 * Headless strength benchmark for the Brisca bot. Reads the gameplay code, never changes it.
 *
 *   npx tsx scripts/ai-benchmark.ts --mode 1v1 --a hard --b greedy --deals 2000
 *
 * Every deal is played twice with the sides swapped, so card luck and the
 * opening lead cancel out. The two games of a deal are not independent, so the
 * confidence intervals treat the deal, not the game, as the sample.
 *
 * Bots: easy | medium | hard | greedy | heuristic (the pre-search rules).
 *   old-hard          the settings before the 2027-01 trump change, frozen below
 *   hard@carlos       as played by a named opponent (also old-hard@carlos)
 *   hard:epsilon=0.03 any search option or evaluation weight, for experiments
 *
 * --nodes is how many positions a 120ms turn can search. It replaces the wall
 * clock, so results are repeatable. Default 6000 approximates a mid-range phone
 * (Hermes has no JIT); 120000 is roughly this code under Node on a desktop.
 */
import { fork } from 'node:child_process';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { type EvalWeights, NEUTRAL_TEAM_WEIGHTS, NEUTRAL_WEIGHTS } from '../shared/constants/game';
import { chooseAICard, type SearchOptions } from '../shared/lib/brisca/ai';
import { chooseHeuristicCard } from '../shared/lib/brisca/ai-heuristic';
import {
  completeTrick, createGameState, determineTrickWinner, getCardPoints, getCardStrength,
  isTeamGame, playCard,
} from '../shared/lib/brisca/engine';
import { OPPONENTS } from '../shared/lib/brisca/opponents';
import { mulberry32 } from '../shared/lib/rng';
import type { AIDifficulty, Card, GameState } from '../shared/lib/types';

const HARD_TURN_MS = 120;

/** Frozen on purpose: the baseline new settings are compared with. Do not update. */
const OLD_EPSILON = { easy: 0.5, medium: 0.15, hard: 0.03 };
const OLD_WEIGHTS: Record<string, EvalWeights> = {
  neutral: { trumpControlBonus: 4, handPotentialWeight: 0.5 },
  pedro: { trumpControlBonus: 8, handPotentialWeight: 0.5 },
  nuno: { trumpControlBonus: 1.5, handPotentialWeight: 0.5 },
  maria: { trumpControlBonus: 4, handPotentialWeight: 0.9 },
  beatriz: { trumpControlBonus: 4, handPotentialWeight: 0.15 },
  carlos: { trumpControlBonus: 8, handPotentialWeight: 0.9 },
  rosa: { trumpControlBonus: 1.5, handPotentialWeight: 0.15 },
};

export type Policy = (state: GameState, playerId: string, rng: () => number) => Card;

const cheapest = (cards: Card[]) =>
  [...cards].sort((a, b) =>
    getCardPoints(a) - getCardPoints(b) || getCardStrength(a) - getCardStrength(b))[0];

/** One-trick rules: take points with the cheapest winner, otherwise throw the cheapest card. */
export const greedy: Policy = (state, playerId) => {
  const me = state.players.find(p => p.id === playerId)!;
  const plain = me.hand.filter(c => c.suit !== state.trumpSuit);
  const discard = (cards: Card[]) => {
    const nonTrump = cards.filter(c => plain.includes(c));
    return cheapest(nonTrump.length > 0 ? nonTrump : cards);
  };
  if (state.currentTrick.length === 0) return discard(me.hand);

  const takes = (c: Card) =>
    determineTrickWinner([...state.currentTrick, { playerId, card: c }], state.trumpSuit) === playerId;
  const holder = state.players.find(
    p => p.id === determineTrickWinner(state.currentTrick, state.trumpSuit))!;
  const partnerHolds = me.team !== undefined && holder.team === me.team;
  const points = state.currentTrick.reduce((sum, tc) => sum + getCardPoints(tc.card), 0);
  const winners = me.hand.filter(takes);
  const losers = me.hand.filter(c => !takes(c));
  if (points > 0 && !partnerHolds && winners.length > 0) return discard(winners);
  return discard(losers.length > 0 ? losers : me.hand);
};

/** A clock that advances per position searched, so a "turn" is a fixed amount of work. */
function nodeClock(nodesPerHardTurn: number): () => number {
  let ticks = 0;
  return () => (ticks++ * HARD_TURN_MS) / nodesPerHardTurn;
}

export function makePolicy(spec: string, nodes: number): Policy {
  if (spec === 'greedy') return greedy;
  if (spec === 'heuristic') {
    return (s, id, rng) => chooseHeuristicCard(s, id, 'hard', { rng })!;
  }
  const match = /^(old-)?(easy|medium|hard)(?:@(\w+))?(?::(.+))?$/.exec(spec);
  if (!match) throw new Error(`unknown bot: ${spec}`);
  const [, old, level, name, overrides = ''] = match;
  const difficulty = level as AIDifficulty;
  const persona = OPPONENTS.find(o => o.id === name);
  if (name && !persona) throw new Error(`unknown opponent: ${name}`);

  const options: SearchOptions = old ? { epsilon: OLD_EPSILON[difficulty] } : {};
  const dials: Partial<EvalWeights> = {};
  for (const pair of overrides.split(',').filter(Boolean)) {
    const [key, value] = pair.split('=');
    if (key in NEUTRAL_WEIGHTS) dials[key as keyof EvalWeights] = Number(value);
    else Object.assign(options, { [key]: Number(value) });
  }
  const weightsFor = (team: boolean): EvalWeights => ({
    ...(old
      ? OLD_WEIGHTS[name ?? 'neutral']
      : team
        ? persona?.teamWeights ?? NEUTRAL_TEAM_WEIGHTS
        : persona?.weights ?? NEUTRAL_WEIGHTS),
    ...dials,
  });
  return (s, id, rng) =>
    chooseAICard(s, id, difficulty, {
      ...options, weights: weightsFor(isTeamGame(s.players)), rng, nowMs: nodeClock(nodes),
    })!;
}

/** Plays one game; seats alternate between the sides. Returns side 0's points minus side 1's. */
export function playGame(sides: [Policy, Policy], seats: 2 | 4, seed: number): number {
  let state = createGameState(
    Array.from({ length: seats }, (_, i) => ({
      id: `p${i}`, name: `P${i}`, isAI: true, team: seats === 4 ? (i % 2) + 1 : undefined,
    })),
    mulberry32(seed),
  );
  const rng = mulberry32(seed ^ 0x5bd1e995);
  while (state.phase !== 'gameOver') {
    if (state.phase === 'trickComplete') { state = completeTrick(state); continue; }
    const seat = state.currentPlayerIndex;
    const id = state.players[seat].id;
    const next = playCard(state, id, sides[seat % 2](state, id, rng));
    if (next === state) throw new Error(`illegal card from ${id}`);
    state = next;
  }
  return state.players.reduce((sum, p, i) => sum + (i % 2 === 0 ? p.score : -p.score), 0);
}

interface Job { a: string; b: string; seats: 2 | 4; nodes: number; seeds: number[] }

function mean95(values: number[]): { mean: number; half: number } {
  const mean = values.reduce((x, y) => x + y, 0) / values.length;
  const variance = values.reduce((x, y) => x + (y - mean) ** 2, 0) / (values.length - 1);
  return { mean, half: 1.96 * Math.sqrt(variance / values.length) };
}

async function main() {
  const arg = (name: string, fallback: string) => {
    const at = process.argv.indexOf(`--${name}`);
    return at === -1 ? fallback : process.argv[at + 1];
  };
  const [a, b, mode] = [arg('a', 'hard'), arg('b', 'easy'), arg('mode', '1v1')];
  const deals = Number(arg('deals', '2000'));
  const nodes = Number(arg('nodes', '6000'));
  const firstSeed = Number(arg('seed', '1'));
  const workers = Number(arg('workers', String(Math.max(1, Math.floor(os.cpus().length * 0.66)))));
  makePolicy(a, nodes);
  makePolicy(b, nodes);

  const results = await Promise.all(Array.from({ length: workers }, (_, w) =>
    new Promise<[number, number][]>((resolve, reject) => {
      const seeds = Array.from({ length: deals }, (_, i) => firstSeed + i).filter((_, i) => i % workers === w);
      if (seeds.length === 0) return resolve([]);
      const child = fork(fileURLToPath(import.meta.url), ['--worker']);
      let received = false;
      child.on('message', m => { received = true; resolve(m as [number, number][]); });
      child.on('exit', code => { if (!received) reject(new Error(`worker exited with ${code}`)); });
      child.send({ a, b, seats: mode === '2v2' ? 4 : 2, nodes, seeds } satisfies Job);
    })));

  const pairs = results.flat();
  const score = (d: number) => (d > 0 ? 1 : d === 0 ? 0.5 : 0);
  const win = mean95(pairs.map(([x, y]) => (score(x) + score(y)) / 2));
  const diff = mean95(pairs.map(([x, y]) => (x + y) / 2));
  const draws = pairs.flat().filter(d => d === 0).length;
  const signed = (n: number) => (n >= 0 ? '+' : '') + n.toFixed(2);
  console.log(
    `${mode} ${a} vs ${b} | deals ${pairs.length} (${pairs.length * 2} games) | nodes ${nodes} | ` +
    `win ${(win.mean * 100).toFixed(1)}% ±${(win.half * 100).toFixed(1)} | ` +
    `points ${signed(diff.mean)} ±${diff.half.toFixed(2)} | draws ${draws}`,
  );
}

if (process.argv.includes('--worker')) {
  process.once('message', (job: Job) => {
    const [a, b] = [makePolicy(job.a, job.nodes), makePolicy(job.b, job.nodes)];
    const out = job.seeds.map(seed => [
      playGame([a, b], job.seats, seed),
      -playGame([b, a], job.seats, seed),
    ]);
    process.send!(out, () => process.exit(0));
  });
} else if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  void main();
}
