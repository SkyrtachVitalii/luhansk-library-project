/** @jest-environment node */

import { revalidatePath, revalidateTag } from 'next/cache';
import { POST } from './route';
import { PATCH, DELETE } from './[id]/route';

jest.mock('next/cache', () => ({
  revalidateTag: jest.fn(),
  revalidatePath: jest.fn(),
}));

describe('Admin posts Route Handlers (/api/admin/posts)', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('POST forwards cookie, creates post, and triggers ISR revalidation', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({
        id: 42,
        slug: 'new-post',
        category: 'news',
        tags: ['виставка'],
      }),
    });

    const req = new Request('http://localhost:3000/api/admin/posts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'token=jwt-abc',
      },
      body: JSON.stringify({ title: 'New', category: 'news' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(201);
    expect(global.fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/posts'),
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Cookie: 'token=jwt-abc',
        }) as Record<string, string>,
      }),
    );

    expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('posts:news', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('post:new-post', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('posts:tag:виставка', {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('POST does not revalidate cache when backend returns error', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: 'Invalid payload' }),
    });

    const req = new Request('http://localhost:3000/api/admin/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: '' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it('PATCH updates post and invalidates cache tags', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        id: 42,
        slug: 'updated-post',
        category: 'recommends',
      }),
    });

    const req = new Request('http://localhost:3000/api/admin/posts/42', {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Cookie: 'token=jwt-abc',
      },
      body: JSON.stringify({ title: 'Updated' }),
    });

    const res = await PATCH(req, { params: Promise.resolve({ id: '42' }) });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('post:42', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('posts:recommends', {
      expire: 0,
    });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });

  it('DELETE removes post and invalidates cache tags', async () => {
    (global.fetch as jest.Mock).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ message: 'Deleted', deletedId: 42 }),
    });

    const req = new Request('http://localhost:3000/api/admin/posts/42', {
      method: 'DELETE',
      headers: { Cookie: 'token=jwt-abc' },
    });

    const res = await DELETE(req, { params: Promise.resolve({ id: '42' }) });
    expect(res.status).toBe(200);
    expect(revalidateTag).toHaveBeenCalledWith('posts', { expire: 0 });
    expect(revalidateTag).toHaveBeenCalledWith('post:42', { expire: 0 });
    expect(revalidatePath).toHaveBeenCalledWith('/');
  });
});
