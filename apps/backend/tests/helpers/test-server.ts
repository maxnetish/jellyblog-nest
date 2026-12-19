import { type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app/app.module';
import { InvalidJsonFilter } from '../../src/common/invalid-json.filter';
import { AuthService } from '../../src/modules/auth/auth.service';
import { UsersService } from '../../src/modules/users/users.service';

export const TEST_USER_LOGIN = 'testuser';
export const TEST_USER_PASSWORD = 'TestPass1!';
export const TEST_ADMIN_LOGIN = 'testadmin';
export const TEST_ADMIN_PASSWORD = 'TestAdmin1!';

// Precomputed bcrypt hashes of the two passwords above, so tests don't pay
// for bcrypt on every seed.
const USER_HASH = '$2b$10$gZqg2s9aZw9NpUYhWSIgs.bcec2H5z8CxtlYJKXlTIE7Y6W//iH/2';
const ADMIN_HASH = '$2b$10$di3smOpyuy5gUkqfFf9epuZwRoGWYB2vEdS.4bxej94X7dCdHACB2';

export interface ApiError {
  error: string;
  code: string;
  details?: { field: string; message: string }[];
}

export interface AuthTestServer {
  app: INestApplication;
  request: request.SuperTest<request.Test>;
  dataSource: DataSource;
  users: UsersService;
  /** Logs in via the API and returns the raw `Cookie` header value. */
  loginAs(login: string, password: string): Promise<string>;
  /** Creates an invitation token through the service (like Go's session.CreateInvite). */
  createInviteToken(creatorLogin: string): Promise<string>;
  close(): Promise<void>;
}

/**
 * Boots the real Nest app against the test database (jellyblogdb_test, see
 * global-setup.ts). The Go equivalent is testutil.NewAuthTestServer: a real
 * HTTP pipeline with no mocks, so SQL, cookies and status codes are covered.
 */
export async function createAuthTestServer(): Promise<AuthTestServer> {
  // Admin bootstrap must not create extra users; tests seed via UsersService.
  process.env.ADMIN_LOGIN = '';
  process.env.ADMIN_PASSWORD = '';

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = moduleRef.createNestApplication();
  app.setGlobalPrefix('api');
  app.useGlobalFilters(new InvalidJsonFilter());
  await app.init();

  const httpServer = app.getHttpServer();
  const users = app.get(UsersService);

  return {
    app,
    request: request(httpServer),
    dataSource: app.get(DataSource),
    users,
    async loginAs(login: string, password: string): Promise<string> {
      const res = await request(httpServer)
        .post('/api/auth/login')
        .send({ login, password })
        .expect(200);
      return cookieHeader(res.headers['set-cookie']);
    },
    async createInviteToken(creatorLogin: string): Promise<string> {
      const creator = await users.findByLogin(creatorLogin);
      if (!creator) throw new Error(`creator ${creatorLogin} not seeded`);
      const { token } = await app.get(AuthService).createInviteToken(creator.id);
      return token;
    },
    close: () => app.close(),
  };
}

/** Clears user data between tests; roles (seeded by migration) stay intact. */
export async function resetUsers(server: AuthTestServer): Promise<void> {
  await server.dataSource.query('TRUNCATE TABLE "users" CASCADE');
}

/** findByLogin that fails the test instead of returning null. */
export async function requireUser(server: AuthTestServer, login: string) {
  const user = await server.users.findByLogin(login);
  if (!user) throw new Error(`user ${login} not found`);
  return user;
}

export async function seedUser(
  server: AuthTestServer,
  login = TEST_USER_LOGIN,
  roles: string[] = [],
): Promise<void> {
  await server.users.create(login, USER_HASH, roles);
}

export async function seedAdmin(server: AuthTestServer): Promise<void> {
  await server.users.create(TEST_ADMIN_LOGIN, ADMIN_HASH, ['admin']);
}

export function cookieHeader(setCookie: string | string[] | undefined): string {
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
  return cookies.map((c) => c.split(';')[0]).join('; ');
}

export function cookieValue(setCookie: string | string[] | undefined, name: string): string {
  const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
  const found = cookies.find((c) => c.startsWith(`${name}=`));
  if (!found) throw new Error(`cookie ${name} not found in ${JSON.stringify(cookies)}`);
  return found.split(';')[0].slice(name.length + 1);
}