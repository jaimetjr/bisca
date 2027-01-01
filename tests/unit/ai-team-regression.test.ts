import { describe, expect, it } from 'vitest';
import { chooseAICard } from '@/shared/lib/brisca/ai';
import { getCardPoints } from '@/shared/lib/brisca/engine';
import { OPPONENTS } from '@/shared/lib/brisca/opponents';
import { AI_SEARCH_CONFIG, NEUTRAL_WEIGHTS, type EvalWeights } from '@/shared/constants/game';
import { mulberry32 } from '@/shared/lib/rng';
import type { Card, GameState, Rank, Suit } from '@/shared/lib/types';

/**
 * Real 2v2 positions where Hard used to throw a trump away, found by replaying
 * its games. Seats 0 and 2 are partners; cards are `suit-rank`.
 */
interface Position {
  trump: Suit;
  trumpCard: string | null;
  seat: number;
  trick: string;
  hands: string[];
  captured: string[];
  deck: string;
}

const MISTAKES: (Position & { mistake: string; bad: string })[] = [
  {
    mistake: 'spends the Ace of trumps on a trick worth nothing', bad: 'copas-1',
    trump: 'copas', trumpCard: 'copas-2', seat: 3,
    trick: 'bastos-7 espadas-6 bastos-4',
    hands: ['espadas-3 bastos-1', 'bastos-3 oros-12', 'oros-11 espadas-12', 'espadas-5 copas-1 copas-7'],
    captured: [
      'bastos-10 oros-7 espadas-11 bastos-12',
      'oros-2 copas-4 copas-6 espadas-4 copas-10 oros-6 espadas-10 oros-5',
      '',
      'espadas-7 oros-4 espadas-2 copas-12',
    ],
    deck: 'bastos-6 oros-3 copas-5 oros-10 bastos-2 oros-1 bastos-11 copas-3 bastos-5 copas-11 espadas-1',
  },
  {
    mistake: 'leads a trump with plain cards in hand', bad: 'bastos-7',
    trump: 'bastos', trumpCard: 'bastos-12', seat: 1,
    trick: '',
    hands: ['copas-4 oros-11 bastos-10', 'espadas-12 bastos-7 oros-7', 'bastos-4 espadas-7 espadas-5', 'copas-7 copas-5 espadas-3'],
    captured: [
      'bastos-1 bastos-6 oros-10 oros-4',
      'espadas-6 bastos-11 espadas-2 espadas-11 bastos-5 oros-2 copas-11 bastos-2',
      '',
      '',
    ],
    deck: 'copas-10 copas-12 copas-6 espadas-10 copas-3 bastos-3 oros-5 copas-1 oros-12 copas-2 oros-6 oros-1 espadas-1 oros-3 espadas-4',
  },
  {
    mistake: 'spends the Ace of trumps on a 4-point trick', bad: 'copas-1',
    trump: 'copas', trumpCard: 'copas-5', seat: 1,
    trick: 'espadas-12',
    hands: ['oros-1 bastos-1', 'bastos-12 bastos-2 copas-1', 'oros-12 espadas-10 espadas-3', 'bastos-3 bastos-5 espadas-4'],
    captured: [
      'oros-6 oros-11 copas-4 copas-3 copas-2 oros-7 bastos-10 oros-5',
      'oros-2 copas-12 bastos-6 oros-3 copas-11 bastos-7 espadas-7 copas-10',
      '',
      '',
    ],
    deck: 'espadas-2 oros-4 copas-6 copas-7 espadas-6 espadas-11 bastos-4 bastos-11 espadas-1 espadas-5 oros-10',
  },
  {
    mistake: 'wins with the Ace of trumps when a plain Ace also wins', bad: 'espadas-1',
    trump: 'espadas', trumpCard: 'espadas-4', seat: 1,
    trick: 'bastos-7',
    hands: ['oros-11 oros-1', 'espadas-1 bastos-1 bastos-10', 'oros-7 espadas-6 espadas-2', 'copas-5 copas-4 copas-2'],
    captured: [
      '',
      '',
      '',
      '',
    ],
    deck: 'oros-10 copas-6 copas-10 copas-1 copas-12 espadas-10 bastos-6 copas-11 oros-5 bastos-3 espadas-11 espadas-5 oros-12 oros-2 oros-3 bastos-2 oros-4 bastos-4 oros-6 copas-7 espadas-12 espadas-7 espadas-3 bastos-12 bastos-11 bastos-5 copas-3',
  },
  {
    mistake: 'leads the Ace of trumps', bad: 'espadas-1',
    trump: 'espadas', trumpCard: 'espadas-11', seat: 0,
    trick: '',
    hands: ['bastos-12 oros-5 espadas-1', 'oros-10 copas-7 bastos-6', 'espadas-5 espadas-3 bastos-7', 'bastos-11 bastos-3 bastos-10'],
    captured: [
      'espadas-7 oros-7 copas-5 copas-2 espadas-6 espadas-12 copas-6 copas-4 espadas-10 oros-2 oros-12 bastos-2',
      '',
      '',
      'espadas-2 oros-4 oros-3 espadas-4',
    ],
    deck: 'copas-11 oros-1 bastos-5 copas-10 bastos-1 oros-11 oros-6 copas-1 copas-12 bastos-4 copas-3',
  },
];

/** Partner's 5 is winning, but a rival still has to play: taking over is right. */
const SAVE_PARTNER: Position = {
  trump: 'espadas', trumpCard: null, seat: 0,
  trick: 'bastos-5 copas-11',
  hands: ['bastos-1 copas-1', 'bastos-3 espadas-10', 'bastos-12', 'copas-3'],
  captured: [
    'espadas-12 bastos-6 espadas-2 oros-2 espadas-3 copas-4 bastos-10 oros-4 oros-10 bastos-2 bastos-7 espadas-4 oros-5 espadas-7 copas-6 copas-10',
    'copas-7 espadas-1 bastos-4 oros-11',
    'oros-12 oros-1 espadas-6 oros-6 espadas-11 bastos-11 oros-3 copas-12',
    'copas-2 oros-7 copas-5 espadas-5',
  ],
  deck: '',
};

const card = (id: string): Card => {
  const [suit, rank] = id.split('-');
  return { id, suit: suit as Suit, rank: Number(rank) as Rank };
};
const cards = (list: string) => list.split(' ').filter(Boolean).map(card);

function toState(p: Position): GameState {
  const trick = cards(p.trick);
  const lead = (p.seat - trick.length + 4) % 4;
  return {
    players: p.hands.map((hand, i) => {
      const capturedCards = cards(p.captured[i]);
      return {
        id: `p${i}`, name: `P${i}`, isAI: true, team: (i % 2) + 1, hand: cards(hand), capturedCards,
        score: capturedCards.reduce((sum, c) => sum + getCardPoints(c), 0),
      };
    }),
    deck: cards(p.deck),
    trumpCard: p.trumpCard ? card(p.trumpCard) : null,
    trumpSuit: p.trump,
    currentTrick: trick.map((c, i) => ({ playerId: `p${(lead + i) % 4}`, card: c })),
    currentPlayerIndex: p.seat,
    leadPlayerIndex: lead,
    phase: 'playing',
    trickWinnerId: null,
    lastTrick: null,
  };
}

const SAMPLES = 20;

/** What Hard plays over many samples of the hidden cards, on a phone-sized budget. */
function plays(p: Position, weights?: EvalWeights, samples = SAMPLES): string[] {
  return Array.from({ length: samples }, (_, seed) => {
    let ticks = 0;
    return chooseAICard(toState(p), `p${p.seat}`, 'hard', {
      rng: mulberry32(seed + 1),
      nowMs: () => (ticks++ * AI_SEARCH_CONFIG.hard.timeBudgetMs) / 6000,
      ...(weights ? { weights } : {}),
    })!.id;
  });
}

const count = (played: string[], bad: string) => played.filter(id => id === bad).length;

describe('2v2 trump mistakes Hard used to make', () => {
  for (const position of MISTAKES) {
    const { mistake, bad } = position;
    const wastesAce = bad.endsWith('-1');

    it(`${wastesAce ? 'almost never' : 'less often'} ${mistake}`, () => {
      const before = count(plays(position, NEUTRAL_WEIGHTS), bad);
      const now = count(plays(position), bad);
      // The position must catch the mistake, or the next line proves nothing.
      expect(before).toBeGreaterThanOrEqual(SAMPLES * 0.9);
      // Leading a small trump is only reduced, not solved: about half the time
      // here. Tighten this if the bot learns better.
      expect(now).toBeLessThanOrEqual(SAMPLES * (wastesAce ? 0.1 : 0.75));
    });

    it(`no named opponent usually ${mistake}`, () => {
      // Spenders (Nuno, Beatriz, Rosa) may still do it sometimes; that is their style.
      const rates = OPPONENTS.map(o => [o.id, count(plays(position, o.teamWeights, 10), bad) / 10] as const);
      const guilty = rates.filter(([, rate]) => rate > (wastesAce ? 0.5 : 0.9));
      expect(guilty).toEqual([]);
    });
  }

  it('still takes over from a winning partner when a rival could beat them', () => {
    expect(new Set(plays(SAVE_PARTNER))).toEqual(new Set(['bastos-1']));
  });
});

it('Hard never errs on purpose', () => {
  expect(AI_SEARCH_CONFIG.hard.epsilon).toBe(0);
});
