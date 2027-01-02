import { describe, it, expect } from 'vitest';
import { authRoute } from '../../shared/lib/auth-route';

const guest = { isSignedIn: false, emailVerified: false };
const unverified = { isSignedIn: true, emailVerified: false };
const verified = { isSignedIn: true, emailVerified: true };

describe('authRoute', () => {
  it('lets a player with no account stay in the game, with no login wall', () => {
    expect(authRoute({ ...guest, segments: [] })).toBe('stay');
    expect(authRoute({ ...guest, segments: ['game'] })).toBe('stay');
    expect(authRoute({ ...guest, segments: ['join'] })).toBe('stay');
  });

  it('lets a player with no account open the login screens', () => {
    expect(authRoute({ ...guest, segments: ['(auth)', 'login'] })).toBe('stay');
    expect(authRoute({ ...guest, segments: ['(auth)', 'forgot-password'] })).toBe('stay');
  });

  it('sends an unverified account to email verification from anywhere', () => {
    expect(authRoute({ ...unverified, segments: [] })).toBe('verify-email');
    expect(authRoute({ ...unverified, segments: ['join'] })).toBe('verify-email');
    expect(authRoute({ ...unverified, segments: ['(auth)', 'login'] })).toBe('verify-email');
  });

  it('leaves an unverified account alone once it is on the verification screen', () => {
    expect(authRoute({ ...unverified, segments: ['(auth)', 'verify-email'] })).toBe('stay');
  });

  it('takes a verified account off the login and verification screens', () => {
    expect(authRoute({ ...verified, segments: ['(auth)', 'login'] })).toBe('leave-auth');
    expect(authRoute({ ...verified, segments: ['(auth)', 'verify-email'] })).toBe('leave-auth');
  });

  it('never moves a verified account that is already in the app', () => {
    expect(authRoute({ ...verified, segments: ['game'] })).toBe('stay');
  });
});
