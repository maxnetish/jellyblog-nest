# SSR Cookies and Token Rotation

> Status: accepted 29.12.2026. Applies to server-side rendering of the Angular frontend
> (`apps/frontend`).

## Context

The frontend is rendered on the Node server (`apps/frontend/src/server.ts`), and the
`HttpClient` there does not inherit browser cookies: an interceptor copies the incoming
`Cookie` header into every SSR API call.

The backend rotates auth tokens transparently and **revokes the previous refresh token**
(`AuthService.fullRefresh` deletes it). Rotation happens on both outcomes:

- `OptionalAuthGuard` — refreshes and answers **200** with new cookies (public pages);
- `AuthGuard` — refreshes, sets new cookies and answers **401** (guarded endpoints).

The SSR response must therefore carry the new `Set-Cookie` headers, otherwise the browser
keeps a refresh token that no longer exists and the session is lost.

The first implementation forwarded cookies through a custom `REQUEST_CONTEXT` object and
a monkey-patched `res.setHeader` in `server.ts`. It only captured 401 responses (missing
the common 200 case) and was fragile.

## Decisions

1. **Cookies are forwarded via `RESPONSE_INIT`.** `ssrSyncCookiesInterceptor` appends
   every backend `Set-Cookie` (from both `HttpResponse` and `HttpErrorResponse`) to
   `RESPONSE_INIT.headers`; `@angular/ssr` writes them to the final response itself, so
   `server.ts` needs no response patching. Angular provides `RESPONSE_INIT` per request
   and the value is mutable by design.
2. **No cookie jar: one API request per SSR render.** SSR does not keep rotated cookies
   for reuse. After rotation the old refresh token is revoked, so a second request in the
   same render would go out with stale cookies and be treated as anonymous (or get 401).
   This is acceptable because each SSR page currently performs exactly one API call
   (`/posts` → `GET /api/public/posts`, `/post/:slug` → `GET /api/public/posts/by-slug/:slug`),
   and the guard resolves the user inside that very response.
3. **The browser is responsible for the current user in SSR.** `AuthService.loadCurrentUser`
   runs only under `isPlatformBrowser`, so `/api/auth/user` is never requested on the
   server and the render does not depend on per-request auth state.
4. **If a page ever needs several SSR API calls**, do not fire them in parallel:
   - either chain them sequentially so later calls reuse the rotated cookies
     (`concatMap`/`switchMap` after the first response), or
   - introduce a per-request cookie store that `ssrSyncCookiesInterceptor` updates and
     `ssrCookieInterceptor` reads (`providedIn: 'root'` is per-request in Angular SSR).

## Consequences

- `RESPONSE_INIT` is `null` in the browser, during prerender and for `RenderMode.Client`
  (`/admin`, `/login`), so the interceptor is a no-op there.
- Multiple `Set-Cookie` values survive the trip (Angular writes them via
  `headers.getSetCookie()`), including the redirect response path.
- The single-request invariant is a review checklist item: adding a second SSR fetch
  without sequencing silently degrades the page to an anonymous render.
- SSR-side rotation is only visible to the browser through the HTML response; a session
  in another tab still holds the old (revoked) refresh token. This is a product-level
  limitation of rotating tokens, not an SSR bug.

## See also

- `docs/AUTH.md` — SSR section
- `apps/frontend/src/ssr-utils/ssr-sync-cookies-interceptor.ts`
- `apps/frontend/src/ssr-utils/ssr-cookie.interceptor.ts`
