import { PostsResponse } from 'api-interfaces';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { provideTaiga, TuiNotificationService, TuiRoot } from '@taiga-ui/core';
import { AuthService } from '@jellyblog/frontend/auth/data-access';
import { Role } from '@jellyblog/frontend/util';
import { User } from '@jellyblog/frontend/util';
import { PostSummary } from '@jellyblog/frontend/posts/data-access';
import { PostsService } from '@jellyblog/frontend/posts/data-access';
import { PostsListPageComponent } from './posts-list-page.component';

const post: PostSummary = {
  id: 'abc123',
  author: 'alice',
  title: 'Hello world',
  slug: 'hello-world',
  status: 'draft',
  visibility: 'private',
  thumbnail_url: null,
  annotation: null,
  tags: ['tag1', 'tag2'],
  created_at: '2026-01-02T00:00:00Z',
  updated_at: '2026-01-02T00:00:00Z',
  content_type: 'md',
};

const response: PostsResponse = {
  content: [post],
  pagination: { page: 1, per_page: 10, total: 1, total_pages: 1, sort_by: 'created_at', sort_dir: 'desc' },
};

function userWith(roles: Role[]): User {
  return {
    id: '1',
    login: 'alice',
    roles,
    full_name: null,
    birth_date: null,
    location: null,
    avatar_url: null,
    about: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

@Component({
  imports: [TuiRoot, PostsListPageComponent],
  template: `
    <tui-root>
      <app-posts-list-page />
    </tui-root>
  `,
})
class Host {}

let getPosts: ReturnType<typeof vi.fn>;
let upsert: ReturnType<typeof vi.fn>;
let openNotification: ReturnType<typeof vi.fn>;

async function setup(roles: Role[]) {
  getPosts = vi.fn(() => of(response));
  upsert = vi.fn(() => of({ id: '65bcb9c239', title: 'Old post' }));
  openNotification = vi.fn(() => of(undefined));

  await TestBed.configureTestingModule({
    imports: [Host],
    providers: [
      provideTaiga(),
      provideRouter([]),
      { provide: PostsService, useValue: { getPosts, upsert } },
      { provide: AuthService, useValue: { currentUser$: of(userWith(roles)) } },
      { provide: TuiNotificationService, useValue: { open: openNotification } },
    ],
  }).compileComponents();

  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  fixture.detectChanges();

  return fixture;
}

describe('PostsListPageComponent', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  it('renders the header with total count and Add post link', async () => {
    const fixture = await setup(['admin']);

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Posts');
    expect(text).toContain('1 total');

    const addLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a[title="Add post"]',
    );
    expect(addLink).toBeTruthy();
    expect(addLink?.getAttribute('href')).toContain('posts/edit');
  });

  it('renders a post row with a title link to the edit page', async () => {
    const fixture = await setup(['admin']);
    const root = fixture.nativeElement as HTMLElement;

    const titleLink = root.querySelector<HTMLAnchorElement>('tbody a[href*="posts/edit"]');
    expect(titleLink).toBeTruthy();
    expect(titleLink?.textContent?.trim()).toBe('Hello world');
    expect(titleLink?.getAttribute('href')).toContain('id=abc123');
  });

  it('renders the status badge with the mapped label', async () => {
    const fixture = await setup(['admin']);
    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[tuibadge]'),
    );
    const statusBadge = badges.find((b) => b.textContent?.trim() === 'Draft');
    expect(statusBadge).toBeTruthy();
  });

  it('renders the visibility badge with icon and mapped label', async () => {
    const fixture = await setup(['admin']);
    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[tuibadge]'),
    );
    // фикстура: visibility 'private' → neutral + lock-keyhole + 'For me'
    const visibilityBadge = badges.find((b) => b.textContent?.trim() === 'For me');
    expect(visibilityBadge).toBeTruthy();
    // TuiWithIcons резолвит иконку в CSS-переменную --t-icon-start
    expect((visibilityBadge as HTMLElement).style.getPropertyValue('--t-icon-start')).toContain(
      'lock-keyhole',
    );
    expect(visibilityBadge?.getAttribute('data-appearance')).toBe('neutral');
  });

  it('renders tags as badges', async () => {
    const fixture = await setup(['admin']);
    const badges = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('[tuibadge]'),
    );
    expect(badges.some((b) => b.textContent?.trim() === 'tag1')).toBe(true);
    expect(badges.some((b) => b.textContent?.trim() === 'tag2')).toBe(true);
  });

  it('shows the Author column for an admin', async () => {
    const fixture = await setup(['admin']);
    const headers = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('thead th'),
    ).map((th) => th.textContent?.trim());

    expect(headers).toContain('Author');
  });

  it('hides the Author column for a non-admin author', async () => {
    const fixture = await setup(['author']);
    const headers = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('thead th'),
    ).map((th) => th.textContent?.trim());

    expect(headers).not.toContain('Author');
  });

  it('renders a burger action button for each row', async () => {
    const fixture = await setup(['admin']);
    const burger = (fixture.nativeElement as HTMLElement).querySelector(
      'tbody button[aria-label="Post actions"]',
    );
    expect(burger).toBeTruthy();
  });

  it('renders the Import from file button', async () => {
    const fixture = await setup(['admin']);
    const importButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.trim() === 'Import from file');

    expect(importButton).toBeTruthy();
  });

  it('opens a json file picker on the Old post format option', async () => {
    const fixture = await setup(['admin']);
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);

    const importButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.trim() === 'Import from file');
    importButton?.click();
    await fixture.whenStable();

    const option = Array.from(document.querySelectorAll<HTMLButtonElement>('button[tuioption]')).find(
      (button) => button.textContent?.trim() === 'Old post format',
    );
    option?.click();
    await fixture.whenStable();

    const input = clickSpy.mock.instances[0] as HTMLInputElement;
    expect(input?.type).toBe('file');
    expect(input?.accept).toContain('application/json');
  });

  it('opens a json file picker on the Current post format option', async () => {
    const fixture = await setup(['admin']);
    const clickSpy = vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => undefined);

    const importButton = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button'),
    ).find((button) => button.textContent?.trim() === 'Import from file');
    importButton?.click();
    await fixture.whenStable();

    const option = Array.from(document.querySelectorAll<HTMLButtonElement>('button[tuioption]')).find(
      (button) => button.textContent?.trim() === 'Current post format',
    );
    option?.click();
    await fixture.whenStable();

    const input = clickSpy.mock.instances[0] as HTMLInputElement;
    expect(input?.type).toBe('file');
    expect(input?.accept).toContain('application/json');
  });

  it('imports posts from a selected file', async () => {
    const fixture = await setup(['admin']);
    const component = fixture.debugElement.query(By.directive(PostsListPageComponent))
      .componentInstance as PostsListPageComponent;
    const file = new File(
      [
        JSON.stringify({
          _id: '5a9aacd661e96365bcb9c239',
          contentType: 'MD',
          title: 'Old post',
          content: 'Body',
          hru: '',
          tags: ['Венеция'],
          createDate: '2009-01-10T16:22:00.000Z',
          updateDate: '2018-03-03T14:25:03.684Z',
        }),
      ],
      'old.json',
      { type: 'application/json' },
    );

    await component['importFromFileOldFormat'](file);

    expect(upsert).toHaveBeenCalledWith({
      request: expect.objectContaining({
        id: '65bcb9c239',
        author: 'alice',
        slug: 'old-65bcb9c239',
        title: 'Old post',
        content: 'Body',
        contentType: 'md',
        tags: ['Венеция'],
        created_at: '2009-01-10T16:22:00.000Z',
        updated_at: '2018-03-03T14:25:03.684Z',
      }),
    });
    // список перезагружается после импорта
    expect(getPosts).toHaveBeenCalledTimes(2);
  });

  it('imports posts of the current format from a selected file', async () => {
    const fixture = await setup(['admin']);
    const component = fixture.debugElement.query(By.directive(PostsListPageComponent))
      .componentInstance as PostsListPageComponent;
    const file = new File(
      [
        JSON.stringify([
          {
            id: '65bcb9c239',
            owner_id: 'owner-1',
            author: 'admin',
            status: 'published',
            visibility: 'public',
            thumbnail_url: null,
            slug: 'three-old-ladies',
            title: 'Current post',
            annotation: 'Brief text',
            content: 'Body',
            content_type: 'md',
            tags: ['Венеция'],
            attachments: [],
            created_at: '2009-01-10T16:22:00.000Z',
            updated_at: '2018-03-03T14:25:03.684Z',
          },
        ]),
      ],
      'current.json',
      { type: 'application/json' },
    );

    await component['importFromFileCurrentFormat'](file);

    expect(upsert).toHaveBeenCalledWith({
      request: expect.objectContaining({
        id: '65bcb9c239',
        author: 'alice',
        slug: 'three-old-ladies',
        title: 'Current post',
        annotation: 'Brief text',
        content: 'Body',
        contentType: 'md',
        tags: ['Венеция'],
        created_at: '2009-01-10T16:22:00.000Z',
        updated_at: '2018-03-03T14:25:03.684Z',
      }),
    });
    expect(upsert.mock.calls[0][0].request).not.toHaveProperty('owner_id');
    expect(getPosts).toHaveBeenCalledTimes(2);
  });

  it('shows an error notification for an invalid file', async () => {
    const fixture = await setup(['admin']);
    const component = fixture.debugElement.query(By.directive(PostsListPageComponent))
      .componentInstance as PostsListPageComponent;
    const file = new File(['not json'], 'old.json', { type: 'application/json' });

    await component['importFromFileOldFormat'](file);

    expect(openNotification).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ appearance: 'negative', label: 'Import failed' }),
    );
    expect(upsert).not.toHaveBeenCalled();
  });
});
