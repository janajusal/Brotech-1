import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import path from 'node:path';
import * as schema from './schema';
import type { AppDatabase, ApiBindings } from './types';
import { seedDatabase } from '../server/seed-runner';

let cachedPromise: Promise<AppDatabase> | null = null;

/**
 * Development & Automated Test PostgreSQL adapter using PGlite (real WASM PostgreSQL 16).
 * Strictly excluded from Cloudflare Pages Functions production bundle.
 */
export async function getLocalDevDb(
  options: { dataDir?: string; env?: ApiBindings } = {},
): Promise<AppDatabase> {
  if (!options.dataDir) {
    const client = new PGlite();
    const db = drizzle(client, { schema }) as unknown as AppDatabase;
    await migrate(db as unknown as Parameters<typeof migrate>[0], {
      migrationsFolder: path.resolve(process.cwd(), 'drizzle'),
    });
    await seedDatabase(db, options.env);
    return db;
  }

  if (!cachedPromise) {
    cachedPromise = (async () => {
      const client = new PGlite(options.dataDir);
      const db = drizzle(client, { schema }) as unknown as AppDatabase;
      await migrate(db as unknown as Parameters<typeof migrate>[0], {
        migrationsFolder: path.resolve(process.cwd(), 'drizzle'),
      });
      await seedDatabase(db, options.env);
      return db;
    })();
  }
  return cachedPromise;
}
