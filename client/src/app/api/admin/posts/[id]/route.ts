import { NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { BACKEND_URL, FETCH_TIMEOUT_MS } from '@/api/config';

interface PostMutationResponse {
  id?: number;
  slug?: string | null;
  oldId?: number | null;
  category?: string;
  tags?: string[];
  deletedId?: number;
  message?: string;
}

function revalidatePostCaches(id: string, data: PostMutationResponse) {
  revalidateTag('posts', { expire: 0 });
  revalidateTag(`post:${id}`, { expire: 0 });

  if (data.category) {
    revalidateTag(`posts:${data.category}`, { expire: 0 });
  }
  if (data.slug) {
    revalidateTag(`post:${data.slug}`, { expire: 0 });
  }
  if (data.oldId !== undefined && data.oldId !== null) {
    revalidateTag(`post:${data.oldId}`, { expire: 0 });
  }
  if (Array.isArray(data.tags)) {
    for (const tag of data.tags) {
      if (tag) {
        revalidateTag(`posts:tag:${tag}`, { expire: 0 });
      }
    }
  }

  revalidatePath('/');
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const body = (await request.json()) as unknown;
    const cookieHeader = request.headers.get('cookie') ?? '';

    const res = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const data = (await res.json()) as PostMutationResponse;

    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    revalidatePostCaches(id, data);

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error('Next.js admin/posts PATCH route error:', error);
    return NextResponse.json(
      { message: 'Помилка з’єднання з сервером при оновленні поста' },
      { status: 500 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const cookieHeader = request.headers.get('cookie') ?? '';

    const res = await fetch(`${BACKEND_URL}/api/posts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: {
        ...(cookieHeader ? { Cookie: cookieHeader } : {}),
      },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });

    const data = (await res.json()) as PostMutationResponse;

    if (!res.ok) {
      return NextResponse.json(data, { status: res.status });
    }

    revalidatePostCaches(id, data);

    return NextResponse.json(data, { status: res.status });
  } catch (error) {
    console.error('Next.js admin/posts DELETE route error:', error);
    return NextResponse.json(
      { message: 'Помилка з’єднання з сервером при видаленні поста' },
      { status: 500 },
    );
  }
}
