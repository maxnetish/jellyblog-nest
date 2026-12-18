import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type AuthTestServer, createAuthTestServer } from './helpers/test-server';

describe('GET /api/health', () => {
  let server: AuthTestServer;

  beforeAll(async () => {
    server = await createAuthTestServer();
  });

  afterAll(async () => {
    await server.close();
  });

  it('reports the app, database and memory as up', async () => {
    const res = await server.request.get('/api/health').expect(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.info.database.status).toBe('up');
    expect(res.body.info.mem_rss.status).toBe('up');
  });

  it('is not exposed outside the /api prefix (deviation from Go)', async () => {
    await server.request.get('/health').expect(404);
  });
});
