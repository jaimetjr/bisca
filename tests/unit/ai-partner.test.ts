import { describe, expect, it } from 'vitest';
import { chooseAICard } from '@/shared/lib/brisca/ai';
import { createGameState } from '@/shared/lib/brisca/engine';
import type { AIDifficulty, Card, GameState, Rank, Suit } from '@/shared/lib/types';

const card = (suit: Suit, rank: Rank): Card => ({ suit, rank, id: `${suit}-${rank}` });

/** Seats 0 and 2 are partners. Copas is trump. The bot under test is `seat`. */
function position(seat: number, trick: Card[], hand: Card[], teams = true): GameState {
  const base = createGameState([0, 1, 2, 3].map(i => ({
    id: `p${i}`, name: `P${i}`, isAI: true, team: teams ? (i % 2) + 1 : undefined,
  })));
  const first = (seat - trick.length + 4) % 4;
  return {
    ...base,
    trumpCard: card('copas', 2),
    trumpSuit: 'copas',
    currentPlayerIndex: seat,
    currentTrick: trick.map((c, i) => ({ playerId: `p${(first + i) % 4}`, card: c })),
    players: base.players.map((p, i) => ({ ...p, hand: i === seat ? hand : p.hand })),
  };
}

/** Every card the bot plays over many tries, deliberate mistakes included. */
function plays(state: GameState, difficulty: AIDifficulty, epsilon?: number): Set<string> {
  const id = state.players[state.currentPlayerIndex].id;
  const seen = new Set<string>();
  for (let i = 0; i < 60; i++) {
    seen.add(chooseAICard(state, id, difficulty, {
      simulations: 1, maxTrickDepth: 1, ...(epsilon === undefined ? {} : { epsilon }),
    })!.id);
  }
  return seen;
}

describe.each<AIDifficulty>(['easy', 'medium', 'hard'])('2v2 partner play (%s)', (difficulty) => {
  it('never takes a trick its partner has already won', () => {
    // Order: rival, partner (winning with the king), rival, bot last.
    const state = position(3, [card('oros', 4), card('oros', 12), card('oros', 5)],
      [card('copas', 4), card('oros', 1), card('bastos', 4)]);
    expect([...plays(state, difficulty, 1)]).toEqual(['bastos-4']);
  });

  it('may take it when every other card would waste a trump', () => {
    const state = position(3, [card('oros', 4), card('copas', 12), card('oros', 5)],
      [card('copas', 1), card('copas', 4)]);
    expect(plays(state, difficulty, 0.5)).toContain('copas-1');
  });

  it('does not trump a cheap trick its partner is winning, even with a rival to come', () => {
    const state = position(2, [card('oros', 12), card('oros', 5)],
      [card('copas', 4), card('bastos', 4), card('bastos', 5)]);
    expect(plays(state, difficulty, 1)).not.toContain('copas-4');
  });

  it('does not trump over a partner whose card will probably hold', () => {
    // Partner leads the trump king: with the ace in this hand, only the three
    // beats it, so the last rival rarely can, however rich the trick.
    const state = position(2, [card('copas', 12), card('oros', 1)],
      [card('copas', 1), card('bastos', 4), card('bastos', 5)]);
    expect(plays(state, difficulty, 0.5)).not.toContain('copas-1');
  });
});

describe('2v2 partner play, where taking the trick is right', () => {
  it('may trump a rich trick when a rival will probably beat the partner', () => {
    // 14 points on the table, a weak winning card, and the last rival to play.
    const state = position(2, [card('oros', 12), card('bastos', 3)],
      [card('copas', 1), card('espadas', 4), card('espadas', 5)]);
    expect(plays(state, 'medium', 0.5)).toContain('copas-1');
  });

  it('still trumps a trick a rival is winning', () => {
    const state = position(3, [card('oros', 1), card('oros', 4), card('oros', 12)],
      [card('copas', 4), card('bastos', 4), card('bastos', 5)]);
    expect(plays(state, 'hard', 0)).toContain('copas-4');
  });
});
