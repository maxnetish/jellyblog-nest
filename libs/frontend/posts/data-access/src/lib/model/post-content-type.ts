import { PostContentType } from 'api-interfaces';

export type { PostContentType };

export const POST_CONTENT_TYPES = PostContentType;

/** Отображаемое название формата тела публикации в UI. */
export const POST_CONTENT_TYPE_LABELS: Record<PostContentType, string> = {
  md: 'Markdown',
  html: 'HTML',
};
