import { describe, it, expect, beforeEach } from 'vitest';
import { createTracker, MAX_QUEUED, type OutgoingBatch, type SendResult } from '../../shared/lib/tracking/tracker';

function setup(over: { allowed?: boolean } = {}) {
  const data = new Map<string, string>();
  const sent: OutgoingBatch[] = [];
  const ctl = { result: 'accepted' as SendResult, online: true, allowed: over.allowed ?? true };
  let n = 0;
  const make = () =>
    createTracker({
      storage: {
        getItem: async (k) => data.get(k) ?? null,
        setItem: async (k, v) => void data.set(k, v),
      },
      send: async (batch) => {
        if (!ctl.online) throw new Error('offline');
        sent.push(batch);
        return ctl.result;
      },
      isAllowed: () => ctl.allowed,
      newId: () => `id-${++n}`,
      now: () => 1_700_000_000_000 + n,
    });
  return { data, sent, ctl, make, tracker: make() };
}

const names = (batches: OutgoingBatch[]) => batches.flatMap((b) => b.events.map((e) => e.name));

describe('tracker', () => {
  let s: ReturnType<typeof setup>;
  beforeEach(() => { s = setup(); });

  it('sends an event under one install id that survives a restart', async () => {
    await s.tracker.track({ name: 'invite_shared', props: {} });
    await s.make().track({ name: 'invite_shared', props: {} });
    expect(names(s.sent)).toEqual(['invite_shared', 'invite_shared']);
    expect(s.sent[0].installId).toBe(s.sent[1].installId);
  });

  it('sends and stores nothing where tracking is not allowed', async () => {
    const eu = setup({ allowed: false });
    await eu.tracker.track({ name: 'invite_shared', props: {} });
    await eu.tracker.trackDaily({ name: 'app_open', props: {} }, '2026-12-28');
    expect(eu.sent).toEqual([]);
    expect(eu.data.size).toBe(0);
  });

  it('throws away waiting events when the phone is now somewhere not allowed', async () => {
    s.ctl.online = false;
    await s.tracker.track({ name: 'invite_shared', props: {} });
    s.ctl.online = true;
    s.ctl.allowed = false;
    await s.tracker.flush();
    s.ctl.allowed = true;
    await s.tracker.flush();
    expect(s.sent).toEqual([]);
  });

  it('keeps events while offline and sends them later, in order and once', async () => {
    s.ctl.online = false;
    await s.tracker.track({ name: 'first_choice', props: { choice: 'knows' } });
    await s.tracker.track({ name: 'invite_shared', props: {} });
    s.ctl.online = true;
    const restarted = s.make();
    await restarted.flush();
    await restarted.flush();
    expect(names(s.sent)).toEqual(['first_choice', 'invite_shared']);
  });

  it('keeps events when the server is failing, drops them when it refuses them', async () => {
    s.ctl.result = 'retry';
    await s.tracker.track({ name: 'invite_shared', props: {} });
    s.ctl.result = 'refused';
    await s.tracker.flush();
    s.sent.length = 0;
    await s.tracker.flush();
    expect(s.sent).toEqual([]);
  });

  it('loses nothing when many events arrive at once', async () => {
    await Promise.all(
      Array.from({ length: 10 }, () => s.tracker.track({ name: 'invite_shared', props: {} })),
    );
    await s.tracker.flush();
    const ids = s.sent.flatMap((b) => b.events.map((e) => e.id));
    expect(new Set(ids).size).toBe(10);
    expect(ids).toHaveLength(10);
  });

  it('caps the waiting list, dropping the oldest', async () => {
    s.ctl.online = false;
    for (let i = 0; i < MAX_QUEUED + 5; i++) {
      await s.tracker.track({ name: 'first_choice', props: { choice: i < 5 ? 'new' : 'knows' } });
    }
    s.ctl.online = true;
    await s.tracker.flush();
    const events = s.sent.flatMap((b) => b.events);
    expect(events).toHaveLength(MAX_QUEUED);
    expect(events.every((e) => (e.props as { choice: string }).choice === 'knows')).toBe(true);
  });

  it('records a daily event once per day, even when asked twice at once', async () => {
    const open = { name: 'app_open', props: {} } as const;
    await Promise.all([s.tracker.trackDaily(open, '2026-12-28'), s.tracker.trackDaily(open, '2026-12-28')]);
    await s.make().trackDaily(open, '2026-12-28');
    await s.tracker.trackDaily(open, '2026-12-29');
    await s.tracker.flush();
    expect(names(s.sent)).toEqual(['app_open', 'app_open']);
  });

  it('never throws, even when storage is broken', async () => {
    const broken = createTracker({
      storage: { getItem: async () => { throw new Error('x'); }, setItem: async () => { throw new Error('x'); } },
      send: async () => 'accepted',
      isAllowed: () => true,
      newId: () => 'id',
      now: () => 0,
    });
    await expect(broken.track({ name: 'invite_shared', props: {} })).resolves.toBeUndefined();
    await expect(broken.trackDaily({ name: 'app_open', props: {} }, 'd')).resolves.toBeUndefined();
  });
});
