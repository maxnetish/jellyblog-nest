# Jellyblog

A blog platform monorepo.

## Stack

- **Monorepo**: [Nx](https://nx.dev) 24 (npm workspaces, Node.js 22)
- **Frontend**: [Angular](https://angular.dev) 22 — Zoneless, standalone components, signals, SSR (`@angular/ssr`)
- **Backend**: [NestJS](https://nestjs.com) 12 (Express)
- **Database**: PostgreSQL 17 (docker compose) + [TypeORM](https://typeorm.io) 1.x, schema changes via migrations only
- **Validation / API contract**: [Zod](https://zod.dev) 4 — shared schemas in `libs/shared/api-interfaces`, used for server-side validation, Angular forms, and OpenAPI generation
- **API docs**: Swagger UI (`@nestjs/swagger`) at `/swagger`
- **Testing**: Vitest for unit tests (frontend via `@angular/build:unit-test`, backend), Playwright for frontend e2e, Jest for backend e2e
- **Tooling**: ESLint (flat config, Nx module boundaries), docker compose for local Postgres + pgAdmin

`npm run dev-debug`: starts in debug mode, connect debug console: chrome://inspect; nestJS on port 9229; angular ssr on port 9230 (with pause!)
