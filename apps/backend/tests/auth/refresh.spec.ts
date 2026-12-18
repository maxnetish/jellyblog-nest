import { JwtService } from '@nestjs/jwt';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ApiError,
  type AuthTestServer,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  cookieValue,
  createAuthTestServer,
  resetUsers,
  seedUser,
} from '../helpers/test-server';

describe('refresh & transparent re-auth', () => {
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

  it('POST /refresh without cookie → 401 MISSING_REFRESH_TOKEN', async () => {
    const res = await server.request.post('/api/auth/refresh').expect(401);
    expect((res.body as ApiError).code).toBe('MISSING_REFRESH_TOKEN');
  });

  it('rotation: refresh issues a new pair, the old token stops working', async () => {
    const login = await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: TEST_USER_PASSWORD })
      .expect(200);
    const oldRefresh = cookieValue(login.headers['set-cookie'], 'refresh_token');

    const refreshed = await server.request
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${oldRefresh}`)
      .expect(200);
    expect((refreshed.body as { user: { login: string } }).user.login).toBe(TEST_USER_LOGIN);

    const newRefresh = cookieValue(refreshed.headers['set-cookie'], 'refresh_token');
    expect(newRefresh).not.toBe(oldRefresh);

    const reuse = await server.request
      .post('/api/auth/refresh')
      .set('Cookie', `refresh_token=${oldRefresh}`)
      .expect(401);
    expect((reuse.body as ApiError).code).toBe('REFRESH_TOKEN_INVALID');
  });

  it('expired access token + valid refresh cookie → transparent refresh on GET /user', async () => {
    const login = await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: TEST_USER_PASSWORD })
      .expect(200);
    const refresh = cookieValue(login.headers['set-cookie'], 'refresh_token');
    const userId = (login.body as { user: { id: string } }).user.id;

    // Access token that expired 10 seconds ago, signed with the test secret.
    const expired = server.app.get(JwtService).sign({ sub: userId }, { expiresIn: -10 });

    const res = await server.request
      .get('/api/auth/user')
      .set('Cookie', `access_token=${expired}; refresh_token=${refresh}`)
      .expect(200);
    expect((res.body as { user: { login: string } }).user.login).toBe(TEST_USER_LOGIN);

    // Both cookies must be rotated in the same response.
    const setCookie = res.headers['set-cookie'];
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
    expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
  });
});