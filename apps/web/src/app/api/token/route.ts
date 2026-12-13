import { headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import { auth } from '@/lib/auth';

export const runtime = 'nodejs';

const TTL_SECONDS = 10 * 60;

/**
 * Exchanges a valid Better Auth session for a short-lived token that the
 * Threadsight API accepts. The API shares API_AUTH_SECRET to check it.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: 'Not signed in.' }, { status: 401 });
  }

  const secret = process.env.API_AUTH_SECRET?.trim();
  if (!secret) {
    // No shared secret: the API is only reachable in open local development.
    return NextResponse.json({ token: null, expiresAt: Date.now() + TTL_SECONDS * 1000 });
  }

  const token = await new SignJWT({ email: session.user.email })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(session.user.id)
    .setIssuedAt()
    .setExpirationTime(`${TTL_SECONDS}s`)
    .sign(new TextEncoder().encode(secret));

  return NextResponse.json(
    { token, expiresAt: Date.now() + TTL_SECONDS * 1000 },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
