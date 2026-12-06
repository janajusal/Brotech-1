import type { NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema';

// Common Drizzle PostgreSQL database surface shared by Neon HTTP (prod) and PGlite (local dev/tests)
export type AppDatabase = NeonHttpDatabase<typeof schema>;

export interface ApiBindings {
  DATABASE_URL?: string;
  AUTH_SECRET?: string;
  ADMIN_EMAIL?: string;
  ADMIN_PASSWORD?: string;
}
