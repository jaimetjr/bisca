import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from 'vitest';
import request from 'supertest';
import type { Server } from 'node:http';
import { startTestServer, closeServer, createRoom } from './helpers';

const { saved, state } = vi.hoisted(() => ({
  saved: [] as Record<string, unknown>[],
  state: { fail: false },
}));

vi.mock('../../server/db', () => ({
  db: {
    insert: () => ({
      values: (rows: Record<string, unknown> | Record<string, unknown>[]) => ({
        onConflictDoNothing: async () => {
          if (state.fail) throw new Error('relation "app_events" does not exist');
          saved.push(...[rows].flat());
        },
      }),
    }),
  },
}));

const INSTALL = '7b0c1c7e-0f55-4c0e-9d57-6f0d3c1f8a01';
const GAME = '7b0c1c7e-0f55-4c0e-9d57-6f0d3c1f8a02';
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/143.0 Mobile Safari/537.36';
let seq = 0;
const ev = (name: string, props: object = {}, over: object = {}) => ({
  id: `7b0c1c7e-0f55-4c0e-9d57-${String(++seq).padStart(12, '0')}`,
  at: Date.now(),
  name,
  props,
  ...over,
});

let server: Server;
let wsUrl: string;
beforeAll(async () => { ({ server, wsUrl } = await startTestServer()); });
afterAll(async () => { await closeServer(server); });
beforeEach(() => { saved.length = 0; state.fail = false; });

const post = (body: object) => request(server).post('/api/events').send(body);

describe('POST /api/events', () => {
  it('saves the seven events the app sends', async () => {
    const res = await post({
      installId: INSTALL,
      appVersion: '1.5.0',
      events: [
        ev('app_open'),
        ev('first_choice', { choice: 'knows' }),
        ev('game_start', { game: GAME, mode: 'ai', players: 2, number: 1 }),
        ev('game_abandon', { game: GAME, trick: 7, reason: 'background' }),
        ev('game_end', { game: GAME, result: 'win', seconds: 240 }),
        ev('invite_shared'),
        ev('invite_joined', { via: 'link' }),
      ],
    });
    expect(res.status).toBe(204);
    expect(saved).toHaveLength(7);
    expect(saved[2]).toMatchObject({
      installId: INSTALL, appVersion: '1.5.0', name: 'game_start',
      props: { game: GAME, mode: 'ai', players: 2, number: 1 },
    });
  });

  it('drops unknown events and unlisted details, keeping the good ones', async () => {
    await post({
      installId: INSTALL,
      events: [
        ev('made_up'),
        ev('invite_opened', { found: true }), // only the server may record this one
        ev('first_choice', { choice: 'other' }),
        ev('app_open', { email: 'someone@example.com' }),
      ],
    });
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ name: 'app_open', props: {} });
  });

  it('refuses a body with no valid install id', async () => {
    expect((await post({ installId: 'nope', events: [ev('app_open')] })).status).toBe(400);
    expect((await post({ events: [ev('app_open')] })).status).toBe(400);
    expect(saved).toHaveLength(0);
  });

  it('does not trust a phone clock set in the future or the distant past', async () => {
    await post({
      installId: INSTALL,
      events: [
        ev('app_open', {}, { at: Date.now() + 86_400_000 }),
        ev('app_open', {}, { at: 0 }),
        ev('app_open', {}, { at: Date.now() - 3_600_000 }),
      ],
    });
    const ages = saved.map((r) => Date.now() - (r.at as Date).getTime());
    expect(Math.abs(ages[0])).toBeLessThan(5_000);
    expect(Math.abs(ages[1])).toBeLessThan(5_000);
    expect(ages[2]).toBeGreaterThan(3_599_000);
  });

  it('answers 500 when the save fails, so the phone keeps the events', async () => {
    state.fail = true;
    expect((await post({ installId: INSTALL, events: [ev('app_open')] })).status).toBe(500);
  });
});

describe('invite_opened', () => {
  it('counts a person opening an invite, with no install id', async () => {
    const { ws, roomCode } = await createRoom(wsUrl, 'Host', 2, false);
    const res = await request(server).get(`/join/${roomCode}`).set('User-Agent', ANDROID);
    expect(res.status).toBe(200);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ name: 'invite_opened', props: { found: true } });
    expect(saved[0].installId).toBeUndefined();
    ws.close();
  });

  it('counts an invite whose room is gone as not found', async () => {
    await request(server).get('/join/ZZZZZ').set('User-Agent', ANDROID);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    expect(saved[0]).toMatchObject({ props: { found: false } });
  });

  it('ignores the robots that fetch links to draw a preview', async () => {
    for (const ua of ['WhatsApp/2.24.6.77 A', 'facebookexternalhit/1.1', 'TelegramBot (like TwitterBot)', '']) {
      await request(server).get('/join/ZZZZZ').set('User-Agent', ua);
    }
    await new Promise((r) => setTimeout(r, 50));
    expect(saved).toHaveLength(0);
  });

  it('still shows the invite page when saving fails', async () => {
    state.fail = true;
    const { ws, roomCode } = await createRoom(wsUrl, 'Host', 2, false);
    const res = await request(server).get(`/join/${roomCode}`).set('User-Agent', ANDROID);
    expect(res.status).toBe(200);
    expect(res.text).toContain(roomCode);
    ws.close();
  });
});
