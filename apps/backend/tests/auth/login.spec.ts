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

describe('POST /api/auth/login', () => {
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

  it('malformed JSON body → 400 INVALID_JSON', async () => {
    const res = await server.request
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{not json}')
      .expect(400);
    expect((JSON.parse(res.text) as ApiError).code).toBe('INVALID_JSON');
  });

  describe.each([
    ['empty login', { login: '', password: 'TestPass1!' }, 'login'],
    ['empty password', { login: TEST_USER_LOGIN, password: '' }, 'password'],
    ['short password', { login: TEST_USER_LOGIN, password: 'x' }, 'password'],
  ] as const)('validation: %s', (_name, body, field) => {
    it('→ 400 VALIDATION_ERROR listing the offending field', async () => {
      const res = await server.request.post('/api/auth/login').send(body).expect(400);
      const er = res.body as ApiError;
      expect(er.code).toBe('VALIDATION_ERROR');
      expect(er.details?.some((d) => d.field === field)).toBe(true);
    });
  });

  it('unknown user → 401 INVALID_CREDENTIALS (existence not leaked)', async () => {
    const res = await server.request
      .post('/api/auth/login')
      .send({ login: 'nobody', password: TEST_USER_PASSWORD })
      .expect(401);
    expect((res.body as ApiError).code).toBe('INVALID_CREDENTIALS');
  });

  it('wrong password → 401 INVALID_CREDENTIALS', async () => {
    const res = await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: 'WrongPass1!' })
      .expect(401);
    expect((res.body as ApiError).code).toBe('INVALID_CREDENTIALS');
  });

  it('valid credentials → 200 with user and both auth cookies', async () => {
    const res = await server.request
      .post('/api/auth/login')
      .send({ login: TEST_USER_LOGIN, password: TEST_USER_PASSWORD })
      .expect(200);

    expect((res.body as { user: { login: string } }).user.login).toBe(TEST_USER_LOGIN);

    const setCookie = res.headers['set-cookie'];
    const cookies = Array.isArray(setCookie) ? setCookie : [setCookie ?? ''];
    expect(cookies.some((c) => c.startsWith('access_token='))).toBe(true);
    expect(cookies.some((c) => c.startsWith('refresh_token='))).toBe(true);
  });
});