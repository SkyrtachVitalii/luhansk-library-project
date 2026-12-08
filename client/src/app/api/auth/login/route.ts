import { NextResponse } from 'next/server';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from '@/api/config';

export async function POST(request: Request) {
  try {
    const body = await request.json();

    const res = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    const response = NextResponse.json(data);

    if (data.token) {
      const isProduction = process.env.NODE_ENV === 'production' || !!process.env.VERCEL;
      response.cookies.set('token', data.token, {
        httpOnly: true,
        secure: isProduction,
        sameSite: 'lax',
        path: '/',
        maxAge: 7 * 24 * 60 * 60, // 7 днів
      });
    }

    return response;
  } catch (error) {
    console.error('Next.js auth/login route error:', error);
    return NextResponse.json(
      { message: 'Помилка з\'єднання з сервером авторизації' },
      { status: 500 }
    );
  }
}
