<!-- nx configuration start-->
<!-- nx configuration end-->

# Jellyblog — Agent Guide

Monorepo (Nx 24): Angular 22 frontend + NestJS 12 backend + PostgreSQL 17. Module monolith structure.

## Hard Constraints

1. **No Dead or Ritual Code:** Empty loops, unused variables, redundant wrappers, and boilerplate "for solidity" are strictly forbidden.
2. **Minimalism (KISS / YAGNI):** If a task can be solved in 5 lines, do not write 20. Do not create premature abstractions.
3. **Strict Scope:** Modify only the files and code blocks directly required by the task. Do not touch unrelated logic.
4. **UI & Layout Protection:** Do NOT alter CSS, classes, margins, or element positioning unless explicitly instructed to fix styles.
5. **Passing Tests Are Not an Excuse:** Green tests do not justify bloated code or broken UI layouts.

## Pre-Response Self-Review

1. Review your generated diff line by line.
2. Remove every line that does not directly contribute to the required behavior.
3. Verify that adjacent components and UI layouts remain untouched.

## Node.js

- **Required version: v22** (Angular 22 dropped Node 20 support)
- Use **nvm** to manage Node.js versions: `nvm use 22`
- **DO NOT install Node.js globally** or upgrade system Node — use nvm only
- Example: `export NVM_DIR="$HOME/.nvm" && [ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh" && nvm use 22`

## Version Control

- **DO NOT commit automatically.** Only commit when explicitly requested by the user.
- Wait for a clear command like "make a commit" or "commit" before committing.

## Database & Migrations

- PostgreSQL 17 + TypeORM; DB code lives in `libs/database` (entities, migrations, data-source)
- **All DB schema conventions and the migration workflow are defined in `docs/decision/MIGRATION.md` — read it before touching any entity, migration, or schema-affecting code**
- Never enable `synchronize`/AutoMigrate; migrations run only via `npm run db:migrate` (separate step, never on server start)
- After `db:migrate:generate`: review the SQL, then register the migration class in the `migrations` array in `libs/database/src/data-source.ts`

## Detailed Guides (read when relevant)

- **Working with Nx** (running tasks, generators, nx_docs, workspace quirks): `docs/NX.md`
- **Frontend** (Angular 22 conventions, TypeScript, templates, signals, SSR, backend integration): `docs/FRONTEND.md`
- **Authentication** (cookie-based auth flow, SSR cookie forwarding, error handling): `docs/AUTH.md`
- **Testing** (Vitest setup, Taiga UI polyfills, mocking HTTP): `docs/TESTING.md`
- **DB migrations** (schema conventions, migration workflow): `docs/decision/MIGRATION.md`