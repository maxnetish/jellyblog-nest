import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { PostResponse } from 'api-interfaces';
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
import { createPost, resetPosts } from '../helpers/posts';

describe('Post mutations', () => {
  let server: AuthTestServer;
  let adminCookie: string;
  let authorCookie: string;
  let otherCookie: string;
  let readerCookie: string;
  let authorId: string;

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
  });

  it('returns the full card to its owner', async () => {
    const post = await createPost(server, authorCookie, {
      tags: ['tag-one'],
      attachments: [
        { id: 'FILE1234', url: 'https://cdn.example.com/a.png', label: 'A' },
      ],
    });

    const res = await server.request
      .get(`/api/posts/${post.id}`)
      .set('Cookie', authorCookie)
      .expect(200);
    const body = res.body as PostResponse;

    expect(body).toMatchObject({
      id: post.id,
      owner_id: authorId,
      content: 'Body',
      tags: ['tag-one'],
    });
    expect(body.attachments).toEqual([
      { id: 'FILE1234', url: 'https://cdn.example.com/a.png', label: 'A' },
    ]);
  });

  it('denies foreign posts to authors and readers, and returns 404 for missing ones', async () => {
    const post = await createPost(server, authorCookie);

    const foreign = await server.request
      .get(`/api/posts/${post.id}`)
      .set('Cookie', otherCookie)
      .expect(403);
    expect((foreign.body as ApiError).code).toBe('FORBIDDEN');

    const reader = await server.request
      .get(`/api/posts/${post.id}`)
      .set('Cookie', readerCookie)
      .expect(403);
    expect((reader.body as ApiError).code).toBe('FORBIDDEN');

    const missing = await server.request
      .get('/api/posts/missing-id')
      .set('Cookie', authorCookie)
      .expect(404);
    expect((missing.body as ApiError).code).toBe('NOT_FOUND');

    await server.request.get(`/api/posts/${post.id}`).set('Cookie', adminCookie).expect(200);
  });

  it('changes status for the owner and any admin, but not for other authors', async () => {
    const post = await createPost(server, authorCookie);

    const res = await server.request
      .patch(`/api/posts/${post.id}/status`)
      .set('Cookie', authorCookie)
      .send({ status: 'published' })
      .expect(200);
    expect((res.body as PostResponse).status).toBe('published');

    const persisted = await server.request
      .get(`/api/posts/${post.id}`)
      .set('Cookie', authorCookie)
      .expect(200);
    expect((persisted.body as PostResponse).status).toBe('published');

    const byAdmin = await server.request
      .patch(`/api/posts/${post.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'draft' })
      .expect(200);
    expect((byAdmin.body as PostResponse).status).toBe('draft');

    const foreign = await server.request
      .patch(`/api/posts/${post.id}/status`)
      .set('Cookie', otherCookie)
      .send({ status: 'published' })
      .expect(403);
    expect((foreign.body as ApiError).code).toBe('FORBIDDEN');

    const missing = await server.request
      .patch('/api/posts/missing-id/status')
      .set('Cookie', authorCookie)
      .send({ status: 'published' })
      .expect(404);
    expect((missing.body as ApiError).code).toBe('NOT_FOUND');

    const invalid = await server.request
      .patch(`/api/posts/${post.id}/status`)
      .set('Cookie', authorCookie)
      .send({ status: 'archived' })
      .expect(400);
    expect((invalid.body as ApiError).details?.[0].field).toBe('status');

    await server.request
      .patch(`/api/posts/${post.id}/status`)
      .set('Cookie', readerCookie)
      .send({ status: 'published' })
      .expect(403);
  });

  it('changes visibility for the owner and any admin, but not for other authors', async () => {
    const post = await createPost(server, authorCookie);

    const res = await server.request
      .patch(`/api/posts/${post.id}/visibility`)
      .set('Cookie', authorCookie)
      .send({ visibility: 'public' })
      .expect(200);
    expect((res.body as PostResponse).visibility).toBe('public');

    const byAdmin = await server.request
      .patch(`/api/posts/${post.id}/visibility`)
      .set('Cookie', adminCookie)
      .send({ visibility: 'registered' })
      .expect(200);
    expect((byAdmin.body as PostResponse).visibility).toBe('registered');

    const foreign = await server.request
      .patch(`/api/posts/${post.id}/visibility`)
      .set('Cookie', otherCookie)
      .send({ visibility: 'private' })
      .expect(403);
    expect((foreign.body as ApiError).code).toBe('FORBIDDEN');

    const missing = await server.request
      .patch('/api/posts/missing-id/visibility')
      .set('Cookie', authorCookie)
      .send({ visibility: 'public' })
      .expect(404);
    expect((missing.body as ApiError).code).toBe('NOT_FOUND');

    const invalid = await server.request
      .patch(`/api/posts/${post.id}/visibility`)
      .set('Cookie', authorCookie)
      .send({ visibility: 'friends' })
      .expect(400);
    expect((invalid.body as ApiError).details?.[0].field).toBe('visibility');

    await server.request
      .patch(`/api/posts/${post.id}/visibility`)
      .set('Cookie', readerCookie)
      .send({ visibility: 'public' })
      .expect(403);
  });

  it('deletes any post as admin, cascading tag links, and 404s on repeat', async () => {
    const post = await createPost(server, authorCookie, { tags: ['alpha', 'beta'] });

    const byOwner = await server.request
      .delete(`/api/posts/${post.id}`)
      .set('Cookie', authorCookie)
      .expect(403);
    expect((byOwner.body as ApiError).code).toBe('FORBIDDEN');

    await server.request
      .delete(`/api/posts/${post.id}`)
      .set('Cookie', readerCookie)
      .expect(403);

    await server.request
      .delete(`/api/posts/${post.id}`)
      .set('Cookie', adminCookie)
      .expect(204);

    const [{ count }] = await server.dataSource.query(
      'SELECT COUNT(*)::int AS count FROM post_tags WHERE post_id = $1',
      [post.id],
    );
    expect(count).toBe(0);

    const repeat = await server.request
      .delete(`/api/posts/${post.id}`)
      .set('Cookie', adminCookie)
      .expect(404);
    expect((repeat.body as ApiError).code).toBe('NOT_FOUND');

    await server.request
      .get(`/api/posts/${post.id}`)
      .set('Cookie', authorCookie)
      .expect(404);
  });
});
