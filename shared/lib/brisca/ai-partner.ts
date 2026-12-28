import { Card, GameState } from '../types';
import { unseenCards } from './ai-determinize';
import { cardPoints, trickWinner, SimTrickEntry } from './ai-sim';

/** Points on the table that make it worth a trump to secure a partner's trick. */
const TRICK_WORTH_SECURING = 10;
/** Chance of the partner being beaten above which a trump may be spent. */
const PARTNER_AT_RISK = 0.5;

/**
 * Drops the cards that would fight the bot's own partner for a trick.
 *
 * The search alone does this too often: it took the trick from a winning partner
 * about one time in four when playing last, where the points were already the
 * team's, and spent trumps on cheap tricks when playing third. It runs before
 * the search and before the deliberate mistakes, so no difficulty does it.
 *
 *  - Playing last: leave the partner's trick alone, unless every other card is a
 *    trump, where taking it can be the smaller waste.
 *  - A rival still to play: trump it only when the trick is rich and the rival
 *    will probably beat the partner.
 *
 * Always returns at least one card. Outside 2v2 it returns `cards` unchanged.
 */
export function respectPartner(state: GameState, playerId: string, cards: Card[]): Card[] {
  const seats = state.players.length;
  const seat = state.players.findIndex(p => p.id === playerId);
  const team = state.players[seat]?.team;
  if (team === undefined || state.currentTrick.length === 0) return cards;

  const trick: SimTrickEntry[] = state.currentTrick.map(tc => ({
    player: state.players.findIndex(p => p.id === tc.playerId),
    card: tc.card,
  }));
  const winnerWith = (player: number, card: Card) =>
    trickWinner([...trick, { player, card }], state.trumpSuit);

  if (state.players[trickWinner(trick, state.trumpSuit)].team !== team) return cards;

  const takes = (card: Card) => winnerWith(seat, card) === seat;
  const isTrump = (card: Card) => card.suit === state.trumpSuit;

  if (trick.length === seats - 1) {
    const hasCheapWayOut = cards.some(c => !takes(c) && !isTrump(c));
    return hasCheapWayOut ? cards.filter(c => !takes(c)) : cards;
  }

  const points = trick.reduce((sum, entry) => sum + cardPoints(entry.card), 0);
  if (points >= TRICK_WORTH_SECURING) {
    const rival = (seat + 1) % seats;
    const unseen = unseenCards(state, playerId);
    const beaters = unseen.filter(c => winnerWith(rival, c) === rival).length;
    const risk = 1 - (1 - beaters / Math.max(1, unseen.length)) ** state.players[rival].hand.length;
    if (risk >= PARTNER_AT_RISK) return cards;
  }

  const patient = cards.filter(c => !(isTrump(c) && takes(c)));
  return patient.length > 0 ? patient : cards;
}
