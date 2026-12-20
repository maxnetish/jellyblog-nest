import { PLATFORM_ID, TransferState, makeStateKey } from '@angular/core';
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

const stateKey = (slug: string) => makeStateKey<PostResponse>(`public-posts:${slug}`);

describe('postPageResolver', () => {
  let getPublicPost: ReturnType<typeof vi.fn>;

  function setup(platform: 'browser' | 'server' = 'browser'): TransferState {
    getPublicPost = vi.fn(() => of(response));

    TestBed.configureTestingModule({
      providers: [
        { provide: PublicPostsService, useValue: { getPublicPost } },
        { provide: PLATFORM_ID, useValue: platform },
      ],
    });

    return TestBed.inject(TransferState);
  }

  function resolve(slug: string | null): Observable<PostResponse> {
    return TestBed.runInInjectionContext(() =>
      postPageResolver({
        paramMap: convertToParamMap(slug ? { slug } : {}),
      } as ActivatedRouteSnapshot),
    ) as Observable<PostResponse>;
  }

  it('requests the post by slug in the browser and does not touch the transfer state', async () => {
    const transferState = setup();

    const post = await firstValueFrom(resolve('hello-world'));

    expect(post).toEqual(response);
    expect(getPublicPost).toHaveBeenCalledWith({ slug: 'hello-world' });
    expect(transferState.hasKey(stateKey('hello-world'))).toBe(false);
  });

  it('puts the post into the transfer state during server-side rendering', async () => {
    const transferState = setup('server');

    await firstValueFrom(resolve('hello-world'));

    expect(transferState.get(stateKey('hello-world'), null)).toEqual(response);
  });

  it('serves the transfer state once, then requests fresh data', async () => {
    const transferState = setup();
    transferState.set(stateKey('hello-world'), response);

    expect(await firstValueFrom(resolve('hello-world'))).toEqual(response);
    expect(getPublicPost).not.toHaveBeenCalled();
    expect(transferState.hasKey(stateKey('hello-world'))).toBe(false);

    await firstValueFrom(resolve('hello-world'));
    expect(getPublicPost).toHaveBeenCalledWith({ slug: 'hello-world' });
  });

  it('throws when the route has no slug', () => {
    setup();

    expect(() => resolve(null)).toThrow('Missing slug');
  });
});
