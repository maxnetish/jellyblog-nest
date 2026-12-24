import {
  CreatePostRequest,
  createPostRequestSchema,
  PostResponse,
  postResponseSchema,
} from 'api-interfaces';
import { z } from 'zod';

/**
 * Преобразует JSON текущего формата (один пост или массив, как в выгрузке
 * «Checked → Download») в запросы на создание.
 * Бросает исключение, если структура файла не соответствует формату.
 *
 * @param json — распарсенный JSON файла
 * @param author — подпись автора (текущий пользователь)
 */
export function currentPostsToCreateRequests(json: unknown, author: string): CreatePostRequest[] {
  return (Array.isArray(json) ? json : [json]).map((item) => {
    const parsed = postResponseSchema.safeParse(item);
    if (!parsed.success) {
      throw new Error(`Unsupported file format. ${z.prettifyError(parsed.error)}`);
    }
    return toCreateRequest(parsed.data, author);
  });
}

/** owner_id, status и visibility через upsert не меняются — в запрос не попадают. */
function toCreateRequest(post: PostResponse, author: string): CreatePostRequest {
  const parsed = createPostRequestSchema.safeParse({
    id: post.id,
    author,
    thumbnailUrl: post.thumbnail_url,
    slug: post.slug,
    title: post.title,
    annotation: post.annotation,
    content: post.content,
    contentType: post.content_type,
    tags: post.tags,
    attachments: post.attachments,
    created_at: post.created_at,
    updated_at: post.updated_at,
  });

  if (!parsed.success) {
    throw new Error(`Unsupported post ${post.id}. ${z.prettifyError(parsed.error)}`);
  }

  return parsed.data;
}
