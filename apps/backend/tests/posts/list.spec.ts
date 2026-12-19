import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PostsResponse } from 'api-interfaces';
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

describe('GET /api/posts', () => {
  let server: AuthTestServer;
  let adminCookie: string;
  let authorCookie: string;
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
    readerCookie = await server.loginAs('reader1', TEST_USER_PASSWORD);
    authorId = (await requireUser(server, 'author1')).id;
    otherId = (await requireUser(server, 'author2')).id;
  });

  const listAs = async (cookie: string, query = '') => {
    const res = await server.request.get(`/api/posts${query}`).set('Cookie', cookie).expect(200);
    return res.body as PostsResponse;
  };

  it('without auth → 401 NOT_AUTHENTICATED', async () => {
    const res = await server.request.get('/api/posts').expect(401);
    expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
  });

  it('reader → 403 FORBIDDEN', async () => {
    const res = await server.request.get('/api/posts').set('Cookie', readerCookie).expect(403);
    expect((res.body as ApiError).code).toBe('FORBIDDEN');
  });

  it('admin sees all posts, newest first, with summary fields only', async () => {
    const first = await seedPost(server, {
      ownerId: authorId,
      title: 'Alpha',
      createdAt: '2020-01-01T00:00:00Z',
      tags: ['Go'],
    });
    const second = await seedPost(server, {
      ownerId: authorId,
      title: 'Beta',
      status: 'published',
      visibility: 'public',
      createdAt: '2020-02-01T00:00:00Z',
    });
    const third = await seedPost(server, {
      ownerId: otherId,
      title: 'Gamma',
      createdAt: '2020-03-01T00:00:00Z',
    });

    const body = await listAs(adminCookie);

    expect(body.content.map((post) => post.id)).toEqual([third, second, first]);
    expect(body.pagination).toEqual({
      page: 1,
      per_page: 10,
      total: 3,
      total_pages: 1,
      sort_by: 'created_at',
      sort_dir: 'desc',
    });
    expect(Object.keys(body.content[0])).not.toContain('content');
    expect(Object.keys(body.content[0])).not.toContain('owner_id');
    expect(Object.keys(body.content[0])).not.toContain('attachments');
    expect(body.content[2].tags).toEqual(['Go']);
  });

  it('author sees only own posts', async () => {
    const own = await seedPost(server, { ownerId: authorId });
    await seedPost(server, { ownerId: otherId });

    const body = await listAs(authorCookie);
    expect(body.content.map((post) => post.id)).toEqual([own]);
    expect(body.pagination.total).toBe(1);
  });

  it('filters by status, including repeated params', async () => {
    const draft = await seedPost(server, { ownerId: authorId, status: 'draft' });
    const published = await seedPost(server, {
      ownerId: authorId,
      status: 'published',
      visibility: 'public',
    });

    expect((await listAs(adminCookie, '?status=draft')).content.map((post) => post.id)).toEqual([
      draft,
    ]);
    expect((await listAs(adminCookie, '?status=published')).content.map((post) => post.id)).toEqual(
      [published],
    );

    const both = await listAs(adminCookie, '?status=draft&status=published');
    expect(both.content.map((post) => post.id).sort()).toEqual([draft, published].sort());
  });

  it('filters by tags case-insensitively, matching any tag', async () => {
    const go = await seedPost(server, { ownerId: authorId, tags: ['Go'] });
    const react = await seedPost(server, { ownerId: authorId, tags: ['React'] });
    await seedPost(server, { ownerId: authorId, tags: ['Vue'] });

    expect((await listAs(adminCookie, '?tags=go')).content.map((post) => post.id)).toEqual([go]);
    const any = await listAs(adminCookie, '?tags=GO&tags=react');
    expect(any.content.map((post) => post.id).sort()).toEqual([go, react].sort());
  });

  it('searches title, annotation and content', async () => {
    const byTitle = await seedPost(server, { ownerId: authorId, title: 'Needle in title' });
    const byAnnotation = await seedPost(server, {
      ownerId: authorId,
      annotation: 'needle in annotation',
    });
    const byContent = await seedPost(server, { ownerId: authorId, content: 'needle in content' });
    await seedPost(server, { ownerId: authorId, title: 'Unrelated' });

    for (const query of ['?search=needle', '?search=%20needle%20']) {
      const body = await listAs(adminCookie, query);
      expect(body.content.map((post) => post.id).sort()).toEqual(
        [byTitle, byAnnotation, byContent].sort(),
      );
    }
  });

  it('filters by created_at date range (inclusive from, exclusive to)', async () => {
    const inside = await seedPost(server, {
      ownerId: authorId,
      createdAt: '2020-01-15T12:00:00Z',
    });
    const outside = await seedPost(server, {
      ownerId: authorId,
      createdAt: '2020-02-15T12:00:00Z',
    });

    const body = await listAs(
      adminCookie,
      '?created_at_from=2020-01-01&created_at_to=2020-01-31',
    );
    expect(body.content.map((post) => post.id)).toEqual([inside]);

    const empty = await listAs(adminCookie, '?created_at_from=2021-01-01');
    expect(empty.content).toEqual([]);
    expect(empty.content.map((post) => post.id)).not.toContain(outside);
  });

  it('sorts by title and puts null authors last', async () => {
    const beta = await seedPost(server, { ownerId: authorId, title: 'Beta', author: 'Zed' });
    const alpha = await seedPost(server, { ownerId: authorId, title: 'Alpha', author: 'Anna' });
    const gamma = await seedPost(server, { ownerId: authorId, title: 'Gamma', author: null });

    expect((await listAs(adminCookie, '?sort_by=title&sort_dir=asc')).content.map((p) => p.id)).toEqual(
      [alpha, beta, gamma],
    );

    expect(
      (await listAs(adminCookie, '?sort_by=author&sort_dir=asc')).content.map((p) => p.id),
    ).toEqual([alpha, beta, gamma]);
    expect(
      (await listAs(adminCookie, '?sort_by=author&sort_dir=desc')).content.map((p) => p.id),
    ).toEqual([beta, alpha, gamma]);
  });

  it('paginates with page and per_page', async () => {
    const ids = [
      await seedPost(server, { ownerId: authorId, createdAt: '2020-01-01T00:00:00Z' }),
      await seedPost(server, { ownerId: authorId, createdAt: '2020-01-02T00:00:00Z' }),
      await seedPost(server, { ownerId: authorId, createdAt: '2020-01-03T00:00:00Z' }),
    ];

    const body = await listAs(adminCookie, '?page=2&per_page=2');
    expect(body.content.map((post) => post.id)).toEqual([ids[0]]);
    expect(body.pagination).toMatchObject({ page: 2, per_page: 2, total: 3, total_pages: 2 });
  });

  it('rejects invalid query params with 400 VALIDATION_ERROR', async () => {
    const cases: { query: string; field: string }[] = [
      { query: '?sort_by=visibility', field: 'sort_by' },
      { query: '?sort_dir=sideways', field: 'sort_dir' },
      { query: '?created_at_from=not-a-date', field: 'created_at_from' },
      { query: '?created_at_from=2020-13-45', field: 'created_at_from' },
      { query: '?created_at_to=2020-02-31', field: 'created_at_to' },
      { query: '?page=0', field: 'page' },
      { query: '?per_page=101', field: 'per_page' },
      { query: '?status=bogus', field: 'status.0' },
    ];

    for (const testCase of cases) {
      const res = await server.request
        .get(`/api/posts${testCase.query}`)
        .set('Cookie', adminCookie)
        .expect(400);
      const error = res.body as ApiError;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.[0].field).toBe(testCase.field);
    }
  });
});
