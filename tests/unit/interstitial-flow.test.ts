import { describe, it, expect } from 'vitest';
import { runInterstitial } from '@shared/lib/interstitial-flow';
import { parseInterstitialState } from '@shared/lib/ad-frequency';

const MINUTE = 60_000;

/** A phone: storage outlives `restart()`, the loaded ad does not. */
function phone({ matches = 0, passes = 0, loaded = true } = {}) {
  let stored: string | null = null;
  const p = {
    matches, passes, loaded, clock: 1_800_000_000_000, shown: 0, loadRequests: 0, showFails: false,
    restart() { p.loaded = false; },
    finishMatchAndTap() { p.matches += 1; p.clock += 10 * MINUTE; return p.tap(); },
    async tap() {
      const before = p.shown;
      await runInterstitial({
        slot: {
          isLoaded: () => p.loaded,
          ensureLoaded: () => { p.loadRequests += 1; },
          show: async () => {
            if (!p.loaded || p.showFails) return false;
            p.shown += 1;
            return true;
          },
        },
        readMatchesCompleted: async () => p.matches,
        readState: async () => parseInterstitialState(stored),
        writeState: async (s) => { stored = JSON.stringify(s); },
        consumeSkipPass: async () => {
          if (p.passes === 0) return false;
          p.passes -= 1;
          return true;
        },
        now: () => p.clock,
      });
      return p.shown > before;
    },
  };
  return p;
}

async function play(p: ReturnType<typeof phone>, count: number) {
  const shownAfter: number[] = [];
  for (let i = 0; i < count; i++) if (await p.finishMatchAndTap()) shownAfter.push(p.matches);
  return shownAfter;
}

describe('interstitial flow', () => {
  it('shows after matches 6, 9 and 12 for a new player', async () => {
    expect(await play(phone(), 13)).toEqual([6, 9, 12]);
  });

  it('keeps the match gap across an app restart', async () => {
    const p = phone();
    await play(p, 6);
    p.restart();
    p.loaded = true;
    expect(await play(p, 3)).toEqual([9]);
  });

  it('keeps the 5 minutes across an app restart', async () => {
    const p = phone({ matches: 6 });
    await p.tap();
    p.restart();
    p.loaded = true;
    p.matches = 9;
    p.clock += 4 * MINUTE;
    expect(await p.tap()).toBe(false);
    p.clock += 1 * MINUTE;
    expect(await p.tap()).toBe(true);
  });

  it('keeps the turn when no ad is loaded, and shows after the next match', async () => {
    const p = phone({ matches: 6, loaded: false });
    expect(await p.tap()).toBe(false);
    p.loaded = true;
    expect(await play(p, 1)).toEqual([7]);
  });

  it('does not start the wait when the ad fails to open', async () => {
    const p = phone({ matches: 6 });
    p.showFails = true;
    expect(await p.tap()).toBe(false);
    p.showFails = false;
    expect(await play(p, 1)).toEqual([7]);
  });

  it('spends a skip pass in place of an ad, then waits 3 matches', async () => {
    const p = phone({ matches: 6, passes: 1 });
    expect(await p.tap()).toBe(false);
    expect(p.passes).toBe(0);
    expect(await play(p, 3)).toEqual([9]);
  });

  it('keeps the skip pass when no ad is due or none is loaded', async () => {
    const early = phone({ matches: 5, passes: 1 });
    await early.tap();
    expect(early.passes).toBe(1);
    const unloaded = phone({ matches: 6, passes: 1, loaded: false });
    await unloaded.tap();
    expect(unloaded.passes).toBe(1);
  });

  it('requests an ad during the match before one is due, not earlier', async () => {
    const p = phone({ matches: 4, loaded: false });
    await p.tap();
    expect(p.loadRequests).toBe(0);
    p.matches = 5;
    await p.tap();
    expect(p.loadRequests).toBe(1);
  });
});
