import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';

export type Database = NeonHttpDatabase<typeof schema>;

/**
 * Create a Drizzle ORM client backed by Neon's HTTP serverless driver.
 * Designed for Cloudflare Pages Functions edge execution (no TCP sockets required).
 */
export function createNeonDb(databaseUrl: string): Database {
  const client = neon(databaseUrl);
  return drizzle({ client, schema });
}
