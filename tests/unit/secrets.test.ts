import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { issueReconnectToken, verifyReconnectToken } from '../../server/lib/reconnect-token';
import { assertSecretsConfigured } from '../../server/lib/secrets';

// What production actually held for months: the generator command pasted into
// the dashboard instead of its output. Long enough to pass a length check.
const PASTED_COMMAND = `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`;
const GOOD_SECRET = '3f9a0c41d2e87b65a0f1c3d5e7b9a2c4e6f8a1b3c5d7e9f0a2b4c6d8e0f1a3b5';

const NAMES = ['JWT_SECRET', 'RECONNECT_TOKEN_SECRET'] as const;
let saved: Record<string, string | undefined>;

beforeEach(() => {
  saved = Object.fromEntries(NAMES.map((n) => [n, process.env[n]]));
});
afterEach(() => {
  for (const n of NAMES) {
    if (saved[n] === undefined) delete process.env[n];
    else process.env[n] = saved[n];
  }
});

describe('reconnect token secret', () => {
  it.each([
    ['the pasted generator command', PASTED_COMMAND],
    ['a trailing newline from copy-paste', `${GOOD_SECRET}\n`],
    ['a space inside', `${GOOD_SECRET.slice(0, 32)} ${GOOD_SECRET.slice(32)}`],
  ])('refuses %s', (_label, value) => {
    process.env.RECONNECT_TOKEN_SECRET = value;
    expect(() => issueReconnectToken('p-1', 'ABCDE')).toThrow(/RECONNECT_TOKEN_SECRET/);
  });

  it('still issues tokens that verify with a random secret', () => {
    process.env.RECONNECT_TOKEN_SECRET = GOOD_SECRET;
    const token = issueReconnectToken('p-1', 'ABCDE');
    expect(verifyReconnectToken(token)).toMatchObject({ playerId: 'p-1', roomCode: 'ABCDE' });
  });
});

describe('auth token secret', () => {
  // auth.ts caches the secret on first use, so each case needs a fresh module.
  async function freshAuth() {
    vi.resetModules();
    return import('../../server/lib/auth');
  }

  it('refuses the pasted generator command', async () => {
    process.env.JWT_SECRET = PASTED_COMMAND;
    const { signAuthToken } = await freshAuth();
    // Wrapped so a synchronous throw and a rejection both count.
    await expect(async () => signAuthToken('user-1', true)).rejects.toThrow(/JWT_SECRET/);
  });

  it('still signs tokens that verify with a random secret', async () => {
    process.env.JWT_SECRET = GOOD_SECRET;
    const { signAuthToken, verifyAuthToken } = await freshAuth();
    const token = await signAuthToken('user-1', true);
    expect(await verifyAuthToken(token)).toEqual({ userId: 'user-1', emailVerified: true });
  });
});

describe('boot check', () => {
  it.each([
    ['JWT_SECRET', 'the pasted generator command', PASTED_COMMAND],
    ['RECONNECT_TOKEN_SECRET', 'the pasted generator command', PASTED_COMMAND],
    ['JWT_SECRET', 'too short', 'short-secret'],
    ['RECONNECT_TOKEN_SECRET', 'missing', undefined],
  ])('names %s when it is %s', (name, _label, value) => {
    process.env.JWT_SECRET = GOOD_SECRET;
    process.env.RECONNECT_TOKEN_SECRET = GOOD_SECRET;
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
    expect(() => assertSecretsConfigured()).toThrow(new RegExp(name));
  });

  it('passes when both secrets are random', () => {
    process.env.JWT_SECRET = GOOD_SECRET;
    process.env.RECONNECT_TOKEN_SECRET = GOOD_SECRET;
    expect(() => assertSecretsConfigured()).not.toThrow();
  });
});
