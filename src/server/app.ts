import { sql } from 'drizzle-orm';
import { Hono } from 'hono';
import type { AppDatabase, ApiBindings } from '../db/types';
import { createAdminRoutes } from './routes/admin';
import { createAuthRoutes } from './routes/auth-routes';
import { createCustomerRoutes } from './routes/customer';
import { createPublicRoutes, type RouteEnv } from './routes/public';

export type DbResolver = (env: ApiBindings) => Promise<AppDatabase> | AppDatabase;

export function createApiApp(resolveDb: DbResolver, modeLabel = 'neon-http') {
  const app = new Hono<RouteEnv>().basePath('/api');

  app.use('*', async (c, next) => {
    try {
      const db = await resolveDb(c.env ?? {});
      c.set('db', db);
      await next();
    } catch (error) {
      console.error('Database initialization error:', error);
      return c.json(
        {
          error:
            error instanceof Error
              ? error.message
              : 'Database connection is unavailable.',
        },
        500,
      );
    }
  });

  app.get('/health', async (c) => {
    const db = c.get('db');
    await db.execute(sql`SELECT 1`);
    return c.json({
      ok: true,
      service: 'BRO TECH Ultra Modern API',
      runtime: modeLabel,
      timestamp: new Date().toISOString(),
    });
  });

  app.route('/auth', createAuthRoutes());
  app.route('/', createPublicRoutes());
  app.route('/', createCustomerRoutes());
  app.route('/admin', createAdminRoutes());

  app.notFound((c) => c.json({ error: 'API endpoint not found' }, 404));

  app.onError((err, c) => {
    console.error('Unhandled API error:', err);
    return c.json({ error: 'Internal server error' }, 500);
  });

  return app;
}
