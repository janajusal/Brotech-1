import { createNeonDb } from '../../src/db/neon';
import type { ApiBindings } from '../../src/db/types';
import { createApiApp } from '../../src/server/app';
import { createEdgeDemoApp } from '../../src/server/demo-edge';

const neonApp = createApiApp((env) => {
  if (!env.DATABASE_URL) {
    throw new Error('DATABASE_URL binding is missing.');
  }
  return createNeonDb(env.DATABASE_URL);
}, 'cloudflare-pages-neon-http');

const demoApp = createEdgeDemoApp();

export const onRequest: PagesFunction<ApiBindings> = (context) => {
  const targetApp = context.env.DATABASE_URL ? neonApp : demoApp;
  return targetApp.fetch(context.request, context.env, {
    waitUntil: context.waitUntil.bind(context),
    passThroughOnException: context.passThroughOnException.bind(context),
    props: {},
  });
};
