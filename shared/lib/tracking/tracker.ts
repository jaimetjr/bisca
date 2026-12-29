import type { AppEvent, QueuedEvent } from './events';

const INSTALL_KEY = '@bisca:install_id';
const QUEUE_KEY = '@bisca:tracking_queue';
const DAILY_KEY = '@bisca:tracking_daily';

/** Also the largest batch the server takes. */
export const MAX_QUEUED = 100;

export interface OutgoingBatch {
  installId: string;
  events: QueuedEvent[];
}

/** `refused` means sending again would not help. */
export type SendResult = 'accepted' | 'refused' | 'retry';

interface TrackerDeps {
  storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<unknown>;
  };
  send(batch: OutgoingBatch): Promise<SendResult>;
  isAllowed(): boolean;
  newId(): string;
  now(): number;
}

/**
 * Saves each event on the phone first and then tries to send it, so games
 * played offline still count. Tracking must never disturb the game: every
 * failure ends here, in silence.
 */
export function createTracker({ storage, send, isAllowed, newId, now }: TrackerDeps) {
  // Storage has no atomic update, so changes to it run one after another.
  let last: Promise<unknown> = Promise.resolve();
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const run = last.then(work);
    last = run.catch(() => {});
    return run;
  }

  async function readQueue(): Promise<QueuedEvent[]> {
    const raw = await storage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedEvent[]) : [];
  }

  async function append(event: AppEvent, at: number): Promise<void> {
    const queue = [...(await readQueue()), { id: newId(), at, ...event }];
    await storage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUED)));
  }

  async function installId(): Promise<string> {
    const saved = await storage.getItem(INSTALL_KEY);
    if (saved) return saved;
    const created = newId();
    await storage.setItem(INSTALL_KEY, created);
    return created;
  }

  async function sendQueue(): Promise<void> {
    for (;;) {
      const batch = await inTurn(async () => {
        const events = await readQueue();
        if (events.length === 0) return null;
        if (!isAllowed()) {
          await storage.setItem(QUEUE_KEY, '[]');
          return null;
        }
        return { installId: await installId(), events };
      });
      if (!batch) return;
      if ((await send(batch)) === 'retry') return;
      const done = new Set(batch.events.map((e) => e.id));
      await inTurn(async () => {
        const left = (await readQueue()).filter((e) => !done.has(e.id));
        await storage.setItem(QUEUE_KEY, JSON.stringify(left));
      });
    }
  }

  // One send at a time, or two could carry the same events.
  let sending: Promise<void> | null = null;
  function flush(): Promise<void> {
    sending ??= sendQueue()
      .catch(() => {})
      .finally(() => { sending = null; });
    return sending;
  }

  return {
    flush,

    async track(event: AppEvent): Promise<void> {
      if (!isAllowed()) return;
      const at = now();
      try {
        await inTurn(() => append(event, at));
      } catch {
        return;
      }
      await flush();
    },

    /** Like `track`, at most once per `day` (the phone's own date). */
    async trackDaily(event: AppEvent, day: string): Promise<void> {
      if (!isAllowed()) return;
      const at = now();
      try {
        await inTurn(async () => {
          if ((await storage.getItem(DAILY_KEY)) === day) return;
          await append(event, at);
          await storage.setItem(DAILY_KEY, day);
        });
      } catch {
        return;
      }
      await flush();
    },
  };
}
