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

interface S3ConfigBody {
  id: string;
  config_name: string;
  s3_access_key: string;
  s3_access_secret: string;
  s3_endpoint: string | null;
  s3_region: string | null;
  s3_bucket: string;
  s3_public_end_point: string;
  created_at: string;
  updated_at: string;
}

const sample = {
  config_name: 'main',
  s3_access_key: 'AKIA_TEST_ACCESS_KEY',
  s3_access_secret: 'test-secret-value',
  s3_bucket: 'my-bucket',
  s3_public_end_point: 'https://cdn.example.com',
};

describe('S3 configs API', () => {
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

  const createConfig = async (payload: object = sample): Promise<S3ConfigBody> => {
    const res = await server.request
      .post('/api/s3-configs')
      .set('Cookie', cookie)
      .send(payload)
      .expect(201);
    return res.body as S3ConfigBody;
  };

  const storedCredentials = async (id: string) => {
    const rows = await server.dataSource.query(
      'SELECT s3_access_key, s3_access_secret FROM user_s3_configs WHERE id = $1',
      [id],
    );
    return rows[0] as { s3_access_key: string; s3_access_secret: string };
  };

  it('requires authentication on every endpoint', async () => {
    const calls = [
      server.request.get('/api/s3-configs'),
      server.request.get('/api/s3-configs/any-id'),
      server.request.post('/api/s3-configs').send(sample),
      server.request.put('/api/s3-configs/any-id').send({}),
      server.request.delete('/api/s3-configs/any-id'),
    ];

    for (const call of calls) {
      const res = await call.expect(401);
      expect((res.body as ApiError).code).toBe('NOT_AUTHENTICATED');
    }
  });

  it('create returns plaintext credentials and stores them encrypted', async () => {
    const created = await createConfig();

    expect(created).toMatchObject(sample);
    expect(created.id).toBeTruthy();
    expect(created.s3_endpoint).toBeNull();
    expect(created.s3_region).toBeNull();

    const stored = await storedCredentials(created.id);
    expect(stored.s3_access_key).not.toBe(sample.s3_access_key);
    expect(stored.s3_access_secret).not.toBe(sample.s3_access_secret);
  });

  it('create validates required fields, URLs and lengths', async () => {
    const missing = await server.request
      .post('/api/s3-configs')
      .set('Cookie', cookie)
      .send({})
      .expect(400);
    expect((missing.body as ApiError).code).toBe('VALIDATION_ERROR');
    expect((missing.body as ApiError).details?.map((d) => d.field).sort()).toEqual([
      'config_name',
      's3_access_key',
      's3_access_secret',
      's3_bucket',
      's3_public_end_point',
    ]);

    const badUrl = await server.request
      .post('/api/s3-configs')
      .set('Cookie', cookie)
      .send({ ...sample, s3_public_end_point: 'not-a-url' })
      .expect(400);
    expect((badUrl.body as ApiError).details?.[0].field).toBe('s3_public_end_point');

    const longName = await server.request
      .post('/api/s3-configs')
      .set('Cookie', cookie)
      .send({ ...sample, config_name: 'x'.repeat(101) })
      .expect(400);
    expect((longName.body as ApiError).details?.[0].field).toBe('config_name');
  });

  it('lists only own configs, newest first', async () => {
    const first = await createConfig();
    await new Promise<void>((resolve) => setTimeout(resolve, 5));
    const second = await createConfig();

    await seedUser(server, 'otheruser');
    const otherCookie = await server.loginAs('otheruser', TEST_USER_PASSWORD);
    await server.request
      .post('/api/s3-configs')
      .set('Cookie', otherCookie)
      .send({ ...sample, config_name: 'other' })
      .expect(201);

    const res = await server.request.get('/api/s3-configs').set('Cookie', cookie).expect(200);
    const list = res.body as S3ConfigBody[];
    expect(list.map((config) => config.id)).toEqual([second.id, first.id]);
  });

  it('get by id returns own config and 404 for missing or foreign ones', async () => {
    const created = await createConfig();

    const own = await server.request
      .get(`/api/s3-configs/${created.id}`)
      .set('Cookie', cookie)
      .expect(200);
    expect(own.body).toMatchObject({ id: created.id, config_name: sample.config_name });

    const missing = await server.request
      .get('/api/s3-configs/missing-id')
      .set('Cookie', cookie)
      .expect(404);
    expect((missing.body as ApiError).code).toBe('NOT_FOUND');

    await seedUser(server, 'otheruser');
    const otherCookie = await server.loginAs('otheruser', TEST_USER_PASSWORD);
    const foreign = await server.request
      .get(`/api/s3-configs/${created.id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    expect((foreign.body as ApiError).code).toBe('NOT_FOUND');
  });

  it('update of a single field keeps credentials encrypted and returns them decrypted', async () => {
    const created = await createConfig();

    const res = await server.request
      .put(`/api/s3-configs/${created.id}`)
      .set('Cookie', cookie)
      .send({ config_name: 'renamed' })
      .expect(200);
    const updated = res.body as S3ConfigBody;

    expect(updated.config_name).toBe('renamed');
    expect(updated.s3_access_key).toBe(sample.s3_access_key);
    expect(updated.s3_access_secret).toBe(sample.s3_access_secret);

    const stored = await storedCredentials(created.id);
    expect(stored.s3_access_secret).not.toBe(sample.s3_access_secret);
  });

  it('update with new credentials re-encrypts them', async () => {
    const created = await createConfig();

    const res = await server.request
      .put(`/api/s3-configs/${created.id}`)
      .set('Cookie', cookie)
      .send({ s3_access_key: 'AKIA_NEW_KEY', s3_access_secret: 'new-secret-value' })
      .expect(200);
    const updated = res.body as S3ConfigBody;

    expect(updated.s3_access_key).toBe('AKIA_NEW_KEY');
    expect(updated.s3_access_secret).toBe('new-secret-value');

    const stored = await storedCredentials(created.id);
    expect(stored.s3_access_key).not.toBe('AKIA_NEW_KEY');
    expect(stored.s3_access_secret).not.toBe('new-secret-value');
  });

  it('update clears nullable endpoint and region when null is sent', async () => {
    const created = await createConfig({
      ...sample,
      s3_endpoint: 'https://minio.example.com',
      s3_region: 'us-east-1',
    });

    const res = await server.request
      .put(`/api/s3-configs/${created.id}`)
      .set('Cookie', cookie)
      .send({ s3_endpoint: null })
      .expect(200);
    const updated = res.body as S3ConfigBody;

    expect(updated.s3_endpoint).toBeNull();
    expect(updated.s3_region).toBe('us-east-1');
  });

  it('update and delete of missing or foreign configs return 404', async () => {
    await seedUser(server, 'otheruser');
    const otherCookie = await server.loginAs('otheruser', TEST_USER_PASSWORD);
    const created = await createConfig();

    const missing = await server.request
      .put('/api/s3-configs/missing-id')
      .set('Cookie', cookie)
      .send({ config_name: 'nope' })
      .expect(404);
    expect((missing.body as ApiError).code).toBe('NOT_FOUND');

    const foreignPut = await server.request
      .put(`/api/s3-configs/${created.id}`)
      .set('Cookie', otherCookie)
      .send({ config_name: 'stolen' })
      .expect(404);
    expect((foreignPut.body as ApiError).code).toBe('NOT_FOUND');

    const foreignDelete = await server.request
      .delete(`/api/s3-configs/${created.id}`)
      .set('Cookie', otherCookie)
      .expect(404);
    expect((foreignDelete.body as ApiError).code).toBe('NOT_FOUND');
  });

  it('delete removes the config', async () => {
    const created = await createConfig();

    await server.request.delete(`/api/s3-configs/${created.id}`).set('Cookie', cookie).expect(204);

    const res = await server.request
      .get(`/api/s3-configs/${created.id}`)
      .set('Cookie', cookie)
      .expect(404);
    expect((res.body as ApiError).code).toBe('NOT_FOUND');
  });
});
