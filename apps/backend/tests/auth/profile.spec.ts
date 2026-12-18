import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  type ApiError,
  type AuthTestServer,
  TEST_USER_LOGIN,
  TEST_USER_PASSWORD,
  createAuthTestServer,
  requireUser,
  resetUsers,
  seedUser,
} from '../helpers/test-server';

const FULL_PROFILE = {
  full_name: 'Alice',
  birth_date: '1977-05-25',
  location: 'Moscow',
  avatar_url: 'https://example.com/a.png',
  about: 'Jedi',
};

describe('PATCH /api/auth/user', () => {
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

  const patch = (body: unknown, auth = cookie) =>
    server.request.patch('/api/auth/user').set('Cookie', auth).send(body);

  const storedUser = () => requireUser(server, TEST_USER_LOGIN);

  it('without auth → 401', async () => {
    await server.request.patch('/api/auth/user').send(FULL_PROFILE).expect(401);
  });

  it('saves all fields', async () => {
    await patch(FULL_PROFILE).expect(200);

    const user = await storedUser();
    expect(user.fullName).toBe('Alice');
    expect(user.location).toBe('Moscow');
    expect(user.avatarUrl).toBe('https://example.com/a.png');
    expect(user.about).toBe('Jedi');
    expect(user.birthDate).toBe('1977-05-25');
  });

  it('omitted fields are cleared', async () => {
    await patch(FULL_PROFILE).expect(200);
    await patch({ full_name: 'Bob' }).expect(200);

    const user = await storedUser();
    expect(user.fullName).toBe('Bob');
    expect(user.birthDate).toBeNull();
    expect(user.location).toBeNull();
    expect(user.avatarUrl).toBeNull();
    expect(user.about).toBeNull();
  });

  it('empty body clears everything', async () => {
    await patch(FULL_PROFILE).expect(200);
    await patch({}).expect(200);

    const user = await storedUser();
    expect(user.fullName).toBeNull();
    expect(user.birthDate).toBeNull();
    expect(user.location).toBeNull();
    expect(user.avatarUrl).toBeNull();
    expect(user.about).toBeNull();
  });

  it('null and empty-string fields clear the field', async () => {
    await patch(FULL_PROFILE).expect(200);
    await patch({ full_name: 'Alice', birth_date: '', avatar_url: null, about: null }).expect(200);

    const user = await storedUser();
    expect(user.fullName).toBe('Alice');
    expect(user.birthDate).toBeNull();
    expect(user.avatarUrl).toBeNull();
    expect(user.about).toBeNull();
  });

  describe.each([
    ['blank full name', { full_name: '   ' }, 'full_name'],
    ['too long full name', { full_name: 'a'.repeat(257) }, 'full_name'],
    ['blank location', { location: '\t' }, 'location'],
    ['blank about', { about: '\n' }, 'about'],
    ['invalid avatar url', { avatar_url: 'not a url' }, 'avatar_url'],
  ] as const)('validation: %s', (_name, body, field) => {
    it(`→ 400 VALIDATION_ERROR on ${field}`, async () => {
      const res = await patch(body).expect(400);
      const er = res.body as ApiError;
      expect(er.code).toBe('VALIDATION_ERROR');
      expect(er.details?.some((d) => d.field === field)).toBe(true);
    });
  });

  it('invalid birth_date → 400 VALIDATION_ERROR on birth_date', async () => {
    // Go answered INVALID_JSON here (date parsing happened during JSON decode);
    // Zod validation reports it as a regular field error instead.
    const res = await patch({ birth_date: 'not-a-date' }).expect(400);
    const er = res.body as ApiError;
    expect(er.code).toBe('VALIDATION_ERROR');
    expect(er.details?.some((d) => d.field === 'birth_date')).toBe(true);
  });
});