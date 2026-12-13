import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';

export const runtime = 'nodejs';

const DEMO_EMAIL = 'demo@threadsight.app';
const DEMO_NAME = 'Demo user';
// A shared, public demo account: the password protects nothing sensitive.
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'threadsight-demo-2026';

/** Signs in the shared demo account in one request, creating it the first time. */
export async function POST() {
  if (process.env.DEMO_LOGIN === 'off') {
    return NextResponse.json({ message: 'Demo login is turned off.' }, { status: 404 });
  }

  try {
    await auth.api.signUpEmail({
      body: { email: DEMO_EMAIL, password: DEMO_PASSWORD, name: DEMO_NAME },
    });
  } catch {
    // The account already exists. Signing in below is all that is needed.
  }

  try {
    return await auth.api.signInEmail({
      body: { email: DEMO_EMAIL, password: DEMO_PASSWORD },
      asResponse: true,
    });
  } catch {
    return NextResponse.json({ message: 'Demo login failed. Try again in a moment.' }, { status: 500 });
  }
}
