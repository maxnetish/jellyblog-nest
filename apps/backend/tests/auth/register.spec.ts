import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { InvitationToken } from '@jellyblog/database';
import { hashToken } from '../../src/modules/auth/hash-token';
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

describe('invite & register', () => {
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

  describe('POST /api/auth/invite', () => {
    it('without auth → 401', async () => {
      await server.request.post('/api/auth/invite').expect(401);
    });

    it('non-admin → 403 FORBIDDEN', async () => {
      const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);
      const res = await server.request
        .post('/api/auth/invite')
        .set('Cookie', cookie)
        .expect(403);
      expect((res.body as ApiError).code).toBe('FORBIDDEN');
    });

    it('admin → 200 with token (≥20 chars) expiring in ~24h', async () => {
      const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);
      const res = await server.request.post('/api/auth/invite').set('Cookie', cookie).expect(200);

      const body = res.body as { token: string; expires_at: string };
      expect(body.token.length).toBeGreaterThanOrEqual(20);

      const expiresAt = new Date(body.expires_at).getTime();
      const now = Date.now();
      expect(expiresAt).toBeGreaterThan(now);
      expect(expiresAt).toBeGreaterThanOrEqual(now + 23 * 60 * 60 * 1000);
    });
  });

  describe('POST /api/auth/register', () => {
    const register = (body: unknown) => server.request.post('/api/auth/register').send(body);

    it('missing invitation_token → 400 VALIDATION_ERROR', async () => {
      const res = await register({ login: 'newuser', password: 'TestPass1!' }).expect(400);
      expect((res.body as ApiError).code).toBe('VALIDATION_ERROR');
    });

    it('invalid invitation_token → 400 INVALID_INVITE_TOKEN', async () => {
      const res = await register({
        login: 'newuser',
        password: 'TestPass1!',
        invitation_token: 'not-a-valid-token',
      }).expect(400);
      expect((res.body as ApiError).code).toBe('INVALID_INVITE_TOKEN');
    });

    it('valid token → 200 with roleless user and both cookies', async () => {
      const token = await server.createInviteToken(TEST_ADMIN_LOGIN);
      const res = await register({
        login: 'newuser',
        password: 'TestPass1!',
        invitation_token: token,
      }).expect(200);

      const user = (res.body as { user: { login: string; roles: string[] } }).user;
      expect(user.login).toBe('newuser');
      expect(user.roles).toEqual([]);

      const cookies = Array.isArray(res.headers['set-cookie'])
        ? (res.headers['set-cookie'] as string[])
        : [];
      expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
      expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
    });

    it('token can be used only once → second use 400 INVITE_TOKEN_USED', async () => {
      const token = await server.createInviteToken(TEST_ADMIN_LOGIN);
      await register({ login: 'user1', password: 'TestPass1!', invitation_token: token }).expect(200);

      const res = await register({
        login: 'user2',
        password: 'TestPass1!',
        invitation_token: token,
      }).expect(400);
      expect((res.body as ApiError).code).toBe('INVITE_TOKEN_USED');
    });

    it('expired token → 400 INVITE_TOKEN_EXPIRED', async () => {
      // Seeded directly: tests can't wait 24h for a real token to expire.
      await server.dataSource.getRepository(InvitationToken).insert({
        tokenHash: hashToken('expired-token-value'),
        createdBy: (await requireUser(server, TEST_ADMIN_LOGIN)).id,
        expiresAt: new Date(Date.now() - 60_000),
      });

      const res = await register({
        login: 'newuser',
        password: 'TestPass1!',
        invitation_token: 'expired-token-value',
      }).expect(400);
      expect((res.body as ApiError).code).toBe('INVITE_TOKEN_EXPIRED');
    });

    it('duplicate login → 409 DUPLICATE_LOGIN even with a valid token', async () => {
      const token = await server.createInviteToken(TEST_ADMIN_LOGIN);
      await register({ login: 'dupuser', password: 'TestPass1!', invitation_token: token }).expect(200);

      const token2 = await server.createInviteToken(TEST_ADMIN_LOGIN);
      const res = await register({
        login: 'dupuser',
        password: 'TestPass1!',
        invitation_token: token2,
      }).expect(409);
      expect((res.body as ApiError).code).toBe('DUPLICATE_LOGIN');
    });

    it('weak password → 400 VALIDATION_ERROR', async () => {
      const token = await server.createInviteToken(TEST_ADMIN_LOGIN);
      const res = await register({
        login: 'newuser',
        password: 'weak',
        invitation_token: token,
      }).expect(400);
      expect((res.body as ApiError).code).toBe('VALIDATION_ERROR');
    });
  });
});