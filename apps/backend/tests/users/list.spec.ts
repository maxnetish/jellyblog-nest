import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ApiError,
  type AuthTestServer,
  TEST_ADMIN_LOGIN,
  TEST_ADMIN_PASSWORD,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  resetUsers,
  seedAdmin,
  seedUser,
} from '../helpers/test-server';

interface UserItem {
  id: string;
  login: string;
  roles: string[];
  created_at: string;
}

interface UsersListBody {
  content: UserItem[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
    sort_by: string;
    sort_dir: string;
  };
}

describe('GET /api/users', () => {
  let server: AuthTestServer;
  let adminCookie: string;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  beforeEach(async () => {
    await resetUsers(server);
    await seedUser(server);
    await seedAdmin(server);
    adminCookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
  });

  const list = (query = '') =>
    server.request.get(`/api/users${query}`).set('Cookie', adminCookie);

  it('without auth → 401 NOT_AUTHENTICATED', async () => {
    const res = await server.request.get('/api/users').expect(401);
    expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
  });

  it('non-admin → 403 FORBIDDEN', async () => {
    const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);
    const res = await server.request.get('/api/users').set('Cookie', cookie).expect(403);
    expect((res.body as ApiError).code).toBe('FORBIDDEN');
  });

  it('admin → 200 with all users, defaults and no password fields', async () => {
    const res = await list().expect(200);
    const body = res.body as UsersListBody;

    expect(body.content.map((u) => u.login)).toEqual([TEST_ADMIN_LOGIN, TEST_USER_LOGIN]);
    expect(body.pagination).toEqual({
      page: 1,
      per_page: 10,
      total: 2,
      total_pages: 1,
      sort_by: 'login',
      sort_dir: 'asc',
    });
    expect(Object.keys(body.content[0])).not.toContain('password_hash');
    expect(Object.keys(body.content[0])).not.toContain('passwordHash');
  });

  it('search is partial and case-insensitive', async () => {
    const body = (await list('?search=TESTUSER').expect(200)).body as UsersListBody;
    expect(body.content.map((u) => u.login)).toEqual([TEST_USER_LOGIN]);
  });

  it('roles filter is repeatable and matches any listed role', async () => {
    // An admin satisfies both filters (OR semantics)
    const onlyAdmin = (await list('?roles=admin').expect(200)).body as UsersListBody;
    expect(onlyAdmin.content.map((u) => u.login)).toEqual([TEST_ADMIN_LOGIN]);

    const bothRoles = (await list('?roles=admin&roles=reader').expect(200)).body as UsersListBody;
    expect(bothRoles.content.map((u) => u.login)).toEqual([TEST_ADMIN_LOGIN]);
  });

  it('paginates and reports total_pages', async () => {
    const body = (await list('?per_page=1&page=2').expect(200)).body as UsersListBody;
    expect(body.content.map((u) => u.login)).toEqual([TEST_USER_LOGIN]);
    expect(body.pagination).toMatchObject({ page: 2, per_page: 1, total: 2, total_pages: 2 });
  });

  describe.each([
    ['?sort_by=bogus', 'sort_by'],
    ['?sort_dir=up', 'sort_dir'],
    ['?page=0', 'page'],
    ['?per_page=500', 'per_page'],
    [`?search=${'x'.repeat(101)}`, 'search'],
  ])('validation: %s', (query, field) => {
    it(`→ 400 VALIDATION_ERROR on ${field}`, async () => {
      const res = await list(query).expect(400);
      const error = res.body as ApiError;
      expect(error.code).toBe('VALIDATION_ERROR');
      expect(error.details?.[0].field).toBe(field);
    });
  });
});
