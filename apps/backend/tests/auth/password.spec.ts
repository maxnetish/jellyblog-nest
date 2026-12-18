import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ApiError,
  type AuthTestServer,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  resetUsers,
  seedUser,
} from '../helpers/test-server';

describe('POST /api/auth/password', () => {
  let server: AuthTestServer;
  let cookie: string;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  beforeEach(async () => {
    await resetUsers(server);
    await seedUser(server);
    cookie = await server.loginAs(TEST_USER_LOGIN, TEST_USER_PASSWORD);
  });

  const change = (body: unknown) =>
    server.request.post('/api/auth/password').set('Cookie', cookie).send(body);

  it('wrong current password → 401 CURRENT_PASSWORD_INCORRECT', async () => {
    const res = await change({ current_password: 'WrongPass1!', new_password: 'NewPass1!' }).expect(401);
    expect((res.body as ApiError).code).toBe('CURRENT_PASSWORD_INCORRECT');
  });

  it('weak new password → 400 VALIDATION_ERROR', async () => {
    const res = await change({ current_password: TEST_USER_PASSWORD, new_password: 'weak' }).expect(400);
    expect((res.body as ApiError).code).toBe('VALIDATION_ERROR');
  });

  it('success → 204 and the new password works', async () => {
    await change({ current_password: TEST_USER_PASSWORD, new_password: 'NewPass1!' }).expect(204);

    await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: 'NewPass1!' })
      .expect(200);

    // The old password no longer works.
    await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: TEST_USER_PASSWORD })
      .expect(401);
  });
});