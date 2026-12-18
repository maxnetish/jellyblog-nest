import { config } from 'dotenv';
import { resolve } from 'node:path';

// dotenv resolves .env from cwd; pin it to the repo root so tests work no
// matter where the runner was started from. Imported first by global-setup.
config({ path: resolve(import.meta.dirname, '../../../.env') });