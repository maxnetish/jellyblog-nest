import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PostResponse, PostsResponse, TagCount } from 'api-interfaces';
import {
  type ApiError,
  type AuthTestServer,
  TEST_ADMIN_LOGIN,
  TEST_ADMIN_PASSWORD,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  requireUser,
  resetUsers,
  seedAdmin,
  seedUser,
} from '../helpers/test-server';
import { resetPosts, seedPost } from '../helpers/posts';

describe('Public posts API', () => {
  let server: AuthTestServer;
  let adminCookie: string;
  let authorCookie: string;
  let otherCookie: string;
  let readerCookie: string;
  let authorId: string;
  let otherId: string;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  beforeEach(async () => {
    await resetUsers(server);
    await resetPosts(server);
    await seedUser(server, 'author1', ['author']);
    await seedUser(server, 'author2', ['author']);
    await seedUser(server, 'reader1', ['reader']);
    await seedAdmin(server);
    adminCookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
    authorCookie = await server.loginAs('author1', TEST_USER_PASSWORD);
    otherCookie = await server.loginAs('author2', TEST_USER_PASSWORD);
    readerCookie = await server.loginAs('reader1', TEST_USER_PASSWORD);
    authorId = (await requireUser(server, 'author1')).id;
    otherId = (await requireUser(server, 'author2')).id;
  });

  const publicList = async (cookie?: string, query = ''): Promise<PostsResponse> => {
    let request = server.request.get(`/api/public/posts${query}`);
    if (cookie) {
      request = request.set('Cookie', cookie);
    }
    return (await request.expect(200)).body as PostsResponse;
  };

  const tagCounts = async (cookie?: string, query = ''): Promise<TagCount[]> => {
    let request = server.request.get(`/api/public/posts/tags${query}`);
    if (cookie) {
      request = request.set('Cookie', cookie);
    }
    return (await request.expect(200)).body as TagCount[];
  };

  it('applies the visibility rules per viewer', async () => {
    const publicPost = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
    });
    const regOwn = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'registered',
    });
    const privateOwn = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'private',
    });
    await seedPost(server, { ownerId: authorId, status: 'draft', visibility: 'public' });
    const otherPrivate = await seedPost(server, {
      ownerId: otherId,
      status: 'published',
      visibility: 'private',
    });
    const otherRegistered = await seedPost(server, {
      ownerId: otherId,
      status: 'published',
      visibility: 'registered',
    });

    const ids = async (cookie?: string) =>
      (await publicList(cookie)).content.map((post) => post.id).sort();

    expect(await ids()).toEqual([publicPost].sort());
    expect(await ids(readerCookie)).toEqual([publicPost, regOwn, otherRegistered].sort());
    expect(await ids(authorCookie)).toEqual(
      [publicPost, regOwn, otherRegistered, privateOwn].sort(),
    );
    expect(await ids(otherCookie)).toEqual(
      [publicPost, regOwn, otherRegistered, otherPrivate].sort(),
    );
    expect(await ids(adminCookie)).toEqual([publicPost, regOwn, otherRegistered].sort());
  });

  it('paginates like the private list and defaults to newest first', async () => {
    const first = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      createdAt: '2020-01-01T00:00:00Z',
    });
    const second = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      createdAt: '2020-01-02T00:00:00Z',
    });

    const body = await publicList();
    expect(body.content.map((post) => post.id)).toEqual([second, first]);
    expect(body.pagination).toEqual({
      page: 1,
      per_page: 10,
      total: 2,
      total_pages: 1,
      sort_by: 'created_at',
      sort_dir: 'desc',
    });
  });

  it('filters by tags case-insensitively and by search', async () => {
    const goPost = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['Go'],
      title: 'Go concurrency',
    });
    const reactPost = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['React'],
      title: 'React hooks',
    });

    expect((await publicList(undefined, '?tags=go')).content.map((post) => post.id)).toEqual([
      goPost,
    ]);
    const anyTag = await publicList(undefined, '?tags=GO&tags=react');
    expect(anyTag.content.map((post) => post.id).sort()).toEqual([goPost, reactPost].sort());

    const searched = await publicList(undefined, '?search=hooks');
    expect(searched.content.map((post) => post.id)).toEqual([reactPost]);
  });

  it('ignores the status filter and rejects author sorting', async () => {
    const published = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
    });
    await seedPost(server, { ownerId: authorId, status: 'draft', visibility: 'public' });

    expect((await publicList(undefined, '?status=draft')).content.map((post) => post.id)).toEqual([
      published,
    ]);

    const cases: { query: string; field: string }[] = [
      { query: '?sort_by=author', field: 'sort_by' },
      { query: '?sort_dir=sideways', field: 'sort_dir' },
      { query: '?created_at_from=not-a-date', field: 'created_at_from' },
      { query: '?page=0', field: 'page' },
    ];
    for (const testCase of cases) {
      const res = await server.request.get(`/api/public/posts${testCase.query}`).expect(400);
      const error = res.body as ApiError;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.[0].field).toBe(testCase.field);
    }
  });

  it('counts tags of published public posts for anonymous viewers', async () => {
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['go'],
    });
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'registered',
      tags: ['reg-only'],
    });
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'private',
      tags: ['priv-only'],
    });
    await seedPost(server, { ownerId: authorId, status: 'draft', visibility: 'public', tags: ['draft-only'] });

    expect(await tagCounts()).toEqual([{ tag: 'go', count: 1 }]);
  });

  it('adds registered posts for any authenticated user and own private posts for the owner', async () => {
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['public-tag'],
    });
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'registered',
      tags: ['own-reg'],
    });
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'private',
      tags: ['own-priv'],
    });
    await seedPost(server, {
      ownerId: otherId,
      status: 'published',
      visibility: 'private',
      tags: ['other-priv'],
    });
    await seedPost(server, {
      ownerId: otherId,
      status: 'published',
      visibility: 'registered',
      tags: ['other-reg'],
    });

    expect((await tagCounts(readerCookie)).map((entry) => entry.tag)).toEqual([
      'other-reg',
      'own-reg',
      'public-tag',
    ]);
    expect((await tagCounts(authorCookie)).map((entry) => entry.tag)).toEqual([
      'other-reg',
      'own-priv',
      'own-reg',
      'public-tag',
    ]);
    expect((await tagCounts(otherCookie)).map((entry) => entry.tag)).toEqual([
      'other-priv',
      'other-reg',
      'own-reg',
      'public-tag',
    ]);
    expect((await tagCounts(adminCookie)).map((entry) => entry.tag)).toEqual([
      'other-reg',
      'own-reg',
      'public-tag',
    ]);
  });

  it('groups tags case-insensitively and keeps the minimal variant', async () => {
    for (const tag of ['Cool', 'cOOl', 'Кул', 'КУЛ']) {
      await seedPost(server, {
        ownerId: authorId,
        status: 'published',
        visibility: 'public',
        tags: [tag],
      });
    }

    expect(await tagCounts()).toEqual([
      { tag: 'Cool', count: 2 },
      { tag: 'КУЛ', count: 2 },
    ]);
  });

  it('sorts by count desc, then tag asc, and honours limit', async () => {
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['rare', 'common', 'three'],
    });
    await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
      tags: ['common', 'two'],
    });

    expect(await tagCounts()).toEqual([
      { tag: 'common', count: 2 },
      { tag: 'rare', count: 1 },
      { tag: 'three', count: 1 },
      { tag: 'two', count: 1 },
    ]);
    expect(await tagCounts(undefined, '?limit=2')).toEqual([
      { tag: 'common', count: 2 },
      { tag: 'rare', count: 1 },
    ]);
  });

  it('returns an empty array when there are no posts and validates limit', async () => {
    expect(await tagCounts()).toEqual([]);

    for (const query of ['?limit=0', '?limit=abc']) {
      const res = await server.request.get(`/api/public/posts/tags${query}`).expect(400);
      const error = res.body as ApiError;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.[0].field).toBe('limit');
    }
  });

  it('does not shadow the tags route with the private post by id route', async () => {
    const res = await server.request.get('/api/posts/tags').expect(401);
    expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
  });

  describe('by slug', () => {
    const bySlug = (slug: string, cookie?: string) => {
      let request = server.request.get(`/api/public/posts/by-slug/${slug}`);
      if (cookie) {
        request = request.set('Cookie', cookie);
      }
      return request;
    };

    it('returns a published public post with its tags for anonymous viewers', async () => {
      const id = await seedPost(server, {
        ownerId: authorId,
        status: 'published',
        visibility: 'public',
        slug: 'hello-world',
        title: 'Hello',
        tags: ['Go'],
      });

      const body = (await bySlug('hello-world').expect(200)).body as PostResponse;

      expect(body).toMatchObject({
        id,
        owner_id: authorId,
        slug: 'hello-world',
        title: 'Hello',
        status: 'published',
        visibility: 'public',
        tags: ['Go'],
      });
    });

    it('returns the same 404 for an unknown slug and for a draft', async () => {
      await seedPost(server, {
        ownerId: authorId,
        status: 'draft',
        visibility: 'public',
        slug: 'draft-post',
      });

      for (const slug of ['draft-post', 'missing-post']) {
        const res = await bySlug(slug).expect(404);
        expect((res.body as ApiError).code).toBe('NOT_FOUND');
      }
    });

    it('returns a private post to its owner only, even for admins', async () => {
      await seedPost(server, {
        ownerId: authorId,
        status: 'published',
        visibility: 'private',
        slug: 'private-post',
      });

      await bySlug('private-post').expect(404);
      await bySlug('private-post', otherCookie).expect(404);
      await bySlug('private-post', adminCookie).expect(404);
      await bySlug('private-post', authorCookie).expect(200);
    });

    it('returns a registered post to any authenticated user only', async () => {
      await seedPost(server, {
        ownerId: authorId,
        status: 'published',
        visibility: 'registered',
        slug: 'registered-post',
      });

      await bySlug('registered-post').expect(404);
      await bySlug('registered-post', readerCookie).expect(200);
      await bySlug('registered-post', adminCookie).expect(200);
    });
  });
});
