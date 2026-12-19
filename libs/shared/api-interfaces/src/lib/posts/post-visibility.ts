export const PostVisibility = ['public', 'registered', 'private'] as const;
export type PostVisibility = (typeof PostVisibility)[number];
