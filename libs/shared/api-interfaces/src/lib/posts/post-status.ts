export const PostStatus = ['draft', 'published'] as const;
export type PostStatus = (typeof PostStatus)[number];
