# Authentication

**Important**: Backend uses HTTP-only cookies for both `access_token` and `refresh_token`. No manual `Authorization: Bearer` header management is needed — cookies are sent automatically by the browser.

## Auth Flow

1. **Login**: `POST /api/auth/login` with `{ "login": "...", "password": "..." }`
   - Response: `{ "user": { "id", "login", "roles" } }`
   - `access_token` and `refresh_token` are set in HTTP-only cookies by the backend
   - No client-side token storage

2. **Protected Requests**: Cookies are sent automatically. No manual headers needed.

3. **Token Refresh**: Automatic transparent refresh by backend.
   - If `access_token` is invalid, backend uses `refresh_token` to generate new tokens.
   - New cookies are set in the response (token rotation).
   - Manual `POST /api/auth/refresh` available but rarely needed.

4. **Logout**: `POST /api/auth/logout` (cookies sent automatically)
   - Backend clears both cookies
   - No client-side cleanup needed

5. **Get Current User**: `GET /api/auth/user` (cookie sent automatically)
   - Response: `{ "user": {...} }` or `{ "user": null }`

## SSR (Server-Side Rendering)

- Express proxy **must forward** `Cookie` header from browser request to backend (`proxyReq.setHeader('Cookie', req.headers.cookie)`)
- Backend rotates tokens transparently on both success (`OptionalAuthGuard` refreshes and returns 200) and failure (`AuthGuard` returns 401), so `ssrSyncCookiesInterceptor` collects `Set-Cookie` headers from every response and appends them to the SSR response via `RESPONSE_INIT`
- No Express-side patching is needed: `@angular/ssr` writes the `RESPONSE_INIT` headers (including all `Set-Cookie` values) to the final response
- `RESPONSE_INIT` is `null` in the browser, during prerender and for `RenderMode.Client`, so the interceptor is a no-op there
- Rotated cookies go to the browser only: **one API request per SSR render**. A second request in the same render would use the old cookies (the previous refresh token is already revoked). If a page needs several calls, chain them sequentially or add a per-request cookie store — see `docs/decision/SSR-COOKIES.md`

## Auth Service Pattern

- `AuthApiService` with methods: `login`, `logout`, `getCurrentUser`
- `ssrSyncCookiesInterceptor` — forwards backend `Set-Cookie` headers to the browser response during SSR
- Backend `TransparentRefreshMiddleware` handles all token validation and refresh transparently

## Error Handling

| Status | Meaning | UI Action |
|--------|---------|-----------|
| 401 | Both tokens invalid, session expired | Backend refreshes automatically; if seen by UI, show login |
| 403 | Forbidden | Show "Access denied" message |
| 500 | Server error | Show generic error message |