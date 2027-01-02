import { z } from 'zod';

// Everything the app may report. The server saves only what is listed here, so
// nothing personal can slip in through an extra field. Documented in
// docs/tracking.md and in the privacy policy: update both when this changes.

const game = z.uuid();

export const appEventSchema = z.discriminatedUnion('name', [
  z.object({ name: z.literal('app_open'), props: z.object({}) }),
  z.object({
    name: z.literal('first_choice'),
    props: z.object({ choice: z.enum(['knows', 'new', 'sign_in']) }),
  }),
  z.object({
    name: z.literal('game_start'),
    props: z.object({
      game,
      mode: z.enum(['ai', 'practice', 'online']),
      players: z.union([z.literal(2), z.literal(4)]),
      /** 1 = this player's first real game. Practice does not move it. */
      number: z.int().min(1),
    }),
  }),
  z.object({
    name: z.literal('game_end'),
    props: z.object({
      game,
      result: z.enum(['win', 'loss', 'draw']),
      seconds: z.int().min(0),
    }),
  }),
  z.object({
    name: z.literal('game_abandon'),
    props: z.object({
      game,
      trick: z.int().min(1).max(20),
      /** `background` is only a real abandon if no `game_end` follows for the same game. */
      reason: z.enum(['left', 'background']),
    }),
  }),
  z.object({ name: z.literal('invite_shared'), props: z.object({}) }),
  z.object({
    name: z.literal('invite_joined'),
    props: z.object({ via: z.enum(['link', 'code']) }),
  }),
]);

export type AppEvent = z.infer<typeof appEventSchema>;

export const queuedEventSchema = z.object({ id: z.uuid(), at: z.number() });
export type QueuedEvent = z.infer<typeof queuedEventSchema> & AppEvent;

/** Events are checked one by one, so a single bad one does not sink the rest. */
export const eventBatchSchema = z.object({
  installId: z.uuid(),
  appVersion: z.string().max(20).optional(),
  events: z.array(z.unknown()).max(100),
});
