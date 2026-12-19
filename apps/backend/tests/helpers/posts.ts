import { randomUUID } from 'node:crypto';
import type {
  CreatePostRequest,
  PostResponse,
  PostStatus,
  PostVisibility,
} from 'api-interfaces';
import type { AuthTestServer } from './test-server';

export interface SeedPostOptions {
  ownerId: string;
  status?: PostStatus;
  visibility?: PostVisibility;
  author?: string | null;
  title?: string;
  slug?: string;
  annotation?: string | null;
  content?: string;
  tags?: string[];
  /** RFC3339; the server time is used when omitted. */
  createdAt?: string;
}

/** 8-10 alphanumeric characters, as the API requires. */
export const postId = (): string => randomUUID().replace(/-/g, '').slice(0, 10);

export const samplePost = (overrides: Partial<CreatePostRequest> = {}): CreatePostRequest => {
  const id = postId();
  return {
    id,
    slug: `post-${id.toLowerCase()}`,
    title: 'Test post',
    content: 'Body',
    contentType: 'md',
    ...overrides,
  };
};

export async function createPost(
  server: AuthTestServer,
  cookie: string,
  overrides: Partial<CreatePostRequest> = {},
): Promise<PostResponse> {
  const res = await server.request
    .post('/api/posts')
    .set('Cookie', cookie)
    .send(samplePost(overrides))
    .expect(201);
  return res.body as PostResponse;
}

/** Inserts a post directly, bypassing the API (handy for list/visibility fixtures). */
export async function seedPost(
  server: AuthTestServer,
  options: SeedPostOptions,
): Promise<string> {
  const id = postId();
  await server.dataSource.query(
    `INSERT INTO posts
       (id, owner_id, author, status, visibility, slug, title, annotation, content, content_type, created_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'md',
             COALESCE($10::timestamptz, now()), COALESCE($10::timestamptz, now()))`,
    [
      id,
      options.ownerId,
      options.author ?? null,
      options.status ?? 'draft',
      options.visibility ?? 'private',
      options.slug ?? `post-${id.toLowerCase()}`,
      options.title ?? `Post ${id}`,
      options.annotation ?? null,
      options.content ?? 'Body',
      options.createdAt ?? null,
    ],
  );
  for (const tag of options.tags ?? []) {
    await server.dataSource.query(
      'INSERT INTO tags (name) VALUES ($1) ON CONFLICT (name) DO NOTHING',
      [tag],
    );
    await server.dataSource.query(
      'INSERT INTO post_tags (post_id, tag_name) VALUES ($1, $2)',
      [id, tag],
    );
  }
  return id;
}

export async function resetPosts(server: AuthTestServer): Promise<void> {
  await server.dataSource.query('TRUNCATE TABLE "posts" CASCADE');
  await server.dataSource.query('TRUNCATE TABLE "tags" CASCADE');
}
