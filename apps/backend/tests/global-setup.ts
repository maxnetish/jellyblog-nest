import './dotenv';
import { DataSource } from 'typeorm';
import { dataSourceOptions } from '@jellyblog/database';

const TEST_DB = 'jellyblogdb_test';

/**
 * Creates the test database (if missing), applies all migrations and leaves
 * it in a clean state. Runs once before all test files.
 */
export default async function setup(): Promise<void> {
  const admin = new DataSource({ ...dataSourceOptions, database: 'postgres' });
  await admin.initialize();
  const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [TEST_DB]);
  if (existing.length === 0) {
    await admin.query(`CREATE DATABASE ${TEST_DB}`);
  }
  await admin.destroy();

  const ds = new DataSource({ ...dataSourceOptions, database: TEST_DB });
  await ds.initialize();
  await ds.runMigrations();
  await ds.query('TRUNCATE TABLE "users" CASCADE');
  await ds.destroy();
}