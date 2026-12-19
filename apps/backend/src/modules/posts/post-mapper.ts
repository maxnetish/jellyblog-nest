import type { Post } from '@jellyblog/database';
import type { Attachment, PostResponse, PostSummaryResponse } from 'api-interfaces';

const parseAttachments = (value: string | null): Attachment[] => {
  if (!value) {
    return [];
  }
  return JSON.parse(value) as Attachment[];
};

export const toPostResponse = (post: Post, tags: string[]): PostResponse => ({
  id: post.id,
  owner_id: post.ownerId,
  author: post.author,
  status: post.status as PostResponse['status'],
  visibility: post.visibility as PostResponse['visibility'],
  thumbnail_url: post.thumbnailUrl,
  slug: post.slug,
  title: post.title,
  annotation: post.annotation,
  content: post.content,
  content_type: post.contentType as PostResponse['content_type'],
  tags,
  attachments: parseAttachments(post.attachments),
  created_at: post.createdAt.toISOString(),
  updated_at: post.updatedAt.toISOString(),
});

export const toPostSummaryResponse = (post: Post, tags: string[]): PostSummaryResponse => ({
  id: post.id,
  author: post.author,
  thumbnail_url: post.thumbnailUrl,
  slug: post.slug,
  title: post.title,
  annotation: post.annotation,
  status: post.status as PostSummaryResponse['status'],
  visibility: post.visibility as PostSummaryResponse['visibility'],
  content_type: post.contentType as PostSummaryResponse['content_type'],
  tags,
  created_at: post.createdAt.toISOString(),
  updated_at: post.updatedAt.toISOString(),
});
