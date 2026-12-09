/** @jest-environment node */

import { connection } from 'next/server';
import type { IPost, PostsResponse } from '@/types';
import { postsServerApi } from './posts.server';

jest.mock('next/server', () => ({
  connection: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('react', () => {
  const actual = jest.requireActual<typeof import('react')>('react');
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T): T => fn,
  };
});

const SAMPLE_POST: IPost = {
  id: 803,
  slug: null,
  title: 'Про бібліотеку',
  shortDescription: 'Опис',
  content: '<p>Привіт!</p>',
  imageUrl: '',
  category: 'about',
  lang: 'uk',
  viewsCount: 0,
  tags: [],
  author: 'Archive',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  oldId: null,
};

function makeResponse(data: IPost[]): PostsResponse {
  return {
    data,
    currentPage: 1,
    numberOfPages: data.length > 0 ? 1 : 0,
    totalPosts: data.length,
  };
}

describe('postsServerApi', () => {
  const originalFetch = global.fetch;
  const mockConnection = connection as jest.MockedFunction<typeof connection>;

  beforeEach(() => {
    jest.clearAllMocks();
    global.fetch = jest.fn() as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    global.fetch = originalFetch;
  });

  it('getPageContent returns post and does not call connection() when fetch succeeds with non-empty data', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => makeResponse([SAMPLE_POST]),
    } as Response);

    const post = await postsServerApi.getPageContent('about', 'uk');

    expect(post).toEqual(SAMPLE_POST);
    expect(mockConnection).not.toHaveBeenCalled();
  });

  it('getPageContent calls connection() and returns null when fetch throws (offline Docker build)', async () => {
    const errorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    (global.fetch as jest.MockedFunction<typeof fetch>).mockRejectedValue(
      new Error('connect ECONNREFUSED 127.0.0.1:5000'),
    );

    const post = await postsServerApi.getPageContent('about', 'uk');

    expect(post).toBeNull();
    expect(mockConnection).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
  });

  it('getPageContent calls connection() and returns null when response is not ok', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => ({}),
    } as Response);

    const post = await postsServerApi.getPageContent('profcas', 'uk');

    expect(post).toBeNull();
    expect(mockConnection).toHaveBeenCalledTimes(1);
  });

  it('getLatest calls connection() and returns [] when fetch returns empty data', async () => {
    (global.fetch as jest.MockedFunction<typeof fetch>).mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => makeResponse([]),
    } as Response);

    const posts = await postsServerApi.getLatest(7);

    expect(posts).toEqual([]);
    expect(mockConnection).toHaveBeenCalledTimes(1);
  });
});
