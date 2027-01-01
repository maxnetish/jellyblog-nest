import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { DumpDatabaseService } from '../../src/modules/maintenance/dump-database.service';
import {
  type ApiError,
  type AuthTestServer,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  resetUsers,
  seedUser,
} from '../helpers/test-server';

describe('GET /api/maintenance/dump', () => {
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

  it('without auth → 401 NOT_AUTHENTICATED and no dump spawned', async () => {
    const spawnDump = vi.spyOn(DumpDatabaseService.prototype, 'spawnDump');

    const res = await server.request.get('/api/maintenance/dump').expect(401);

    expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
    expect(spawnDump).not.toHaveBeenCalled();
  });

  it('non-admin → 403 FORBIDDEN and no dump spawned', async () => {
    const spawnDump = vi.spyOn(DumpDatabaseService.prototype, 'spawnDump');
    const cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);

    const res = await server.request
      .get('/api/maintenance/dump')
      .set('Cookie', cookie)
      .expect(403);

    expect((res.body as ApiError).code).toBe('FORBIDDEN');
    expect(spawnDump).not.toHaveBeenCalled();
  });
});
