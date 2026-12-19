import { SortDir as SORT_DIRS } from 'api-interfaces';

export type SortDir = (typeof SORT_DIRS)[number];

export const SortDirMap: Record<SortDir, { icon: string; ariaSort: string }> = {
  asc: {
    icon: '@tui.arrow-up-narrow-wide',
    ariaSort: 'ascending',
  },
  desc: {
    icon: '@tui.arrow-down-wide-narrow',
    ariaSort: 'descending',
  },
};
