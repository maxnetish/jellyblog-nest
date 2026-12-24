import { DatePipe, NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormField, FormRoot } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { TuiTablePagination, TuiTablePaginationEvent } from '@taiga-ui/addon-table';
import {
  TuiButton, TuiCheckbox,
  TuiDataList,
  TuiDropdown,
  TuiIcon,
  TuiInputDirective,
  TuiLink,
  TuiLoader,
  TuiNotificationService,
  TuiOption,
  TuiScrollbar,
  TuiTextfield,
} from '@taiga-ui/core';
import { TuiBadge, TuiCalendarRange, TuiChevron, TuiFilter, TuiInputDateRange } from '@taiga-ui/kit';
import { TuiElasticContainer, TuiSearch } from '@taiga-ui/layout';
import { AuthService } from '@jellyblog/frontend/auth/data-access';
import { userDisplayName } from '@jellyblog/frontend/util';
import { SortDir, SortDirMap } from '@jellyblog/frontend/util';
import { PostStatus, postStatusMap, postVisibilityMap } from '@jellyblog/frontend/posts/data-access';
import { currentPostsToCreateRequests } from './current-post-format.mapper';
import { oldPostsToCreateRequests } from './old-post-format.mapper';
import {
  applyCriteriaToPostsFilterForm,
  createPostsFilterForm,
  postsFilterFormToCriteria,
} from './posts-list-page-filter.form';
import { PostActionsMenuComponent } from './post-actions-menu/post-actions-menu.component';
import { PostsStore } from './posts.store';
import { FormsModule } from '@angular/forms';
import { CreatePostRequest } from 'api-interfaces';

@Component({
  selector: 'app-posts-list-page',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    RouterLink,
    TuiButton,
    TuiCalendarRange,
    TuiChevron,
    TuiDataList,
    TuiDropdown,
    TuiElasticContainer,
    TuiFilter,
    TuiIcon,
    TuiInputDateRange,
    TuiInputDirective,
    TuiLink,
    TuiLoader,
    TuiOption,
    TuiScrollbar,
    TuiSearch,
    TuiTablePagination,
    TuiTextfield,
    TuiBadge,
    FormRoot,
    FormField,
    PostActionsMenuComponent,
    TuiCheckbox,
    FormsModule,
  ],
  templateUrl: './posts-list-page.component.html',
  styleUrl: './posts-list-page.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [PostsStore],
})
export class PostsListPageComponent {
  protected readonly store = inject(PostsStore);
  protected filterForm = createPostsFilterForm();

  private readonly authService = inject(AuthService);
  private readonly currentUser = toSignal(this.authService.currentUser$, { initialValue: null });
  private readonly notificationService = inject(TuiNotificationService);

  /** Состояние дропдауна кнопки импорта. */
  protected readonly importOpen = signal(false);

  /**
   * Состояние дропдауна кнопки Checked
   */
  protected readonly withCheckedOpen = signal(false);

  /** Колонка author показывается только админу. */
  protected readonly isAdmin = computed(() => !!this.currentUser()?.roles?.includes('admin'));

  protected readonly pageSizeOptions = [10, 20, 50] as const;

  /** Опции статуса для tui-filter; подписи берутся из postStatusMap через content-шаблон. */
  protected readonly statusOptions = Object.keys(postStatusMap) as PostStatus[];

  protected readonly postStatusMap = postStatusMap;

  protected readonly postVisibilityMap = postVisibilityMap;

  /** Подпись статуса для опций tui-filter (item приходит как any из шаблона). */
  protected statusLabel(status: PostStatus): string {
    return postStatusMap[status].label;
  }

  protected readonly SortDirMap = SortDirMap;

  constructor() {
    // initial form fill
    applyCriteriaToPostsFilterForm({
      form: this.filterForm,
      criteria: this.store.criteria(),
    });

    // wire up filter form: signalMethod подписывается на computed-критерии,
    // поэтому начальная загрузка и каждый дебаунс-чейндж формы идут через commitCriteria
    this.store.commitCriteria(postsFilterFormToCriteria({ form: this.filterForm }));
  }

  protected onPagination({ page, size }: TuiTablePaginationEvent): void {
    if (size !== this.store.pageSize()) {
      // Changing page size resets the page number to the initial value
      this.store.setPageSize(size);
    } else if (page !== this.store.pageNumber()) {
      this.store.setPageNumber(page);
    }
  }

  protected identitySortOrder(val: SortDir) {
    return val;
  }

  /** Пункт «Old post format»: закрывает меню и открывает диалог выбора файла. */
  protected onImportOldFormat(): void {
    this.importOpen.set(false);
    this.openJsonFileDialog((file) => this.importFromFileOldFormat(file));
  }

  /** Пункт «Current post format»: файл — публикация в формате ответа GET /posts/:id. */
  protected onImportCurrentFormat(): void {
    this.importOpen.set(false);
    this.openJsonFileDialog((file) => this.importFromFileCurrentFormat(file));
  }

  protected onDownloadChecked() {
    this.withCheckedOpen.set(false);
    this.store.downloadCheckedPosts();
  }

  /**
   * Инпут создаётся на каждый клик: не нужен ни template ref, ни сброс value,
   * и повторный выбор того же файла срабатывает.
   */
  private openJsonFileDialog(onFile: (file: File) => void): void {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'application/json,.json';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) {
        void onFile(file);
      }
    });
    input.click();
  }

  private importFromFileOldFormat(file: File): Promise<void> {
    return this.importFile(file, (json) => oldPostsToCreateRequests(json, userDisplayName(this.currentUser())));
  }

  private importFromFileCurrentFormat(file: File): Promise<void> {
    return this.importFile(file, (json) => currentPostsToCreateRequests(json, userDisplayName(this.currentUser())));
  }

  private async importFile(
    file: File,
    toRequests: (json: unknown) => CreatePostRequest[],
  ): Promise<void> {
    try {
      const json: unknown = JSON.parse(await file.text());
      this.store.importPosts(toRequests(json));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to read file';
      this.notificationService
        .open(message, { appearance: 'negative', label: 'Import failed' })
        .subscribe();
    }
  }
}