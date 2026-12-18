import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ApiError,
  type AuthTestServer,
  TEST_ADMIN_LOGIN,
  TEST_ADMIN_PASSWORD,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  requireUser,
  resetUsers,
  seedAdmin,
  seedUser,
} from '../helpers/test-server';

// bcrypt hash of 'TestPass1!' — a valid hash is all that's needed for seeds
// whose password is never used.
const SEED_PASSWORD_HASH = '$2b$10$gZqg2s9aZw9NpUYhWSIgs.bcec2H5z8CxtlYJKXlTIE7Y6W//iH/2';

describe('delete user & roles', () => {
  let server: AuthTestServer;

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
  });

  describe('DELETE /api/auth/user', () => {
    it('without auth → 401', async () => {
      await server.request.delete(`/api/auth/user?login=${TEST_USER_LOGIN}`).expect(401);
    });

    it('non-admin deleting another user → 403 FORBIDDEN', async () => {
      const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);
      await server.request
        .delete(`/api/auth/user?login=${TEST_ADMIN_LOGIN}`)
        .set('Cookie', cookie)
        .expect(403);
    });

    it('admin deletes regular user → 204 and the user is gone', async () => {
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      await server.request
        .delete(`/api/auth/user?login=${TEST_USER_LOGIN}`)
        .set('Cookie', cookie)
        .expect(204);

      expect(await server.users.findByLogin(TEST_USER_LOGIN)).toBeNull();
    });

    it('deleting an unknown login → 400 USER_NOT_FOUND', async () => {
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      const res = await server.request.delete('/api/auth/user?login=nobody').set('Cookie', cookie).expect(400);
      expect((res.body as ApiError).code).toBe('USER_NOT_FOUND');
    });

    describe.each([
      ['by login', `/api/auth/user?login=${TEST_ADMIN_LOGIN}`],
      ['self', '/api/auth/user'],
    ])('last admin cannot be deleted (%s)', (_name, url) => {
      it('→ 400 LAST_ADMIN and the admin keeps the role', async () => {
        const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
        const res = await server.request.delete(url).set('Cookie', cookie).expect(400);

        const er = res.body as ApiError;
        expect(er.code).toBe('LAST_ADMIN');
        expect(er.error).toBe('cannot remove the last admin');

        const admin = await requireUser(server, TEST_ADMIN_LOGIN);
        expect(admin.roles).toContain('admin');
      });
    });

    it('admin deletes own account while another admin remains → 204', async () => {
      await server.users.create('testadmin2', SEED_PASSWORD_HASH, ['admin']);
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      await server.request.delete(`/api/auth/user?login=${TEST_ADMIN_LOGIN}`).set('Cookie', cookie).expect(204);

      expect(await server.users.findByLogin(TEST_ADMIN_LOGIN)).toBeNull();
    });
  });

  describe('POST /api/auth/roles', () => {
    it('non-admin → 403 FORBIDDEN', async () => {
      const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);
      const res = await server.request
        .post('/api/auth/roles')
        .set('Cookie', cookie)
        .send({ login: TEST_USER_LOGIN, roles: ['reader'] })
        .expect(403);
      expect((res.body as ApiError).code).toBe('FORBIDDEN');
    });

    it('demoting the last admin → 400 LAST_ADMIN with roles unchanged', async () => {
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      const res = await server.request
        .post('/api/auth/roles')
        .set('Cookie', cookie)
        .send({ login: TEST_ADMIN_LOGIN, roles: ['reader'] })
        .expect(400);
      expect((res.body as ApiError).code).toBe('LAST_ADMIN');

      const admin = await requireUser(server, TEST_ADMIN_LOGIN);
      expect(admin.roles).toContain('admin');
      expect(admin.roles).not.toContain('reader');
    });

    it('demoting an admin while another admin remains → 204, roles replaced', async () => {
      await server.users.create('testadmin2', SEED_PASSWORD_HASH, ['admin']);
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      await server.request
        .post('/api/auth/roles')
        .set('Cookie', cookie)
        .send({ login: TEST_ADMIN_LOGIN, roles: ['reader'] })
        .expect(204);

      const admin = await requireUser(server, TEST_ADMIN_LOGIN);
      expect(admin.roles).not.toContain('admin');
      expect(admin.roles).toContain('reader');
    });
  });
});