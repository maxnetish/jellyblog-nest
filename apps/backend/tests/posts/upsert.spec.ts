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
import { createPost, resetPosts, samplePost } from '../helpers/posts';

describe('POST /api/posts (upsert)', () => {
  let server: AuthTestServer;
  let authorCookie: string;
  let otherCookie: string;
  let adminCookie: string;
  let readerCookie: string;
  let authorId: string;
  let adminId: string;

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
    authorCookie = await server.loginAs('author1', TEST_USER_PASSWORD);
    otherCookie = await server.loginAs('author2', TEST_USER_PASSWORD);
    readerCookie = await server.loginAs('reader1', TEST_USER_PASSWORD);
    adminCookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
    authorId = (await requireUser(server, 'author1')).id;
    adminId = (await requireUser(server, TEST_ADMIN_LOGIN)).id;
  });

  it('requires authentication on every endpoint', async () => {
    const body = samplePost();
    const calls = [
      () => server.request.post('/api/posts').send(body),
      () => server.request.get('/api/posts'),
      () => server.request.get(`/api/posts/${body.id}`),
      () => server.request.patch(`/api/posts/${body.id}/status`).send({ status: 'draft' }),
      () => server.request.patch(`/api/posts/${body.id}/visibility`).send({ visibility: 'public' }),
      () => server.request.delete(`/api/posts/${body.id}`),
    ];

    for (const call of calls) {
      const res = await call().expect(401);
      expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
    }
  });

  it('forbids readers on every endpoint', async () => {
    const body = samplePost();
    const calls = [
      () => server.request.post('/api/posts').set('Cookie', readerCookie).send(body),
      () => server.request.get('/api/posts').set('Cookie', readerCookie),
      () => server.request.get(`/api/posts/${body.id}`).set('Cookie', readerCookie),
      () =>
        server.request
          .patch(`/api/posts/${body.id}/status`)
          .set('Cookie', readerCookie)
          .send({ status: 'draft' }),
      () =>
        server.request
          .patch(`/api/posts/${body.id}/visibility`)
          .set('Cookie', readerCookie)
          .send({ visibility: 'public' }),
      () => server.request.delete(`/api/posts/${body.id}`).set('Cookie', readerCookie),
    ];

    for (const call of calls) {
      const res = await call().expect(403);
      expect((res.body as ApiError).code).toBe('FORBIDDEN');
    }
  });

  it('creates a draft/private post owned by the author', async () => {
    const body = samplePost({
      author: 'Display Name',
      annotation: 'Short annotation',
      thumbnailUrl: 'https://cdn.example.com/cover.png',
    });

    const res = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(body)
      .expect(201);
    const post = res.body as PostResponse;

    expect(post).toMatchObject({
      id: body.id,
      owner_id: authorId,
      author: 'Display Name',
      status: 'draft',
      visibility: 'private',
      thumbnail_url: 'https://cdn.example.com/cover.png',
      slug: body.slug,
      title: body.title,
      annotation: 'Short annotation',
      content: 'Body',
      content_type: 'md',
      tags: [],
      attachments: [],
    });
    expect(new Date(post.created_at).getTime()).toBeGreaterThan(0);

    const [row] = await server.dataSource.query(
      'SELECT owner_id, status, visibility, attachments FROM posts WHERE id = $1',
      [body.id],
    );
    expect(row).toMatchObject({
      owner_id: authorId,
      status: 'draft',
      visibility: 'private',
      attachments: null,
    });
  });

  it('ignores status, visibility and owner_id from the request body', async () => {
    const body = samplePost();
    const res = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send({ ...body, status: 'published', visibility: 'public', owner_id: 'someone-else' })
      .expect(201);
    const post = res.body as PostResponse;

    expect(post.status).toBe('draft');
    expect(post.visibility).toBe('private');
    expect(post.owner_id).toBe(authorId);
  });

  it('lets an admin create and update own posts but not foreign ones', async () => {
    const own = await server.request
      .post('/api/posts')
      .set('Cookie', adminCookie)
      .send(samplePost())
      .expect(201);
    const ownPost = own.body as PostResponse;
    expect(ownPost.owner_id).toBe(adminId);

    const foreign = await createPost(server, authorCookie);

    const hijack = await server.request
      .post('/api/posts')
      .set('Cookie', adminCookie)
      .send(samplePost({ id: foreign.id, slug: foreign.slug, title: 'Hijacked' }))
      .expect(403);
    expect((hijack.body as ApiError).code).toBe('FORBIDDEN');

    const renamed = await server.request
      .post('/api/posts')
      .set('Cookie', adminCookie)
      .send(samplePost({ id: ownPost.id, slug: ownPost.slug, title: 'Renamed by admin' }))
      .expect(200);
    expect((renamed.body as PostResponse).title).toBe('Renamed by admin');
  });

  it('updates a post keeping status, visibility and created_at', async () => {
    const created = await createPost(server, authorCookie);
    await server.request
      .patch(`/api/posts/${created.id}/status`)
      .set('Cookie', authorCookie)
      .send({ status: 'published' })
      .expect(200);
    await server.request
      .patch(`/api/posts/${created.id}/visibility`)
      .set('Cookie', authorCookie)
      .send({ visibility: 'public' })
      .expect(200);

    const res = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(
        samplePost({
          id: created.id,
          slug: 'renamed-slug',
          title: 'Renamed',
          content: 'New body',
          contentType: 'html',
          tags: ['one'],
        }),
      )
      .expect(200);
    const updated = res.body as PostResponse;

    expect(updated).toMatchObject({
      id: created.id,
      status: 'published',
      visibility: 'public',
      slug: 'renamed-slug',
      title: 'Renamed',
      content: 'New body',
      content_type: 'html',
      tags: ['one'],
    });
    expect(new Date(updated.created_at).getTime()).toBe(
      new Date(created.created_at).getTime(),
    );
    expect(new Date(updated.updated_at).getTime()).toBeGreaterThanOrEqual(
      new Date(created.updated_at).getTime(),
    );
  });

  it('applies explicit created_at/updated_at on create and update', async () => {
    const body = samplePost({
      created_at: '2009-01-10T16:22:00Z',
      updated_at: '2018-03-03T14:25:03Z',
    });

    const created = (
      await server.request
        .post('/api/posts')
        .set('Cookie', authorCookie)
        .send(body)
        .expect(201)
    ).body as PostResponse;
    expect(created.created_at).toBe('2009-01-10T16:22:00.000Z');
    expect(created.updated_at).toBe('2018-03-03T14:25:03.000Z');

    const updated = (
      await server.request
        .post('/api/posts')
        .set('Cookie', authorCookie)
        .send({
          ...body,
          created_at: '2010-02-02T00:00:00Z',
          updated_at: '2019-04-04T00:00:00Z',
        })
        .expect(200)
    ).body as PostResponse;
    expect(updated.created_at).toBe('2010-02-02T00:00:00.000Z');
    expect(updated.updated_at).toBe('2019-04-04T00:00:00.000Z');
  });

  it('keeps created_at and bumps updated_at when timestamps are omitted on update', async () => {
    const created = await createPost(server, authorCookie, {
      created_at: '2009-01-10T16:22:00Z',
      updated_at: '2018-03-03T14:25:03Z',
    });

    const updated = (
      await server.request
        .post('/api/posts')
        .set('Cookie', authorCookie)
        .send(samplePost({ id: created.id, slug: created.slug, title: created.title }))
        .expect(200)
    ).body as PostResponse;

    expect(updated.created_at).toBe('2009-01-10T16:22:00.000Z');
    expect(new Date(updated.updated_at).getTime()).toBeGreaterThan(
      new Date(created.updated_at).getTime(),
    );
  });

  it('replaces and clears tags on update', async () => {
    const created = await createPost(server, authorCookie, { tags: ['alpha', 'beta', 'alpha'] });
    expect(created.tags).toEqual(['alpha', 'beta']);

    const links = async () =>
      (
        await server.dataSource.query(
          'SELECT tag_name FROM post_tags WHERE post_id = $1 ORDER BY tag_name',
          [created.id],
        )
      ).map((row: { tag_name: string }) => row.tag_name);
    expect(await links()).toEqual(['alpha', 'beta']);

    const cleared = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(samplePost({ id: created.id, slug: created.slug, title: created.title }))
      .expect(200);
    expect((cleared.body as PostResponse).tags).toEqual([]);
    expect(await links()).toEqual([]);

    const replaced = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(
        samplePost({ id: created.id, slug: created.slug, title: created.title, tags: ['gamma'] }),
      )
      .expect(200);
    expect((replaced.body as PostResponse).tags).toEqual(['gamma']);
    expect(await links()).toEqual(['gamma']);
  });

  it('stores attachments and replaces or clears them on update', async () => {
    const attachments = [
      {
        id: 'FILE1234',
        url: 'https://cdn.example.com/a.png',
        label: 'A',
        description: 'Image',
        size: 1024,
        contentType: 'image/png',
      },
      {
        id: 'FILE5678',
        url: 'https://cdn.example.com/b.pdf',
        label: 'B',
      },
    ];

    const created = await createPost(server, authorCookie, { attachments });
    expect(created.attachments).toEqual(attachments);

    const [stored] = await server.dataSource.query(
      'SELECT attachments FROM posts WHERE id = $1',
      [created.id],
    );
    expect(JSON.parse(stored.attachments)[0].contentType).toBe('image/png');

    const cleared = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(samplePost({ id: created.id, slug: created.slug, title: created.title }))
      .expect(200);
    expect((cleared.body as PostResponse).attachments).toEqual([]);

    const [afterClear] = await server.dataSource.query(
      'SELECT attachments FROM posts WHERE id = $1',
      [created.id],
    );
    expect(afterClear.attachments).toBeNull();
  });

  it('returns 409 SLUG_EXISTS for a slug owned by another post', async () => {
    const first = await createPost(server, authorCookie);

    const onCreate = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(samplePost({ slug: first.slug }))
      .expect(409);
    expect((onCreate.body as ApiError).code).toBe('SLUG_EXISTS');

    const second = await createPost(server, authorCookie);
    const onUpdate = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send(samplePost({ id: second.id, slug: first.slug, title: 'Conflict' }))
      .expect(409);
    expect((onUpdate.body as ApiError).code).toBe('SLUG_EXISTS');
  });

  it('forbids updating another author\'s post', async () => {
    const foreign = await createPost(server, authorCookie);

    const res = await server.request
      .post('/api/posts')
      .set('Cookie', otherCookie)
      .send(samplePost({ id: foreign.id, slug: foreign.slug, title: 'Hijacked' }))
      .expect(403);
    expect((res.body as ApiError).code).toBe('FORBIDDEN');
  });

  it('validates required fields, id, slug, contentType, tags and attachments', async () => {
    const empty = await server.request
      .post('/api/posts')
      .set('Cookie', authorCookie)
      .send({})
      .expect(400);
    const emptyError = empty.body as ApiError;
    expect(emptyError.code).toBe('VALIDATION_ERROR');
    expect(emptyError.details?.map((detail) => detail.field).sort()).toEqual([
      'content',
      'contentType',
      'id',
      'slug',
      'title',
    ]);

    const cases: { payload: Record<string, unknown>; field: string }[] = [
      { payload: { id: 'short' }, field: 'id' },
      { payload: { slug: 'Bad Slug' }, field: 'slug' },
      { payload: { contentType: 'pdf' }, field: 'contentType' },
      { payload: { title: '   ' }, field: 'title' },
      { payload: { tags: [''] }, field: 'tags.0' },
      { payload: { tags: ['x'.repeat(51)] }, field: 'tags.0' },
      {
        payload: { attachments: [{ id: 'bad', url: 'https://cdn.example.com/a.png', label: 'A' }] },
        field: 'attachments.0.id',
      },
      {
        payload: {
          attachments: [{ id: 'FILE1234', url: 'not-a-url', label: 'A' }],
        },
        field: 'attachments.0.url',
      },
      { payload: { created_at: 'not-a-date' }, field: 'created_at' },
    ];

    for (const testCase of cases) {
      const res = await server.request
        .post('/api/posts')
        .set('Cookie', authorCookie)
        .send(samplePost(testCase.payload))
        .expect(400);
      const error = res.body as ApiError;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.[0].field).toBe(testCase.field);
    }
  });
});
