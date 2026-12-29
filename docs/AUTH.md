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
- Backend handles token refresh transparently — `ssrSyncCookiesInterceptor` only captures `Set-Cookie` headers on 401 and forwards them via `REQUEST_CONTEXT` to Express
- Captured `Set-Cookie` headers are accumulated in `REQUEST_CONTEXT` and forwarded to the browser response by Express

## Auth Service Pattern

- `AuthApiService` with methods: `login`, `logout`, `getCurrentUser`
- `ssrSyncCookiesInterceptor` — captures `Set-Cookie` headers on 401 in SSR and forwards to browser
- Backend `TransparentRefreshMiddleware` handles all token validation and refresh transparently

## Error Handling

| Status | Meaning | UI Action |
|--------|---------|-----------|
| 401 | Both tokens invalid, session expired | Backend refreshes automatically; if seen by UI, show login |
| 403 | Forbidden | Show "Access denied" message |
| 500 | Server error | Show generic error message |