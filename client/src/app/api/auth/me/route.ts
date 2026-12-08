import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from '@/api/config';

export async function GET() {
  const cookieStore = await cookies();
  const token = cookieStore.get('token')?.value;

  if (!token) {
    return NextResponse.json(
      { user: null, isAuthenticated: false },
      { status: 200 },
    );
  }

  try {
    const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
      method: 'GET',
      headers: { Cookie: `token=${token}` },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (res.status === 401) {
      const response = NextResponse.json(
        { user: null, isAuthenticated: false },
        { status: 200 },
      );
      response.cookies.delete('token');
      return response;
    }

    if (!res.ok) {
      return NextResponse.json(
        { user: null, isAuthenticated: false },
        { status: 200 },
      );
    }

    const data: unknown = await res.json();
    return NextResponse.json(data, { status: 200 });
  } catch (error) {
    console.error('Next.js auth/me route error:', error);
    return NextResponse.json(
      { user: null, isAuthenticated: false },
      { status: 200 },
    );
  }
}
