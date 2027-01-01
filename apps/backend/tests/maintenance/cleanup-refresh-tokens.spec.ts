import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { RefreshToken } from '@jellyblog/database';
import { RefreshTokenRepository } from '../../src/modules/auth/refresh-token.repository';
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

describe('DELETE /api/maintenance/refresh-tokens/expired', () => {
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
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('without auth → 401 NOT_AUTHENTICATED and no deletion', async () => {
    const deleteExpired = vi.spyOn(RefreshTokenRepository.prototype, 'deleteExpired');

    const res = await server.request.delete('/api/maintenance/refresh-tokens/expired').expect(401);

    expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
    expect(deleteExpired).not.toHaveBeenCalled();
  });

  it('non-admin → 403 FORBIDDEN and no deletion', async () => {
    const deleteExpired = vi.spyOn(RefreshTokenRepository.prototype, 'deleteExpired');
    const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);

    const res = await server.request
      .delete('/api/maintenance/refresh-tokens/expired')
      .set('Cookie', cookie)
      .expect(403);

    expect((res.body as ApiError).code).toBe('FORBIDDEN');
    expect(deleteExpired).not.toHaveBeenCalled();
  });

  it('admin → 200 with deleted count, valid tokens kept', async () => {
    await seedAdmin(server);
    const userId = (await requireUser(server, TEST_USER_LOGIN)).id;
    const tokens = server.dataSource.getRepository(RefreshToken);
    await tokens.insert([
      { tokenHash: 'expired-1', userId, expiresAt: new Date(Date.now() - 60_000) },
      { tokenHash: 'expired-2', userId, expiresAt: new Date(Date.now() - 3_600_000) },
      { tokenHash: 'valid', userId, expiresAt: new Date(Date.now() + 3_600_000) },
    ]);
    const cookie = await server.loginAs(TEST_ADMIN_LOGIN, TEST_ADMIN_PASSWORD);

    const res = await server.request
      .delete('/api/maintenance/refresh-tokens/expired')
      .set('Cookie', cookie)
      .expect(200);

    expect(res.body).toEqual({ deleted_count: 2 });
    expect(await tokens.existsBy({ tokenHash: 'valid' })).toBe(true);
    expect(await tokens.existsBy({ tokenHash: 'expired-1' })).toBe(false);
    expect(await tokens.existsBy({ tokenHash: 'expired-2' })).toBe(false);

    const second = await server.request
      .delete('/api/maintenance/refresh-tokens/expired')
      .set('Cookie', cookie)
      .expect(200);
    expect(second.body).toEqual({ deleted_count: 0 });
  });
});
