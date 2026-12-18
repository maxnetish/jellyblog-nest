# Testing

## Frontend (Angular)

### Test Setup & Polyfills

- Test setup file: `src/test-setup.ts` — contains polyfills required by Taiga UI
- Polyfills included:
  - `window.matchMedia` mock — Taiga UI uses for responsive design
  - `window.IntersectionObserver` mock — used by infinite scrolls, dropdowns, etc.
  - `window.ResizeObserver` mock — used by Taiga UI for menu size calculations
- This file is automatically loaded in `angular.json` under `test.options.setupFiles`
- If adding tests that use Taiga UI components, ensure `test-setup.ts` is configured in angular.json

## Running Tests

- `npm test` runs all specs via Vitest
- Tests that use services making HTTP calls (e.g. `S3ConfigService`) must mock those services via `TestBed.configureTestingModule({ providers: [{ provide: ServiceClass, useValue: { method: () => of(mockData) } }] })` to avoid real HTTP requests
- "Unhandled Errors" for `HttpErrorResponse: 0 Unknown Error` are expected when backend is not running — fix by mocking the service that initiates the request

## Backend (NestJS)

Backend tests are integration tests (Vitest + supertest): the real Nest app runs
against a real PostgreSQL database — no mocks, so SQL, cookies and HTTP codes
are covered (the Go backend's `auth/testutil` approach).

- Test database: `jellyblogdb_test`. `apps/backend/tests/global-setup.ts`
  creates it (if missing), applies all migrations and truncates user data.
  Requires a running `docker compose up -d postgres`.
- `vitest.config.mts` forces `POSTGRES_DB=jellyblogdb_test` and a test
  `JWT_SECRET` via `test.env`, so tests never touch the dev database.
- `fileParallelism: false` — spec files share one database and must run sequentially.
- Shared helpers live in `apps/backend/tests/helpers/test-server.ts`
  (`createAuthTestServer`, `seedUser`/`seedAdmin`, `loginAs`, `resetUsers`).
- Run: `npx nx test backend` (or `npm test` for everything).