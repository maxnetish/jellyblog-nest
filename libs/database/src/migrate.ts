import 'dotenv/config';
import dataSource from './data-source';

/** Applies pending migrations. Built into dist/apps/backend/migrate.js for deploys. */
async function main(): Promise<void> {
  await dataSource.initialize();
  const applied = await dataSource.runMigrations({ transaction: 'each' });
  await dataSource.destroy();
  console.log(`applied migrations: ${applied.length}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
