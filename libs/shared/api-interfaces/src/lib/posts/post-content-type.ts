export const PostContentType = ['html', 'md'] as const;
export type PostContentType = (typeof PostContentType)[number];
