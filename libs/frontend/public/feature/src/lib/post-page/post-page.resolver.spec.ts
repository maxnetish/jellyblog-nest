import { TestBed } from '@angular/core/testing';
import { type ActivatedRouteSnapshot, convertToParamMap } from '@angular/router';
import type { PostResponse } from 'api-interfaces';
import { type Observable, firstValueFrom, of } from 'rxjs';
import { PublicPostsService } from '../public-posts.service';
import { postPageResolver } from './post-page.resolver';

const response: PostResponse = {
  id: '1',
  owner_id: 'owner',
  author: 'alice',
  status: 'published',
  visibility: 'public',
  thumbnail_url: null,
  slug: 'hello-world',
  title: 'Hello world',
  annotation: null,
  content: 'Body',
  content_type: 'md',
  tags: ['go'],
  attachments: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

describe('postPageResolver', () => {
  let getPublicPost: ReturnType<typeof vi.fn>;

  function setup(): void {
    getPublicPost = vi.fn(() => of(response));

    TestBed.configureTestingModule({
      providers: [{ provide: PublicPostsService, useValue: { getPublicPost } }],
    });
  }

  function resolve(slug: string | null): Observable<PostResponse> {
    return TestBed.runInInjectionContext(() =>
      postPageResolver({
        paramMap: convertToParamMap(slug ? { slug } : {}),
      } as ActivatedRouteSnapshot),
    ) as Observable<PostResponse>;
  }

  it('requests the post by slug', async () => {
    setup();

    const post = await firstValueFrom(resolve('hello-world'));

    expect(post).toEqual(response);
    expect(getPublicPost).toHaveBeenCalledWith({ slug: 'hello-world' });
  });

  it('throws when the route has no slug', () => {
    setup();

    expect(() => resolve(null)).toThrow('Missing slug');
  });
});
