# Frontend Conventions (Angular 22)

You write functional, maintainable, performant, concise, clean, pragmatic and accessible code following Angular and TypeScript best practices.

## TypeScript Best Practices

- Use strict type checking
- Prefer type inference when the type is obvious
- Avoid the `any` type; use `unknown` when type is uncertain

### Readability Over Cleverness

- Do NOT extract single-use logic into a named helper — keep small transformations inline (e.g., in `map`). Extracting scatters the logic and breaks execution-order-matches-line-order.
- Pick syntax by readability: when a branch needs a multi-line body, use an inline arrow with `if`/`return`, not a ternary — and not a new function to avoid the ternary.
- When an invariant makes a case impossible, prefer `throw` as a type assertion over a defensive branch: a visible failure means a real bug elsewhere.

## Angular 22 Changes

- **OnPush is the default** change detection strategy. Components that rely on the old default have `changeDetection: ChangeDetectionStrategy.Eager` set explicitly.
- **Route params inherit from all parent routes** (`paramsInheritanceStrategy: 'always'`). Check components using `ActivatedRoute` — params that were `undefined` before may now have values.
- **Standalone components**: Angular 22 still supports NgModules (like `AppModule`), but for test compatibility and modern patterns, prefer standalone components. If a component is standalone, import it in `imports`, not `declarations`.
- **Vitest builder**: Angular 22's `@angular/build:unit-test` compiles templates in isolation. Custom elements (Taiga UI, RouterOutlet, etc.) must be resolvable from the component's `imports` array, not from a parent NgModule.

## Angular Best Practices

- Always use standalone components over NgModules
- Must NOT set `standalone: true` inside Angular decorators. It's the default in Angular v21+.
- Use signals for state management
- Implement lazy loading for feature routes
- Do NOT use the `@HostBinding` and `@HostListener` decorators. Put host bindings inside the `host` object of the `@Component` or `@Directive` decorator instead
- Use `NgOptimizedImage` for all static images.
  - `NgOptimizedImage` does not work for inline base64 images.

## Accessibility Requirements

- It MUST pass all AXE checks.
- It MUST follow all WCAG AA minimums, including focus management, color contrast, and ARIA attributes.

### Components

- Keep components small and focused on a single responsibility
- Use `input()` and `output()` functions instead of decorators
- Use `computed()` for derived state
- Set `changeDetection: ChangeDetectionStrategy.OnPush` in `@Component` decorator
- Prefer inline templates for small components
- Prefer Reactive forms instead of Template-driven ones
- Do NOT use `ngClass`, use `class` bindings instead
- Do NOT use `ngStyle`, use `style` bindings instead
- When using external templates/styles, use paths relative to the component TS file.

## State Management

- Use signals for local component state
- Use `computed()` for derived state
- Keep state transformations pure and predictable
- Do NOT use `mutate` on signals, use `update` or `set` instead

## Templates

- Keep templates simple and avoid complex logic
- Use native control flow (`@if`, `@for`, `@switch`) instead of `*ngIf`, `*ngFor`, `*ngSwitch`
- Use the async pipe to handle observables
- Do not assume globals like (`new Date()`) are available.

## Services

- Design services around a single responsibility
- Use the `providedIn: 'root'` option for singleton services
- Use the `inject()` function instead of constructor injection

## SSR & Hydration

- SSR is enabled via `@angular/ssr`
- Hydration is automatic in Angular 17+ with SSR mode
- Use `TransferState` to pass server data to client and avoid duplicate HTTP requests
- Never access `window`/`document` directly in constructors or sync code — use `afterNextRender` or check `PLATFORM_ID` with `isPlatformBrowser`
- For HTTP in SSR context, use `provideHttpClient(withFetch())` for consistent fetch-based requests

## Backend Integration

- Backend API base URL and proxy are configured via environment files:
  - `src/environments/environment.ts` (dev): `apiUrl: '/api'`, `backendProxy: 'http://localhost:3000'`
  - `src/environments/environment.prod.ts` (prod): `apiUrl: '/api'`
- All API calls go through dedicated services encapsulating API logic
- Handle HTTP errors centrally (e.g., via interceptor)
- In development, Express server proxies `/api/*` to `environment.backendProxy` (default: `http://localhost:3000`)
- In production, nginx handles `/api/*` routing before requests reach Express