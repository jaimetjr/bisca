import { lt } from 'drizzle-orm';
import { db } from '../db';
import { appEvents } from '../../shared/lib/schema';
import { appEventSchema, eventBatchSchema, queuedEventSchema } from '../../shared/lib/tracking/events';
import { EVENT_RETENTION_DAYS } from '../../shared/constants/policy';
import { logger } from './logger';

const log = logger.child({ module: 'events' });

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long an event may have waited on an offline phone and keep its own time. */
const MAX_EVENT_AGE_MS = 30 * DAY_MS;

/** False when the body is not a batch at all. Bad events inside one are skipped. */
export async function saveEvents(body: unknown): Promise<boolean> {
  const batch = eventBatchSchema.safeParse(body);
  if (!batch.success) return false;
  const { installId, appVersion, events } = batch.data;

  const now = Date.now();
  const rows = events.flatMap((raw) => {
    const envelope = queuedEventSchema.safeParse(raw);
    const event = appEventSchema.safeParse(raw);
    if (!envelope.success || !event.success) return [];
    const { id, at } = envelope.data;
    const clockIsPlausible = at <= now && at >= now - MAX_EVENT_AGE_MS;
    return [{ id, installId, appVersion, ...event.data, at: new Date(clockIsPlausible ? at : now) }];
  });

  // A phone that never got our answer sends the same ids again.
  if (rows.length > 0) await db.insert(appEvents).values(rows).onConflictDoNothing();
  return true;
}

const LINK_PREVIEW_ROBOT = /bot|crawl|spider|preview|whatsapp|facebookexternalhit|slack|discord|skype|viber/i;

/**
 * Counts one visit to an invite page. Stores nothing about the visitor. Never
 * throws: the page matters more than the count.
 */
export async function recordInviteOpened(userAgent: string | undefined, found: boolean): Promise<void> {
  // Chat apps fetch every shared link to draw its preview. That is not a friend.
  if (!userAgent || LINK_PREVIEW_ROBOT.test(userAgent)) return;
  try {
    await db.insert(appEvents).values({ name: 'invite_opened', props: { found } }).onConflictDoNothing();
  } catch (err) {
    log.error({ err }, 'invite_opened not saved');
  }
}

export async function deleteOldEvents(): Promise<number> {
  const cutoff = new Date(Date.now() - EVENT_RETENTION_DAYS * DAY_MS);
  const result = await db.delete(appEvents).where(lt(appEvents.at, cutoff));
  return result.rowCount ?? 0;
}
