import type { PostStatus, PostVisibility } from 'api-interfaces';

export type { PostResponse, PostStatus, PostVisibility } from 'api-interfaces';

/** Внешний вид и подпись бейджа статуса в форме редактирования. */
export const postStatusMap: Record<PostStatus, { badgeAppearance: string; label: string }> = {
  draft: { badgeAppearance: 'info', label: 'Draft' },
  published: { badgeAppearance: 'primary', label: 'Published' },
};

/** Внешний вид, иконка и подпись бейджа видимости в форме редактирования. */
export const postVisibilityMap: Record<
  PostVisibility,
  { badgeAppearance: string; iconStart: string; label: string }
> = {
  public: { badgeAppearance: 'primary', iconStart: '@tui.globe', label: 'For all' },
  registered: {
    badgeAppearance: 'positive',
    iconStart: '@tui.user-group',
    label: 'For registered users',
  },
  private: { badgeAppearance: 'neutral', iconStart: '@tui.lock-keyhole', label: 'For me' },
};
