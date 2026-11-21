/**
 * Pick a rate-limit key from request headers without trusting
 * client-spoofable values like a lone X-Forwarded-For or X-Real-IP.
 *
 * On Vercel, `x-vercel-forwarded-for` is set by the platform.
 * If only `x-forwarded-for` is present, the *rightmost* address is the
 * hop the platform appended; earlier entries can be spoofed by the client.
 */
export function clientIpFromHeaders(headers: { get(name: string): string | null }): string {
  const vercel = headers.get('x-vercel-forwarded-for');
  if (vercel) {
    const first = vercel.split(',')[0]?.trim();
    if (first) return first;
  }

  const xff = headers.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((s) => s.trim()).filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  return 'unknown';
}
