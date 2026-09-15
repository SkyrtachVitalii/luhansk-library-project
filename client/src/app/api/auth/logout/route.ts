import { NextResponse } from 'next/server';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from '@/api/config';

export async function POST() {
  try {
    await fetch(`${BACKEND_URL}/api/auth/logout`, {
      method: 'POST',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    }).catch(() => {});

    const response = NextResponse.json({ message: 'Logged out successfully' });
    response.cookies.delete('token');
    return response;
  } catch (error) {
    const response = NextResponse.json({ message: 'Logged out' });
    response.cookies.delete('token');
    return response;
  }
}
