import { describe, it, expect } from 'vitest';
import { clientIpFromHeaders } from '../src/net/clientIp';

function headers(init: Record<string, string>): { get(name: string): string | null } {
  const lower = new Map(Object.entries(init).map(([k, v]) => [k.toLowerCase(), v]));
  return { get: (name) => lower.get(name.toLowerCase()) ?? null };
}

describe('clientIpFromHeaders', () => {
  it('prefers the platform x-vercel-forwarded-for over a spoofed x-forwarded-for', () => {
    expect(
      clientIpFromHeaders(
        headers({
          'x-forwarded-for': '1.2.3.4',
          'x-vercel-forwarded-for': '9.9.9.9'
        })
      )
    ).toBe('9.9.9.9');
  });

  it('uses the rightmost x-forwarded-for hop when no Vercel header is present', () => {
    expect(clientIpFromHeaders(headers({ 'x-forwarded-for': '1.2.3.4, 10.0.0.1' }))).toBe('10.0.0.1');
  });

  it('does not trust x-real-ip alone (clients can set it)', () => {
    expect(clientIpFromHeaders(headers({ 'x-real-ip': '8.8.8.8' }))).toBe('unknown');
  });

  it('returns unknown when no trusted header is present', () => {
    expect(clientIpFromHeaders(headers({}))).toBe('unknown');
  });
});
