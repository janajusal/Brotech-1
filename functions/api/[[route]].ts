import { createNeonDb } from '../../src/db/neon';
import type { ApiBindings } from '../../src/db/types';
import { createApiApp } from '../../src/server/app';

const app = createApiApp((env) => {
  if (!env.DATABASE_URL) {
    throw new Error(
      'DATABASE_URL binding is missing. Configure your Neon Serverless PostgreSQL connection string in Cloudflare Pages Environment Variables (or .dev.vars locally).',
    );
  }
  return createNeonDb(env.DATABASE_URL);
}, 'cloudflare-pages-neon-http');

export const onRequest: PagesFunction<ApiBindings> = (context) => {
  return app.fetch(context.request, context.env, {
    waitUntil: context.waitUntil.bind(context),
    passThroughOnException: context.passThroughOnException.bind(context),
    props: {},
  });
};
